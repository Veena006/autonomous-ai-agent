import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  UserRound,
  UserRoundPlus,
  Mail,
  LockKeyhole,
  User,
  Check,
} from "lucide-react";

import { signup } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";
import type { Character } from "@/schemas/auth";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";

export default function SignupPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [character, setCharacter] = useState<Character>("girl");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSignup = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await signup({
        display_name: name.trim(),
        email: email.trim(),
        password,
        character,
      });

      setSession(result.token, result.user);
      navigate("/hub", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Signup failed.");
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-white/15 bg-[#111b32] py-3 pl-11 pr-4 text-base text-white caret-violet-300 placeholder:text-slate-400 outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-400/20";

  return (
    <div className="mx-auto flex min-h-[85vh] max-w-md items-center px-4 py-8">
      <Card className="w-full space-y-6 border border-white/10 bg-[#0d1428]/95 p-7 shadow-2xl shadow-violet-950/20">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-violet-400/30 bg-violet-400/10">
            <UserRoundPlus className="h-8 w-8 text-violet-300" />
          </div>

          <h1 className="mt-5 text-3xl font-bold text-white">
            Join AgentLab
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Create your account and meet your coding companion.
          </p>
        </div>

        {error && (
          <Notice tone="error" title="Signup unsuccessful">
            {error}
          </Notice>
        )}

        <form onSubmit={handleSignup} className="space-y-5">
          <div>
            <label
              htmlFor="signup-name"
              className="mb-2 block text-sm font-semibold text-slate-200"
            >
              Display name
            </label>

            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

              <input
                id="signup-name"
                required
                maxLength={40}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
                placeholder="Your name"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="mb-2 block text-sm font-semibold text-slate-200"
            >
              Email address
            </label>

            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

              <input
                id="signup-email"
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
              htmlFor="signup-password"
              className="mb-2 block text-sm font-semibold text-slate-200"
            >
              Password
            </label>

            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

              <input
                id="signup-password"
                required
                type="password"
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
                placeholder="At least 8 characters"
              />
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Use at least 8 characters.
            </p>
          </div>

          <div>
            <p className="mb-3 text-sm font-semibold text-slate-200">
              Choose your coding companion
            </p>

            <div className="grid grid-cols-2 gap-3">
              <CharacterOption
                label="Girl"
                selected={character === "girl"}
                onClick={() => setCharacter("girl")}
              />

              <CharacterOption
                label="Boy"
                selected={character === "boy"}
                onClick={() => setCharacter("boy")}
              />
            </div>
          </div>

          <Button
            type="submit"
            loading={loading}
            className="w-full"
            size="lg"
          >
            Create account
          </Button>
        </form>

        <div className="border-t border-white/10 pt-5 text-center">
          <p className="text-sm text-slate-400">
            Already have an account?{" "}
            <Link
              to="/login"
              className="font-bold text-violet-300 underline-offset-4 transition hover:text-violet-200 hover:underline"
            >
              Login
            </Link>
          </p>
        </div>
      </Card>
    </div>
  );
}

function CharacterOption({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`relative flex flex-col items-center gap-2 rounded-xl border p-4 transition duration-200 ${
        selected
          ? "border-violet-400 bg-violet-400/15 shadow-lg shadow-violet-950/20"
          : "border-white/10 bg-[#111b32] hover:border-violet-400/50 hover:bg-[#192541]"
      }`}
    >
      {selected && (
        <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-violet-400 text-slate-950">
          <Check size={13} />
        </span>
      )}

      <div
        className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
          selected ? "bg-violet-400/20" : "bg-white/5"
        }`}
      >
        <UserRound
          size={30}
          className={selected ? "text-violet-300" : "text-slate-400"}
        />
      </div>

      <span className="font-bold text-white">{label}</span>

      <span className="text-xs text-slate-400">
        {selected ? "Selected" : "Choose companion"}
      </span>
    </button>
  );
}