import { NavLink, Link } from "react-router-dom";
import { cn } from "@/utils/cn";
import { Logo } from "./Logo";
import { BackendStatus } from "./BackendStatus";

const links = [
  { to: "/hub", label: "Hub" },
  { to: "/upload", label: "Upload" },
  { to: "/mission", label: "Mission" },
  { to: "/workspace", label: "Workspace" },
  { to: "/review", label: "Review" },
  { to: "/history", label: "History" },
];

export function NavBar() {
  return (
    <header className="sticky top-0 z-20 border-b-4 border-cocoa bg-tan">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link to="/" aria-label="Home" >
          <Logo />
        </Link>

        <nav aria-label="Main" className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto md:order-none md:mx-0 md:w-auto md:flex-1">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                cn(
                  "whitespace-nowrap px-3 py-1.5 font-display text-lg font-medium tracking-wide",
                  isActive ? "bg-cream text-espresso shadow-[0_3px_0_0_#8C6B52]" : "text-espresso hover:bg-butter/60",
                )
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto">
          <BackendStatus />
        </div>
      </div>
    </header>
  );
}
