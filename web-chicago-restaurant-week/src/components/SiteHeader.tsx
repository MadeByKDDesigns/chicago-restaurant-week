import { NavLink } from "react-router-dom";

/** The KD Designs global site root; this Restaurant Week site links back to it. */
const KD_DESIGNS_URL = "https://madebykddesigns.github.io";

const navigationItems = [
  { label: "About", path: `${KD_DESIGNS_URL}/` },
  { label: "Apps", path: `${KD_DESIGNS_URL}/#/apps` },
  // This site IS the Restaurant Week destination, so it stays here and active.
  { label: "Restaurant Week", path: "/" },
  { label: "Contact", path: `${KD_DESIGNS_URL}/#/contact` },
];

export function SiteHeader() {
  return (
    <>
      <header className="site-header">
        <a className="brand" href={`${KD_DESIGNS_URL}/`}>
          KD Designs
        </a>

        <nav className="site-nav" aria-label="Main navigation">
          {navigationItems.map((item) =>
            item.path.startsWith("/") ? (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) => `nav-link ${isActive ? "is-active" : ""}`}
                end={item.path === "/"}
              >
                {item.label}
              </NavLink>
            ) : (
              <a className="nav-link" href={item.path} key={item.path} rel="noreferrer">
                {item.label}
              </a>
            ),
          )}
        </nav>
      </header>

      <nav className="site-subnav" aria-label="Restaurant Week">
        <NavLink
          to="/"
          end
          className={({ isActive }) => `nav-link ${isActive ? "is-active" : ""}`}
        >
          Dashboard
        </NavLink>
        <NavLink
          to="/rankings"
          className={({ isActive }) => `nav-link ${isActive ? "is-active" : ""}`}
        >
          Rankings
        </NavLink>
      </nav>
    </>
  );
}
