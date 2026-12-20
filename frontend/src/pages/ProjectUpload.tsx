import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import JSZip from 'jszip';
import {
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  FolderPlus,
  Info,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useLab } from '../context/LabContext';
import { LocalProjectFile } from '../types/agent';
import { detectLanguageFromFilename, formatBytes } from '../utils/format';
import { CodeViewer } from '../components/editor/CodeViewer';

const MAX_FILE_BYTES = 1_000_000;
const MAX_PROJECT_BYTES = 50_000_000;
const MAX_ZIP_BYTES = 25_000_000;
const MAX_PROJECT_FILES = 500;

// Stop inflating oversized entries before allocating a complete preview string.
function readEntry(entry: JSZip.JSZipObject): Promise<Uint8Array | null> {
  return new Promise((resolve, reject) => {
    const stream = (entry as JSZip.JSZipObject & {
      internalStream(type: 'uint8array'): JSZip.JSZipStreamHelper<Uint8Array>;
    }).internalStream('uint8array');
    const chunks: Uint8Array[] = [];
    let count = 0;
    stream.on('data', (chunk) => {
      count += chunk.length;
      if (count > MAX_FILE_BYTES) {
        stream.pause();
        resolve(null);
        return;
      }
      chunks.push(chunk);
    }).on('error', reject).on('end', () => {
      if (count > MAX_FILE_BYTES) return;
      const bytes = new Uint8Array(count);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.length;
      }
      resolve(bytes);
    }).resume();
  });
}
const ALLOWED_EXTENSIONS = [
  '.py',
  '.js',
  '.mjs',
  '.cjs',
  '.jsx',
  '.ts',
  '.tsx',
  '.html',
  '.htm',
  '.css',
  '.scss',
  '.java',
  '.c',
  '.h',
  '.cpp',
  '.cc',
  '.cxx',
  '.hpp',
  '.go',
  '.rs',
  '.sql',
  '.sh',
  '.txt',
  '.json',
  '.md',
  '.toml',
  '.yaml',
  '.yml',
  '.cfg',
  '.ini',
  '.xml',
  '.gradle',
  '.mod',
  '.sum',
  '.example',
];
const ALLOWED_BASENAMES = new Set(['dockerfile', 'makefile']);
const IGNORED_PATH_PARTS = new Set([
  '..',
  '.git', '.agent_backups', '.ruff_cache', '.tox', '.cache', '.turbo', '.parcel-cache', '__macosx',
  '__pycache__',
  'node_modules',
  '.venv',
  'venv',
  '.pytest_cache',
  '.mypy_cache',
  'dist',
  'build',
  '.next',
  '.nuxt',
  'target',
  'coverage',
]);
const SECRET_FILENAMES = new Set(['.env', 'credentials.json', 'service-account.json']);
const SECRET_SUFFIXES = ['.pem', '.key', '.p12', '.pfx', '.secret'];

function isAllowedExtension(filename: string): boolean {
  const lower = filename.toLowerCase();
  const base = lower.split('/').pop() || lower;
  if (ALLOWED_BASENAMES.has(base)) return true;
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function isSafeRelativePath(relPath: string): boolean {
  if (!relPath || relPath.startsWith('/') || relPath.startsWith('\\') || relPath.includes(':')) {
    return false;
  }
  const parts = relPath.split(/[\\/]/).filter(Boolean);
  if (parts.length === 0) return false;
  if (parts.some((p) => IGNORED_PATH_PARTS.has(p.toLowerCase()))) return false;
  const base = parts[parts.length - 1].toLowerCase();
  if (SECRET_FILENAMES.has(base) || (base.startsWith('.env.') && base !== '.env.example')) {
    return false;
  }
  return !SECRET_SUFFIXES.some((s) => base.endsWith(s));
}

export const ProjectUpload: React.FC = () => {
  const navigate = useNavigate();
  const {
    authToken,
    createProject,
    openFileInWorkspace,
    pushToast,
    startRepairMission,
    uploadProjectToBackend,
  } = useLab();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [description, setDescription] = useState('');
  const [serverPath, setServerPath] = useState('');
  const [entryCommand, setEntryCommand] = useState('python main.py');
  const [stagedFiles, setStagedFiles] = useState<LocalProjectFile[]>([]);
  const [rawFiles, setRawFiles] = useState<File[]>([]);
  const [previewFileId, setPreviewFileId] = useState<string | null>(null);
  const [validationWarnings, setValidationWarnings] = useState<string[]>([]);
  const [processing, setProcessing] = useState(false);

  const previewFile = stagedFiles.find((f) => f.id === previewFileId) ?? stagedFiles[0] ?? null;

  const processFileList = async (files: FileList | File[]) => {
    setProcessing(true);
    const warnings: string[] = [];
    const accepted: LocalProjectFile[] = [];
    const acceptedRawFiles: File[] = [];
    let total = stagedFiles.reduce((sum, f) => sum + f.sizeBytes, 0);
    let ignored = 0;
    const ignoredFolder = (path: string) =>
      path.split(String.fromCharCode(92)).join('/').split('/').slice(0, -1)
        .some(part => IGNORED_PATH_PARTS.has(part.toLowerCase()));
    const reserve = (bytes: number) => {
      total += bytes;
      if (total > MAX_PROJECT_BYTES) throw new Error('Project exceeds 50 MB.');
      if (accepted.length + stagedFiles.length >= MAX_PROJECT_FILES)
        throw new Error('Project exceeds 500 files.');
    };

    try {
      for (const file of Array.from(files)) {
        const relPath =
          ((file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name).replace(
            /\\/g,
            '/',
          );
        const lower = file.name.toLowerCase();

        if (ignoredFolder(relPath)) { ignored++; continue; }
        if (lower.endsWith('.zip')) {
          if (file.size > MAX_ZIP_BYTES) throw new Error('ZIP archive exceeds 25 MB.');
          if (!projectName) {
            setProjectName(file.name.replace(/\.zip$/i, ''));
          }
          const zip = await JSZip.loadAsync(file);
          if (Object.keys(zip.files).length > 25_000)
            throw new Error('Too many ZIP entries. Remove dependency and build folders.');
          let zipAcceptedAny = false;
          for (const [entryPath, zipEntry] of Object.entries(zip.files)) {
            if (zipEntry.dir) continue;
            if (ignoredFolder(entryPath)) { ignored++; continue; }
            if (!isSafeRelativePath(entryPath)) {
              warnings.push(`Rejected unsafe or ignored path in archive: ${entryPath}`);
              continue;
            }
            if (!isAllowedExtension(entryPath)) {
              warnings.push(`Skipped unsupported file type: ${entryPath}`);
              continue;
            }
            const bytes = await readEntry(zipEntry);
            if (!bytes) {
              warnings.push(`Rejected ${entryPath} (exceeds 1 MB limit).`);
              continue;
            }
            const sizeBytes = bytes.byteLength;
            reserve(sizeBytes);
            const content = new TextDecoder().decode(bytes);
            const name = entryPath.split('/').pop() || entryPath;
            zipAcceptedAny = true;
            accepted.push({
              id: `up-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              path: entryPath,
              name,
              content,
              sizeBytes,
              language: detectLanguageFromFilename(name),
              updatedAt: new Date().toISOString(),
            });
          }
          if (zipAcceptedAny) acceptedRawFiles.push(file);
        } else {
          if (!isSafeRelativePath(relPath)) {
            warnings.push(`Skipped ignored or secret path: ${relPath}`);
            continue;
          }
          if (!isAllowedExtension(relPath)) {
            warnings.push(`Skipped unsupported file: ${relPath}`);
            continue;
          }
          if (file.size > MAX_FILE_BYTES) {
            warnings.push(`Rejected ${relPath} (exceeds 1 MB limit).`);
            continue;
          }
          reserve(file.size);
          const content = await file.text();
          acceptedRawFiles.push(file);
          const name = relPath.split('/').pop() || relPath;
          accepted.push({
            id: `up-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            path: relPath,
            name,
            content,
            sizeBytes: file.size,
            language: detectLanguageFromFilename(name),
            updatedAt: new Date().toISOString(),
          });
        }
      }

      if (accepted.length > 0) {
        setRawFiles((prev) => [...prev, ...acceptedRawFiles]);
        setStagedFiles((prev) => [...prev, ...accepted]);
        if (!previewFileId) setPreviewFileId(accepted[0].id);
        if (!projectName && accepted[0]) {
          const rootFolder = accepted[0].path.includes('/')
            ? accepted[0].path.split('/')[0]
            : accepted[0].name.replace(/\.[^.]+$/, '');
          setProjectName(rootFolder || 'uploaded-project');
        }
        pushToast({
          type: 'success',
          title: 'Files validated',
          description: `Loaded ${accepted.length} safe project file(s).`,
        });
      }
      if (ignored) warnings.unshift(`Excluded ${ignored} files in ignored folders.`);
      setValidationWarnings(warnings);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'File parsing failed',
        description: err instanceof Error ? err.message : 'Invalid file or archive.',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim() || stagedFiles.length === 0) {
      pushToast({
        type: 'warning',
        title: 'Missing project info',
        description: 'Provide a project name and upload at least one valid file.',
      });
      return;
    }

    setProcessing(true);
    try {
      let created;
      if (authToken && rawFiles.length > 0) {
        created = await uploadProjectToBackend({
          name: projectName.trim(),
          description: description.trim() || 'Uploaded via AgentLab Project Intake.',
          entryCommand: entryCommand.trim() || 'python main.py',
          files: rawFiles,
        });
      } else {
        created = createProject({
          name: projectName.trim(),
          description: description.trim() || 'Uploaded via AgentLab Project Intake.',
          serverPath: serverPath.trim() || undefined,
          entryCommand: entryCommand.trim() || undefined,
          source: 'upload',
          files: stagedFiles,
        });
      }

      if (created.files[0]) {
        openFileInWorkspace(created.id, created.files[0].id);
      }
      pushToast({
        type: 'success',
        title: authToken && rawFiles.length > 0 ? 'Project uploaded & analyzed' : 'Project created in workspace',
        description: `${created.name} (${created.files.length} files)`,
      });
      navigate(authToken && created.backendProjectId ? `/analyzer/${created.id}` : '/workspace');
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Project upload failed',
        description: err instanceof Error ? err.message : 'Unable to upload project.',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleRunServerRepair = async () => {
    const cmd = entryCommand.trim().split(/\s+/).filter(Boolean);
    if (authToken && rawFiles.length > 0 && !serverPath.trim()) {
      setProcessing(true);
      try {
        const uploaded = await uploadProjectToBackend({
          name: projectName.trim() || 'uploaded-project',
          description: description.trim() || 'Uploaded via AgentLab Project Intake.',
          entryCommand: entryCommand.trim() || 'python main.py',
          files: rawFiles,
        });
        await startRepairMission({
          project_id: uploaded.backendProjectId || uploaded.id,
          command: cmd.length ? cmd : ['python', 'main.py'],
          requirement: description.trim() || `Verify and repair project ${uploaded.name}.`,
          dependency_approved: false,
          timeout: 30,
        });
        navigate('/missions');
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'Project upload failed',
          description: err instanceof Error ? err.message : 'Unable to upload project.',
        });
      } finally {
        setProcessing(false);
      }
      return;
    }

    if (!serverPath.trim()) {
      pushToast({
        type: 'warning',
        title: 'Server path or sign-in required',
        description: 'Sign in to upload files to the backend, or enter a server project path.',
      });
      return;
    }
    await startRepairMission({
      project_path: serverPath.trim(),
      command: cmd.length ? cmd : ['python', 'main.py'],
      requirement: description.trim() || `Verify and repair project ${projectName || 'uploaded project'}.`,
      dependency_approved: false,
      timeout: 30,
    });
    navigate('/missions');
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-mono uppercase tracking-widest text-amber-300">
          SECURE PROJECT INTAKE
        </span>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
          Upload & Validate Project
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Validate Python files or ZIP archives client-side, inspect contents safely without browser
          execution, and mount into your Workspace.
        </p>
      </div>

      {/* Security & Backend Endpoint Transparency Notice */}
      <div className="lab-card p-4 border-violet-500/35 bg-violet-500/5 flex items-start gap-3">
        <Info className="w-5 h-5 text-violet-300 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-300 space-y-1 leading-relaxed">
          <p className="font-semibold text-violet-200">
            Sandbox Security & Backend Endpoint Status
          </p>
          <p>
            Uploaded code is <strong>never executed in the browser</strong>. Files are validated
            against the 1 MB / extension / path-traversal rules matching{' '}
            <code className="font-mono text-emerald-300">agent/project_reader.py</code>. When signed
            in, files upload securely to{' '}
            <code className="font-mono text-emerald-300">POST /projects/upload</code> into your
            isolated user workspace and run inside the backend sandbox via{' '}
            <code className="font-mono text-emerald-300">POST /project/repair</code>.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Drag-and-Drop + Project Metadata Form */}
        <div className="xl:col-span-5 space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files.length) {
                void processFileList(e.dataTransfer.files);
              }
            }}
            className={`lab-card p-8 border-2 border-dashed text-center transition-all cursor-pointer ${
              dragging
                ? 'border-emerald-400 bg-emerald-500/10 shadow-glow-emerald'
                : 'border-slate-700 hover:border-emerald-500/50'
            }`}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".py,.js,.jsx,.ts,.tsx,.html,.css,.java,.c,.cpp,.go,.rs,.sql,.txt,.json,.md,.toml,.yaml,.yml,.xml,.gradle,.zip"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) void processFileList(e.target.files);
              }}
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) void processFileList(e.target.files);
              }}
            />

            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto mb-3">
              <UploadCloud className="w-6 h-6 text-emerald-400" />
            </div>
            <h2 className="font-display text-base font-semibold text-white">
              {processing ? 'Validating & analyzing files...' : 'Drop project files or a .ZIP archive here'}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Supports multi-language source folders, .ZIP archives, and config manifests (25 MB per ZIP, 50 MB total, 500 files, 1 MB per file)
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="lab-btn-ghost text-xs"
              >
                Browse Files / ZIP
              </button>
              <button
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation();
                  folderInputRef.current?.click();
                }}
                className="lab-btn-ghost text-xs"
              >
                Select Project Folder
              </button>
            </div>
          </div>

          {validationWarnings.length > 0 && (
            <div className="lab-card p-4 border-amber-500/40 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <AlertTriangle className="w-4 h-4" />
                <span>Validation Warnings ({validationWarnings.length})</span>
              </div>
              <ul className="text-xs text-amber-200/80 space-y-1 max-h-28 overflow-y-auto font-mono">
                {validationWarnings.map((w, i) => (
                  <li key={i}>• {w}</li>
                ))}
              </ul>
            </div>
          )}

          <form onSubmit={handleCreateProject} className="lab-card p-5 space-y-4">
            <h3 className="font-display text-base font-semibold text-white">Project Configuration</h3>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">PROJECT NAME *</label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="Enter project name"
                className="lab-input"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">DESCRIPTION</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What does this project do?"
                className="lab-input"
              />
            </div>

            <div className="pt-2 border-t border-slate-800 space-y-3">
              <p className="text-[11px] font-mono text-slate-400 uppercase">
                Optional: Backend Repair Link
              </p>
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">
                  SERVER PROJECT PATH
                </label>
                <input
                  type="text"
                  value={serverPath}
                  onChange={(e) => setServerPath(e.target.value)}
                  placeholder="D:\path\to\project"
                  className="lab-input font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">
                  ENTRY COMMAND
                </label>
                <input
                  type="text"
                  value={entryCommand}
                  onChange={(e) => setEntryCommand(e.target.value)}
                  placeholder="python main.py"
                  className="lab-input font-mono text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="submit"
                disabled={!projectName.trim() || stagedFiles.length === 0}
                className="lab-btn-primary flex-1"
              >
                <FolderPlus className="w-4 h-4" />
                <span>{authToken ? 'Upload & Analyze Project' : 'Create in Workspace'}</span>
              </button>
              {(serverPath.trim() || (authToken && rawFiles.length > 0)) && (
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => void handleRunServerRepair()}
                  className="lab-btn-violet"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Run Sandbox Repair</span>
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Right: Validated File Tree & Safe File Preview */}
        <div className="xl:col-span-7 lab-card overflow-hidden flex flex-col min-h-[520px]">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between bg-[#080d1a]">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>STAGED FILES ({stagedFiles.length})</span>
            </div>
            {stagedFiles.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setStagedFiles([]);
                  setRawFiles([]);
                  setPreviewFileId(null);
                }}
                className="text-xs font-mono text-rose-300 hover:text-rose-200 inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>

          {stagedFiles.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500">
              <FileCode2 className="w-10 h-10 mb-3 opacity-40" />
              <p className="text-sm font-medium text-slate-300">No files staged yet</p>
              <p className="text-xs mt-1 max-w-sm">
                Upload Python source files or a ZIP project archive to validate and preview contents here.
              </p>
            </div>
          ) : (
            <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0">
              <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-800 p-2 overflow-y-auto space-y-1 max-h-64 md:max-h-none">
                {stagedFiles.map((file) => (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => setPreviewFileId(file.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-mono text-left ${
                      previewFile?.id === file.id
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                        : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                    }`}
                  >
                    <span className="truncate">{file.path}</span>
                    <span className="text-[10px] opacity-70 shrink-0">
                      {formatBytes(file.sizeBytes)}
                    </span>
                  </button>
                ))}
              </div>

              <div className="md:col-span-8 min-h-[320px]">
                {previewFile && (
                  <CodeViewer
                    value={previewFile.content}
                    language={previewFile.language}
                    readOnly
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
