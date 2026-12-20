import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Info, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { useLab } from '../context/LabContext';
import { AgentCompanion } from '../components/agent/AgentCompanion';

export const SignupPage: React.FC = () => {
  const navigate = useNavigate();
  const { register, pushToast } = useLab();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [slow, setSlow] = useState(false);
  React.useEffect(() => {
    if (!loading) {
      setSlow(false);
      return;
    }
    const timer = window.setTimeout(() => setSlow(true), 8000);
    return () => window.clearTimeout(timer);
  }, [loading]);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await register(name, email, password);
      if (!res.ok) {
        setError(res.error || 'Registration failed.');
        return;
      }
      pushToast({
        type: 'success',
        title: 'Account created',
        description: 'Your AgentLab session is ready.',
      });
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#05070e] lab-grid-bg p-4 sm:p-6">
      <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-12 lab-card overflow-hidden border-slate-800">
        <div className="md:col-span-5 p-8 bg-gradient-to-b from-violet-950/30 via-[#070b15] to-emerald-950/20 border-b md:border-b-0 md:border-r border-slate-800 flex flex-col items-center justify-between text-center gap-6">
          <div className="flex items-center gap-2.5 self-start">
            <div className="w-8 h-8 rounded-lg bg-violet-500/15 border border-violet-500/40 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-violet-400" />
            </div>
            <span className="font-display font-bold text-white">AgentLab</span>
          </div>

          <AgentCompanion state={loading ? 'CODING' : 'IDLE'} size="md" showLabel={false} />

          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-semibold text-white">
              Initialize Researcher Profile
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Manage workspace projects, inspect sandbox telemetry, and track repair proposals.
            </p>
          </div>
        </div>

        <div className="md:col-span-7 p-6 sm:p-8 space-y-5">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-widest text-violet-400">
              NEW LAB PROFILE
            </span>
            <h1 className="font-display text-2xl font-bold text-white mt-1">Create Account</h1>
          </div>

          <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-3 flex items-start gap-2.5 text-xs text-slate-300">
            <Info className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" />
            <span>
              Backend account registration: persisted in SQLite via{' '}
              <code className="font-mono text-emerald-300">POST /auth/register</code> with salted
              password hashing and isolated user execution history.
            </span>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">FULL NAME</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="lab-input pl-10"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">EMAIL</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="researcher@agentlab.dev"
                  className="lab-input pl-10"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">PASSWORD</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="lab-input pl-10 pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">CONFIRM PASSWORD</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="lab-input pl-10"
                  required
                />
              </div>
            </div>

            {loading && slow && (
              <p role="status" className="text-sm text-slate-300">
                The server may be starting. Please keep this page open for up to two minutes.
              </p>
            )}
            <button type="submit" disabled={loading} className="lab-btn-violet w-full py-2.5">
              <span>{loading ? 'Creating Profile...' : 'Create Lab Account'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-slate-400 border-t border-slate-800">
            <span>
              Already registered?{' '}
              <Link to="/login" className="text-emerald-400 hover:underline font-medium">
                Sign In
              </Link>
            </span>
            <Link to="/" className="text-slate-300 hover:text-white underline">
              Return to Agent Hub
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
