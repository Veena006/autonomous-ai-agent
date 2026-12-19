import { useState } from 'react';
import { ChevronDown, FlaskConical, Loader2, WandSparkles } from 'lucide-react';
import JSZip from 'jszip';
import { useNavigate } from 'react-router-dom';
import { useLab } from '../context/LabContext';
import { requestJson } from '../services/api';
import type { LocalProject } from '../types/agent';

type Source = { path: string; content: string };
type Draft = { changes: Source[]; summary: string };
type Result = { name: string; code: string; status: string; detail: string };
type Check = { name: string; selector: string; check: 'exists' | 'contains' | 'valid' | 'invalid'; value: string };
type Suite = { kind: 'python'; cases: Result[] } | { kind: 'html'; cases: Check[] };
const html = (path: string) => /\.html?$/i.test(path);

function markup(source: string) {
  // Template contents remain detached. Never mount project scripts in AgentLab.
  const template = document.createElement('template');
  template.innerHTML = source;
  return template;
}

function inspect(source: string, checks: Check[]): Result[] {
  return checks.map(({ name, selector, check, value }) => {
    const code = [selector, check, JSON.stringify(value)].join(' · ');
    try {
      const node = markup(source).content.querySelector(selector);
      if (!node) return { name, code, status: 'failed', detail: 'Element missing' };
      let pass = true;
      let detail = '';
      if (check === 'contains') pass = (node.textContent ?? '').includes(value);
      if (check === 'valid' || check === 'invalid') {
        if (!(node instanceof HTMLInputElement || node instanceof HTMLSelectElement ||
              node instanceof HTMLTextAreaElement) || !node.willValidate) {
          throw new Error('Choose a field with native validation.');
        }
        node.value = value;
        pass = node.checkValidity() === (check === 'valid');
        detail = node.validationMessage || 'Browser accepted the value.';
      }
      return { name, code, status: pass ? 'passed' : 'failed', detail };
    } catch (err) {
      return { name, code, status: 'error', detail: String(err) };
    }
  });
}

function preview(files: Source[], page: Source) {
  const doc = markup(page.content);
  doc.content.querySelectorAll('script,base,meta,iframe,object,embed').forEach(n => n.remove());
  doc.content.querySelectorAll('link[rel="stylesheet"]').forEach(node => {
    const href = node.getAttribute('href') || '';
    const base = 'https://preview.invalid/' + page.path;
    let url: URL;
    try { url = new URL(href, base); } catch { return; }
    if (url.origin !== 'https://preview.invalid') return;
    const path = url.pathname.slice(1);
    const css = files.find(f => f.path === path);
    if (css) {
      const style = document.createElement('style');
      style.textContent = css.content.replace(/<\/style/gi, '');
      node.replaceWith(style);
    }
  });
  return `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'">${doc.innerHTML}`;
}

function preferred(files: Source[]) {
  return files.find(f => /(^|\/)(signup|register)\.html?$/i.test(f.path))
    ?? files.find(f => /(^|\/)main\.py$/.test(f.path))
    ?? files.find(f => html(f.path) || f.path.endsWith('.py')) ?? files[0];
}

export function ProjectStudio({ project }: { project: LocalProject }) {
  const { apiBaseUrl, authToken, uploadProjectToBackend } = useLab();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [goal, setGoal] = useState(project.source === 'generated' ? project.description : '');
  const [focus, setFocus] = useState(preferred(project.files)?.path ?? '');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [snapshot, setSnapshot] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const originals = project.files.map(({ path, content }) => ({ path, content }));
  const version = JSON.stringify(originals);
  const stale = !!snapshot && version !== snapshot;
  const merged = new Map(originals.map(f => [f.path, f]));
  draft?.changes.forEach(f => merged.set(f.path, f));
  const files = Array.from(merged.values());
  const page = merged.get(focus);
  const passed = results.filter(r => r.status === 'passed').length;
  const canTest = html(focus) || files.some(f => f.path.endsWith('.py'));

  async function task(label: string, work: () => Promise<void>) {
    setBusy(label);
    setError('');
    try { await work(); }
    catch (err) { setError(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(''); }
  }

  function request<T>(route: string) {
    if (!authToken) throw new Error('Sign in to use project tools.');
    return requestJson<T>(apiBaseUrl, '/studio/' + route, {
      method: 'POST', body: JSON.stringify({ files, goal, focus }),
    }, 180000, authToken);
  }

  function reset() {
    setDraft(null);
    setSnapshot('');
    setResults([]);
    setShowPreview(false);
    setError('');
    setFocus(preferred(originals)?.path ?? '');
  }

  async function propose() {
    setResults([]);
    const proposal = await request<Draft>('draft');
    setSnapshot(version);
    setDraft(proposal);
    const next = preferred(proposal.changes);
    if (next) setFocus(next.path);
    setShowPreview(!!next && html(next.path));
  }

  async function runTests() {
    setResults([]);
    const suite = await request<Suite>('test');
    setSnapshot(version);
    setResults(suite.kind === 'python' ? suite.cases : inspect(page?.content ?? '', suite.cases));
  }

  async function exportProject(save: boolean, archive?: File) {
    // Reattach ignored assets only to a local download, never to an API request.
    const zip = archive ? await JSZip.loadAsync(archive) : new JSZip();
    if (archive) {
      for (const entry of Object.values(zip.files)) {
        const path = entry.unsafeOriginalName || entry.name;
        const mode = Number(entry.unixPermissions) & 0o170000;
        if (/^[\/]|[\\:\x00]/.test(path) || path.split('/').includes('..') || mode === 0o120000) {
          throw new Error('This archive contains unsafe paths or symlinks.');
        }
      }
      if (originals.some(f => !zip.file(f.path))) throw new Error('Select the original project ZIP.');
      for (const change of draft?.changes ?? []) {
        const prior = originals.find(f => f.path === change.path);
        const entry = zip.file(change.path);
        if (entry && (!prior || await entry.async('string') !== prior.content)) {
          throw new Error('Source differs from the ZIP at ' + change.path + '. Use a matching original.');
        }
      }
    }
    const exported = archive ? draft?.changes ?? [] : files;
    exported.forEach(f => zip.file(f.path, f.content));
    const name = project.name + '-updated';
    const file = new File([await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })],
      name + '.zip', { type: 'application/zip' });
    if (save) {
      const copy = await uploadProjectToBackend({
        name, description: goal, entryCommand: project.entryCommand || 'python main.py', files: [file],
      });
      navigate('/analyzer/' + copy.id);
    } else {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    }
  }

  return <section className="rounded-2xl border border-emerald-400/25 bg-gradient-to-r from-emerald-950/30 to-slate-950/70 text-sm">
    <button className="w-full flex items-center text-left gap-3 p-4" aria-expanded={open}
      onClick={() => setOpen(!open)}>
      <FlaskConical className="text-emerald-300 shrink-0" size={21}/>
      <span className="flex-1 min-w-0"><strong className="text-white">Generate tests &amp; edit project</strong>
        <span className="block text-xs text-slate-400 truncate">{project.name} · {files.length} files</span></span>
      {busy && <Loader2 className="animate-spin" size={16}/>}
      <ChevronDown className={open ? 'rotate-180' : ''} size={18}/>
    </button>
    {open && <div className="px-4 pb-4 space-y-4">
      <div className="grid md:grid-cols-[1fr_32%] gap-3">
        <label className="text-xs text-slate-300">What should this project do?
          <textarea className="lab-input mt-1 w-full text-sm" rows={3} maxLength={8000}
            placeholder="Add a responsive signup page with email validation, password confirmation and a link to login."
            value={goal} disabled={!!busy || !!draft}
            onChange={e => { setGoal(e.target.value); setResults([]); }}/>
        </label>
        <label className="text-xs text-slate-300">Focus file
          <select className="lab-input w-full mt-1 text-xs" value={focus} disabled={!!busy}
            onChange={e => { setFocus(e.target.value); setResults([]); setShowPreview(false); }}>
            {files.map(f => <option key={f.path}>{f.path}</option>)}
          </select>
        </label>
      </div>
      <p className="text-xs text-slate-400">Selected project source is shared with the model. Remove secrets first.
        {html(focus) ? ' HTML checks use browser form validation. Scripts, submissions and server signup are not tested.'
          : canTest ? ' Python tests run in separate sandboxes with installed packages only.'
          : ' You can draft changes here. Choose a static HTML page or Python project to run tests.'}</p>
      {stale && <p role="alert" className="text-amber-300">Source changed. Reset before continuing.</p>}
      <div className="flex flex-wrap gap-2">
        {!draft && <button className="lab-btn-violet text-xs" disabled={!!busy || stale || !goal.trim()}
          onClick={() => task('Preparing changes', propose)}><WandSparkles size={15}/> Draft changes</button>}
        <button className="lab-btn-primary text-xs" disabled={!!busy || stale || !canTest}
          onClick={() => task('Generating and running tests', runTests)}>
          <FlaskConical size={15}/> Generate &amp; run tests{draft ? ' on draft' : ''}</button>
        {html(focus) && <button className="lab-btn-ghost text-xs" onClick={() => setShowPreview(!showPreview)}>
          {showPreview ? 'Hide preview' : 'Preview design'}</button>}
        {(draft || stale) && <button className="lab-btn-ghost text-xs" disabled={!!busy} onClick={reset}>
          {stale ? 'Reset' : 'Discard draft'}</button>}
      </div>
      {busy && <p role="status" className="text-emerald-300">{busy}…</p>}
      {error && <p role="alert" className="text-rose-300 break-words">{error}</p>}
      {draft && <div className="space-y-2">
        <h3 className="font-semibold text-violet-200">Review changes · Original preserved</h3>
        <p className="text-slate-300 whitespace-pre-wrap">{draft.summary}</p>
        {draft.changes.map(f => {
          const before = originals.find(o => o.path === f.path);
          return <details key={f.path} className="bg-slate-950/75 rounded-xl p-3">
            <summary className="cursor-pointer text-xs font-mono break-all">{before ? 'Modified' : 'New'} · {f.path}</summary>
            <div className="grid lg:grid-cols-2 gap-2 mt-3">
              {[before?.content, f.content].map((text, i) => <div key={i} className="min-w-0">
                <span className="text-xs text-slate-400">{i ? 'Proposed' : 'Original'}</span>
                <pre className="text-xs max-h-64 overflow-auto py-2">{text ?? 'New file'}</pre></div>)}
            </div>
          </details>;
        })}
      </div>}
      {showPreview && page && html(focus) && <div>
        <p className="text-xs mb-2 text-slate-400">Static design preview · Scripts and network disabled</p>
        <iframe title="Static design preview" sandbox="" referrerPolicy="no-referrer"
          className="h-96 w-full bg-white rounded-xl pointer-events-none" tabIndex={-1} srcDoc={preview(files,page)}/>
      </div>}
      {results.length > 0 && !stale && <div aria-live="polite" className="space-y-2">
        <h3 className="font-semibold">{passed} of {results.length} checks passed · {draft ? 'Draft' : 'Original'}</h3>
        {results.map((r, i) => <details key={i} className="bg-slate-950/70 rounded-xl p-3" open={r.status !== 'passed'}>
          <summary className="cursor-pointer"><span className={r.status === 'passed' ? 'text-emerald-300' : 'text-amber-300'}>
            {r.status.toUpperCase()}</span> · {r.name}</summary>
          <pre className="mt-2 whitespace-pre-wrap break-words text-xs text-slate-300">{r.code}</pre>
          {r.detail && <pre className="mt-2 text-xs whitespace-pre-wrap break-words text-slate-400">{r.detail}</pre>}
        </details>)}
      </div>}
      {draft && !stale && <>
        <p className="text-xs text-slate-400">Saving a copy includes accepted source files only. To retain skipped assets, select your original ZIP below. This local merge keeps all other files, including any private files. Review before sharing.</p>
        <div className="flex gap-2 flex-wrap">
          <button className="lab-btn-primary text-xs" disabled={!!busy} onClick={() => task('Saving copy', () => exportProject(true))}>Approve &amp; save as copy</button>
          <button className="lab-btn-ghost text-xs" disabled={!!busy} onClick={() => task('Packaging files', () => exportProject(false))}>Download draft ZIP</button>
          <label className="lab-btn-ghost text-xs cursor-pointer focus-within:ring-2">
            Merge into original ZIP &amp; download
            <input type="file" className="sr-only" accept=".zip" disabled={!!busy}
              onChange={event => {
                const archive = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                if (archive) void task('Merging ZIP locally', () => exportProject(false, archive));
              }}/>
          </label>
        </div>
      </>}
    </div>}
  </section>;
}
