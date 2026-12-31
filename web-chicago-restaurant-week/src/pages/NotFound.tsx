import { Link } from "react-router-dom";

const NotFound = () => (
  <main className="mx-auto flex max-w-[1400px] flex-col items-start px-5 py-24 md:px-8">
    <p className="text-[96px] font-black leading-none tracking-[-0.05em] text-ink">404</p>
    <p className="mt-3 text-[22px] text-slate">We couldn't find that page.</p>
    <Link to="/" className="mt-8 rounded-2xl bg-cobalt px-6 py-3 text-[17px] font-semibold text-white hover:brightness-110">
      Back to Home
    </Link>
  </main>
);

export default NotFound;
