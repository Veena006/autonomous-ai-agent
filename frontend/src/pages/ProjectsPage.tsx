import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileCode2,
  FileSearch,
  FolderGit2,
  Plus,
  Search,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useLab } from '../context/LabContext';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { formatTimestamp } from '../utils/format';

export const ProjectsPage: React.FC = () => {
  const navigate = useNavigate();
  const { projects, setActiveProjectId, openFileInWorkspace, deleteProject, startRepairMission } =
    useLab();
  const [query, setQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const filtered = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.description.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-violet-400">
            PROJECT MANAGEMENT
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
            Lab Projects
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage uploaded archives, generated mission outputs, and workspace environments.
          </p>
        </div>

        <button onClick={() => navigate('/upload')} className="lab-btn-primary">
          <Plus className="w-4 h-4" />
          <span>Upload New Project</span>
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search projects..."
          className="lab-input pl-10"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((proj) => (
          <div key={proj.id} className="lab-card p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-2 rounded-xl bg-violet-500/10 border border-violet-500/30 text-violet-300 shrink-0">
                    <FolderGit2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display font-semibold text-white truncate">{proj.name}</h2>
                    <span className="text-[11px] font-mono text-slate-400">
                      {proj.source.toUpperCase()} · {formatTimestamp(proj.createdAt)}
                    </span>
                  </div>
                </div>

                {projects.length > 1 && (
                  <button
                    onClick={() => setDeleteTarget(proj.id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                    title="Delete project"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <p className="text-xs text-slate-300 line-clamp-2">{proj.description}</p>

              <div className="space-y-1">
                {proj.files.slice(0, 4).map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center gap-2 text-xs font-mono text-slate-400 truncate"
                  >
                    <FileCode2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">{f.path}</span>
                  </div>
                ))}
                {proj.files.length > 4 && (
                  <p className="text-[11px] font-mono text-slate-500">
                    +{proj.files.length - 4} more files
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-slate-800/80">
              <button
                onClick={() => {
                  setActiveProjectId(proj.id);
                  if (proj.files[0]) openFileInWorkspace(proj.id, proj.files[0].id);
                  navigate('/workspace');
                }}
                className="lab-btn-primary flex-1 py-2 text-xs"
              >
                Open in Workspace
              </button>
              {proj.backendProjectId && (
                <button
                  onClick={() => navigate(`/analyzer/${proj.id}`)}
                  className="lab-btn-violet py-2 px-3 text-xs"
                  title="Open AI Project Analyzer"
                >
                  <FileSearch className="w-3.5 h-3.5" />
                  <span>Analyze</span>
                </button>
              )}
              {(proj.backendProjectId || proj.serverPath) && (
                <button
                  onClick={async () => {
                    await startRepairMission({
                      project_id: proj.backendProjectId,
                      project_path: proj.serverPath,
                      command: (proj.entryCommand || 'python main.py').split(/\s+/),
                      requirement: proj.description,
                      dependency_approved: false,
                      timeout: 30,
                    });
                    navigate('/missions');
                  }}
                  className="lab-btn-ghost py-2 px-3 text-xs"
                  title="Run project repair in Docker sandbox"
                >
                  <Wrench className="w-3.5 h-3.5 text-violet-300" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <ConfirmModal
        open={deleteTarget !== null}
        title="Delete Workspace Project"
        description="Remove this project from your local AgentLab workspace? Server-side files are not affected."
        confirmLabel="Delete Project"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteProject(deleteTarget);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
