import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  FlaskConical,
  FolderOpen,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Rocket,
  UserRound,
  X,
} from "lucide-react";

import { cn } from "@/utils/cn";
import { BackendStatus } from "./BackendStatus";
import { useAuthStore } from "@/store/authStore";
import { logout } from "@/services/authService";

const links = [
  { to: "/hub", label: "Lab Hub", icon: LayoutDashboard },
  { to: "/upload", label: "Project", icon: FolderOpen },
  { to: "/mission", label: "Missions", icon: Rocket },
  { to: "/history", label: "History", icon: History },
];

export function NavBar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const clearSession = useAuthStore((state) => state.clearSession);

  const handleLogout = async () => {
    try {
      if (token) {
        await logout(token);
      }
    } catch (error) {
      console.error("Logout request failed:", error);
    } finally {
      clearSession();
      window.location.href = "/login";
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-[#0b1224]/85 backdrop-blur-2xl">
      <div className="mx-auto flex min-h-[76px] max-w-[1600px] items-center justify-between gap-5 px-5 md:px-8">

        {/* BRAND */}
        <Link to="/hub" className="group flex shrink-0 items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-300/20 bg-violet-400/10 text-violet-300 shadow-[0_0_25px_rgba(167,139,250,0.12)] transition group-hover:scale-105">
            <FlaskConical size={23} />
          </div>

          <div>
            <h1 className="text-xl font-extrabold tracking-wide text-white">
              Agent<span className="text-violet-300">Lab</span>
            </h1>
            <p className="text-[9px] font-bold uppercase tracking-[0.28em] text-slate-500">
              Autonomous coding universe
            </p>
          </div>
        </Link>

        {/* DESKTOP NAVIGATION */}
        <nav className="hidden items-center gap-1 lg:flex">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all",
                  isActive
                    ? "border border-violet-300/20 bg-violet-400/10 text-violet-200"
                    : "text-slate-400 hover:bg-white/[0.05] hover:text-white",
                )
              }
            >
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* RIGHT SIDE */}
        <div className="hidden shrink-0 items-center gap-4 lg:flex">
          <BackendStatus />

          {user && (
            <>
              <div className="h-8 w-px bg-white/10" />

              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-cyan-300/20 bg-cyan-300/10 text-cyan-200">
                  <UserRound size={19} />
                </div>

                <div className="max-w-28">
                  <p className="truncate text-sm font-bold text-white">
                    {user.display_name}
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    {user.character} character
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                title="Logout"
                aria-label="Logout"
                className="rounded-xl border border-white/10 p-2.5 text-slate-400 transition hover:border-rose-400/30 hover:bg-rose-400/10 hover:text-rose-300"
              >
                <LogOut size={18} />
              </button>
            </>
          )}
        </div>

        {/* MOBILE MENU BUTTON */}
        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          className="rounded-xl border border-white/10 p-2.5 text-slate-300 lg:hidden"
        >
          {mobileOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </div>

      {/* MOBILE NAVIGATION */}
      {mobileOpen && (
        <div className="border-t border-white/[0.08] bg-[#0b1224] px-5 py-4 lg:hidden">
          <nav className="flex flex-col gap-2">
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold",
                    isActive
                      ? "bg-violet-400/10 text-violet-200"
                      : "text-slate-400 hover:bg-white/5 hover:text-white",
                  )
                }
              >
                <Icon size={18} />
                {label}
              </NavLink>
            ))}
          </nav>

          {user && (
            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4">
              <div>
                <p className="font-bold text-white">{user.display_name}</p>
                <p className="text-xs text-slate-500">
                  {user.character} character
                </p>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 rounded-xl bg-rose-400/10 px-3 py-2 text-sm font-bold text-rose-300"
              >
                <LogOut size={16} />
                Logout
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}