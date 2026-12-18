import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LogIn, Mail, LockKeyhole } from "lucide-react";

import { login, getProfile } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";

export default function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await login({
        email: email.trim(),
        password,
      });

      const user = await getProfile(result.token);

      setSession(result.token, user);
      navigate("/hub", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-white/15 bg-[#111b32] py-3 pl-11 pr-4 text-base text-white caret-violet-300 placeholder:text-slate-400 outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-400/20";

  return (
    <div className="mx-auto flex min-h-[85vh] max-w-md items-center px-4">
      <Card className="w-full space-y-7 border border-white/10 bg-[#0d1428]/95 p-7 shadow-2xl shadow-violet-950/20">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-violet-400/30 bg-violet-400/10">
            <LogIn className="h-8 w-8 text-violet-300" />
          </div>

          <h1 className="mt-5 text-3xl font-bold text-white">
            Welcome back!
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Your coding laboratory is waiting for you.
          </p>
        </div>

        {error && (
          <Notice tone="error" title="Login unsuccessful">
            {error}
          </Notice>
        )}

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label
              htmlFor="login-email"
              className="mb-2 block text-sm font-semibold text-slate-200"
            >
              Email address
            </label>

            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

              <input
                id="login-email"
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
                placeholder="you@example.com"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-2 block text-sm font-semibold text-slate-200"
            >
              Password
            </label>

            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

              <input
                id="login-password"
                required
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
                placeholder="Enter your password"
              />
            </div>
          </div>

          <Button
            type="submit"
            loading={loading}
            className="w-full"
            size="lg"
          >
            Enter AgentLab
          </Button>
        </form>

        <div className="border-t border-white/10 pt-5 text-center">
          <p className="text-sm text-slate-400">
            New to AgentLab?{" "}
            <Link
              to="/signup"
              className="font-bold text-violet-300 underline-offset-4 transition hover:text-violet-200 hover:underline"
            >
              Create an account
            </Link>
          </p>
        </div>
      </Card>
    </div>
  );
}