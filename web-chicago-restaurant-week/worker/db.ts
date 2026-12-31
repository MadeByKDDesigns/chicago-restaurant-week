import { DurableObject } from "cloudflare:workers";

// Append new steps; never edit one that has shipped.
const MIGRATIONS = [
  `CREATE TABLE votes (slug TEXT NOT NULL, voter TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (slug, voter))`,
  `CREATE TABLE feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, restaurant TEXT NOT NULL, voter TEXT NOT NULL, kind TEXT NOT NULL, message TEXT, created_at INTEGER NOT NULL)`,
  `CREATE INDEX feedback_by_restaurant ON feedback (restaurant, kind)`,
];

export type Env = { CRW_DB: DurableObjectNamespace<CrwDb> };

const ID_RE = /^[a-z0-9-]{1,80}$/;

export class CrwDb extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => this.migrate());
  }

  private migrate(): void {
    const sql = this.ctx.storage.sql;
    sql.exec("CREATE TABLE IF NOT EXISTS _migrations (version INTEGER NOT NULL)");
    const done = sql.exec<{ version: number }>("SELECT version FROM _migrations").toArray()[0]?.version ?? 0;
    for (let version = done; version < MIGRATIONS.length; version += 1) {
      this.ctx.storage.transactionSync(() => {
        sql.exec(MIGRATIONS[version]!);
        sql.exec("DELETE FROM _migrations");
        sql.exec("INSERT INTO _migrations (version) VALUES (?)", version + 1);
      });
    }
  }

  getVotes(voter: string | null): { counts: Record<string, number>; voted: string[] } {
    const sql = this.ctx.storage.sql;
    const counts: Record<string, number> = {};
    for (const row of sql.exec<{ slug: string; n: number }>("SELECT slug, COUNT(*) AS n FROM votes GROUP BY slug")) {
      counts[row.slug] = row.n;
    }
    const voted =
      voter && ID_RE.test(voter)
        ? sql.exec<{ slug: string }>("SELECT slug FROM votes WHERE voter = ?", voter).toArray().map((r) => r.slug)
        : [];
    return { counts, voted };
  }

  setVote(slug: string, voter: string, on: boolean): { count: number; voted: boolean } {
    if (!ID_RE.test(slug) || !ID_RE.test(voter)) throw new Error("invalid id");
    const sql = this.ctx.storage.sql;
    this.ctx.storage.transactionSync(() => {
      if (on) sql.exec("INSERT OR IGNORE INTO votes (slug, voter, created_at) VALUES (?, ?, ?)", slug, voter, Date.now());
      else sql.exec("DELETE FROM votes WHERE slug = ? AND voter = ?", slug, voter);
    });
    const count = sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM votes WHERE slug = ?", slug).one().n;
    return { count, voted: on };
  }

  addFeedback(restaurant: string, voter: string, kind: string, message: string | null): { accurate: number } {
    if (!ID_RE.test(restaurant) || !ID_RE.test(voter)) throw new Error("invalid id");
    if (kind !== "accurate" && kind !== "edit") throw new Error("invalid kind");
    const sql = this.ctx.storage.sql;
    if (kind === "accurate") {
      const existing = sql
        .exec("SELECT id FROM feedback WHERE restaurant = ? AND voter = ? AND kind = 'accurate'", restaurant, voter)
        .toArray();
      if (existing.length === 0) {
        sql.exec(
          "INSERT INTO feedback (restaurant, voter, kind, message, created_at) VALUES (?, ?, 'accurate', NULL, ?)",
          restaurant,
          voter,
          Date.now(),
        );
      }
    } else {
      sql.exec(
        "INSERT INTO feedback (restaurant, voter, kind, message, created_at) VALUES (?, ?, 'edit', ?, ?)",
        restaurant,
        voter,
        (message ?? "").slice(0, 2000),
        Date.now(),
      );
    }
    return this.getFeedback(restaurant, voter);
  }

  getFeedback(restaurant: string, voter: string | null): { accurate: number; markedAccurate?: boolean } {
    const sql = this.ctx.storage.sql;
    const accurate = sql
      .exec<{ n: number }>("SELECT COUNT(*) AS n FROM feedback WHERE restaurant = ? AND kind = 'accurate'", restaurant)
      .one().n;
    const markedAccurate =
      voter && ID_RE.test(voter)
        ? sql
            .exec("SELECT id FROM feedback WHERE restaurant = ? AND voter = ? AND kind = 'accurate'", restaurant, voter)
            .toArray().length > 0
        : false;
    return { accurate, markedAccurate };
  }
}
