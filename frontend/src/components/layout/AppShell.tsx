import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";

import { NavBar } from "./NavBar";

export function AppShell() {
  const { pathname } = useLocation();

  const isAuthPage =
    pathname === "/login" || pathname === "/signup";

  return (
    <div className="starfield flex min-h-screen flex-col">
      {!isAuthPage && <NavBar />}

      <main className="relative z-10 flex w-full min-w-0 flex-1 flex-col">
        <Suspense
          fallback={
            <div className="flex min-h-[60vh] items-center justify-center gap-3 text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin text-violet-300" />
              <span className="text-sm font-semibold tracking-wide">
                Preparing AgentLab...
              </span>
            </div>
          }
        >
          <motion.div
            key={pathname}
            className="flex min-h-full w-full flex-1 flex-col"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
          >
            <Outlet />
          </motion.div>
        </Suspense>
      </main>
    </div>
  );
}