import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Code2,
  FileSearch,
  FolderGit2,
  LayoutDashboard,
  LogIn,
  LogOut,
  Settings,
  ShieldCheck,
  UploadCloud,
  X,
} from 'lucide-react';
import { useLab } from '../../context/LabContext';
import { AgentStatus } from '../agent/AgentStatus';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS = [
  { to: '/', label: 'Agent Hub', icon: LayoutDashboard },
  { to: '/workspace', label: 'Workspace', icon: Code2 },
  { to: '/missions', label: 'Mission Control', icon: Activity },
  { to: '/projects', label: 'Projects', icon: FolderGit2 },
  { to: '/upload', label: 'Upload Project', icon: UploadCloud },
  { to: '/analyzer', label: 'Project Analyzer', icon: FileSearch },
  { to: '/results', label: 'Results', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const { agentState, backendStatus, user, logout } = useLab();
  const navigate = useNavigate();

  const renderContent = (isMobile: boolean) => {
    const isCompact = collapsed && !isMobile;

    return (
      <div className="flex flex-col h-full bg-[#070b15]/95 backdrop-blur-2xl border-r border-slate-800/80">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 h-16 border-b border-slate-800/80">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 via-teal-500 to-violet-600 p-[1.5px] shadow-glow-emerald shrink-0">
              <div className="w-full h-full rounded-[10px] bg-[#060913] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
              </div>
            </div>
            {!isCompact && (
              <div className="min-w-0">
                <div className="font-display font-bold tracking-tight text-white flex items-center gap-1.5">
                  <span>AgentLab</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    v1.1
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 truncate">Autonomous AI Sandbox</p>
              </div>
            )}
          </div>

          {isMobile ? (
            <button
              onClick={onCloseMobile}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            <button
              onClick={onToggleCollapse}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Agent & Backend Status */}
        {!isCompact && (
          <div className="px-3.5 py-3 border-b border-slate-800/60 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
              <span>AGENT CORE</span>
              <span
                className={`inline-flex items-center gap-1 ${
                  backendStatus === 'online'
                    ? 'text-emerald-400'
                    : backendStatus === 'checking'
                      ? 'text-amber-400'
                      : 'text-rose-400'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                {backendStatus === 'online' ? 'API Online' : backendStatus === 'checking' ? 'Syncing' : 'API Offline'}
              </span>
            </div>
            <AgentStatus state={agentState} compact />
          </div>
        )}

        {/* Nav Links */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => isMobile && onCloseMobile()}
              title={isCompact ? label : undefined}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-emerald-500/15 via-violet-500/10 to-transparent text-emerald-300 border border-emerald-500/30 shadow-glow-emerald'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                } ${isCompact ? 'justify-center px-2' : ''}`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-emerald-400" />
                  )}
                  <Icon className="w-4 h-4 shrink-0" />
                  {!isCompact && <span className="truncate">{label}</span>}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* User Profile Footer */}
        <div className="p-3 border-t border-slate-800/80">
          {user ? (
            <div
              className={`flex items-center ${
                isCompact ? 'justify-center' : 'justify-between gap-2'
              } rounded-xl bg-slate-900/80 border border-slate-800 px-3 py-2`}
            >
              {!isCompact && (
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{user.name}</p>
                  <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
                </div>
              )}
              <button
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                title="Sign out"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                if (isMobile) onCloseMobile();
                navigate('/login');
              }}
              className={`w-full lab-btn-ghost text-xs ${isCompact ? 'px-2' : ''}`}
              title="Sign in to AgentLab"
            >
              <LogIn className="w-4 h-4 text-emerald-400 shrink-0" />
              {!isCompact && <span>Sign In / Register</span>}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-300 ${
          collapsed ? 'w-[74px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onCloseMobile} />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{renderContent(true)}</div>
        </div>
      )}
    </>
  );
};
