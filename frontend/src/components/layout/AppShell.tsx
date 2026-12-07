import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { NavBar } from "./NavBar";

export function AppShell() {
  const { pathname } = useLocation();

  return (
    <div className="flex min-h-screen flex-col">
      <NavBar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        <Suspense
          fallback={
            <div className="flex items-center gap-2 text-cocoa">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Loading
            </div>
          }
        >
          <motion.div key={pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
            <Outlet />
          </motion.div>
        </Suspense>
      </main>
    </div>
  );
}
