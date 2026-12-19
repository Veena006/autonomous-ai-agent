import React, { useState } from 'react';
import { CheckCircle2, Moon, RefreshCw, Server, Shield, WifiOff } from 'lucide-react';
import { useLab } from '../context/LabContext';
import { DEFAULT_API_BASE_URL } from '../services/api';

export const SettingsPage: React.FC = () => {
  const {
    apiBaseUrl,
    setApiBaseUrl,
    backendStatus,
    backendMessage,
    checkBackendConnection,
    isSleeping,
    toggleSleeping,
    pushToast,
  } = useLab();

  const [urlInput, setUrlInput] = useState(apiBaseUrl);
  const [testing, setTesting] = useState(false);

  const handleSaveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiBaseUrl(urlInput);
    setTesting(true);
    try {
      const ok = await checkBackendConnection();
      pushToast({
        type: ok ? 'success' : 'warning',
        title: ok ? 'Backend connected' : 'Backend unreachable',
        description: ok
          ? 'FastAPI /health check succeeded.'
          : 'Check that uvicorn backend.main:app is running on port 8000.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <span className="text-xs font-mono uppercase tracking-widest text-emerald-400">
          LABORATORY CONFIGURATION
        </span>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
          Settings & Sandbox Policy
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Configure backend connection, companion state, and review sandbox settings.
        </p>
      </div>

      {/* Backend Connection Settings */}
      <form onSubmit={handleSaveUrl} className="lab-card p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Server className="w-5 h-5 text-emerald-400" />
            <h2 className="font-display text-lg font-semibold text-white">FastAPI Backend API</h2>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-mono px-3 py-1 rounded-full border ${
              backendStatus === 'online'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
            }`}
          >
            {backendStatus === 'online' ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <WifiOff className="w-3.5 h-3.5" />
            )}
            <span>{backendStatus.toUpperCase()}</span>
          </span>
        </div>

        <p className="text-xs text-slate-400">
          In development, <code className="font-mono text-emerald-300">/api</code> proxies cleanly
          via Vite to <code className="font-mono text-slate-200">http://127.0.0.1:8000</code>,
          avoiding browser CORS issues without modifying the backend.
        </p>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder={DEFAULT_API_BASE_URL}
            className="lab-input font-mono text-xs flex-1"
          />
          <button
            type="button"
            onClick={() => setUrlInput(DEFAULT_API_BASE_URL)}
            className="lab-btn-ghost text-xs"
          >
            Reset to /api
          </button>
          <button type="submit" disabled={testing} className="lab-btn-primary text-xs">
            <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
            <span>Save & Test</span>
          </button>
        </div>

        <p className="text-xs font-mono text-slate-400">Status message: {backendMessage}</p>
      </form>

      {/* Companion Settings */}
      <div className="lab-card p-6 flex items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Moon className="w-5 h-5 text-violet-400 mt-0.5" />
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Holographic Companion Sleep Mode
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Dims the holographic projection when the agent is idle. Automatically wakes when a
              mission starts.
            </p>
          </div>
        </div>
        <button onClick={toggleSleeping} className="lab-btn-ghost text-xs shrink-0">
          {isSleeping ? 'Wake Companion' : 'Enable Sleep Mode'}
        </button>
      </div>

      {/* Backend Security Policy Reference */}
      <div className="lab-card p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Shield className="w-5 h-5 text-emerald-400" />
          <h2 className="font-display text-lg font-semibold text-white">
            Backend Sandbox Policy
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs font-mono">
          {[
            ['Network Isolation', 'No internet during execution'],
            ['Privilege Model', 'Non-root execution'],
            ['Project Files', 'Read-only project copy'],
            ['Memory & CPU', 'Provider-specific limits'],
            ['Default timeouts', '10s snippet / 30s project'],
            ['Approval Gate', 'Repairs & dependencies require approval'],
          ].map(([label, value]) => (
            <div key={label} className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <span className="text-slate-500 block text-[10px] uppercase">{label}</span>
              <span className="text-emerald-300 mt-1 block">{value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
