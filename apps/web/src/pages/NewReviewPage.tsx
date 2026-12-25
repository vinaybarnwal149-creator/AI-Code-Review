import { useState, type DragEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2, Upload } from 'lucide-react';
import { ALLOWED_EXTENSIONS, LIMITS, SUPPORTED_LANGUAGES, type Language } from '@ai-review/shared';
import { CodeMirrorPane } from '../components/CodeMirrorPane';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth';

export function NewReviewPage() {
  const { token } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'paste' | 'upload'>('paste');
  const [language, setLanguage] = useState<Language>('javascript');
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [projectName, setProjectName] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const addFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    setError('');
    const next = [...files];
    for (const f of Array.from(incoming)) {
      if (next.length >= LIMITS.UPLOAD_MAX_FILES) {
        setError(`Maximum ${LIMITS.UPLOAD_MAX_FILES} files allowed.`);
        break;
      }
      const ext = `.${f.name.split('.').pop()?.toLowerCase() ?? ''}`;
      if (!ALLOWED_EXTENSIONS.includes(ext as (typeof ALLOWED_EXTENSIONS)[number])) {
        setError(`Unsupported file "${f.name}". Allowed: ${ALLOWED_EXTENSIONS.join(', ')}`);
        continue;
      }
      if (f.size > LIMITS.UPLOAD_MAX_FILE_BYTES) {
        setError(`"${f.name}" exceeds the 100 KB per-file limit.`);
        continue;
      }
      next.push(f);
    }
    const totalBytes = next.reduce((s, f) => s + f.size, 0);
    if (totalBytes > LIMITS.UPLOAD_MAX_TOTAL_BYTES) {
      setError('Total upload size cannot exceed 200 KB.');
      return;
    }
    setFiles(next);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    addFiles(e.dataTransfer.files);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (tab === 'paste') {
        if (!code.trim()) {
          setError('Please paste some code before submitting.');
          setBusy(false);
          return;
        }
        if (code.length > LIMITS.PASTE_MAX_CHARS) {
          setError(`Code exceeds ${LIMITS.PASTE_MAX_CHARS.toLocaleString()} characters.`);
          setBusy(false);
          return;
        }
        const res = await apiFetch<{ id: string }>('/api/reviews', token!, {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim() || undefined,
            projectName: projectName.trim() || undefined,
            language,
            code,
          }),
        });
        navigate(`/reviews/${res.id}`);
        return;
      }

      if (files.length === 0) {
        setError('Please add at least one file to upload.');
        setBusy(false);
        return;
      }
      const formData = new FormData();
      if (title.trim()) formData.append('title', title.trim());
      if (projectName.trim()) formData.append('projectName', projectName.trim());
      for (const f of files) {
        formData.append('files', f);
      }
      const res = await apiFetch<{ id: string }>('/api/reviews', token!, {
        method: 'POST',
        body: formData,
      });
      navigate(`/reviews/${res.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit review');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold text-[#16213A]">New review</h1>
      <p className="mt-1 text-sm text-[#5A6478]">
        Submit JavaScript, TypeScript, or Python code for static analysis and AI review.
      </p>

      <div className="mt-6 flex gap-2 border-b border-[#D9DEE8]">
        <button
          type="button"
          onClick={() => setTab('paste')}
          className={`min-h-[44px] border-b-2 px-4 text-sm font-medium ${
            tab === 'paste'
              ? 'border-[#3446C8] text-[#3446C8]'
              : 'border-transparent text-[#5A6478] hover:text-[#16213A]'
          }`}
        >
          Paste code
        </button>
        <button
          type="button"
          onClick={() => setTab('upload')}
          className={`min-h-[44px] border-b-2 px-4 text-sm font-medium ${
            tab === 'upload'
              ? 'border-[#3446C8] text-[#3446C8]'
              : 'border-transparent text-[#5A6478] hover:text-[#16213A]'
          }`}
        >
          Upload files
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="rev-title" className="block text-sm font-medium text-[#16213A]">
              Title (optional)
            </label>
            <input
              id="rev-title"
              type="text"
              maxLength={LIMITS.TITLE_MAX_CHARS}
              placeholder={tab === 'paste' ? 'Pasted snippet' : 'First file name'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="rev-project" className="block text-sm font-medium text-[#16213A]">
              Project name (optional)
            </label>
            <input
              id="rev-project"
              type="text"
              maxLength={LIMITS.PROJECT_NAME_MAX_CHARS}
              placeholder={LIMITS.DEFAULT_PROJECT_NAME}
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm"
            />
          </div>
        </div>

        {tab === 'paste' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="w-48">
                <label htmlFor="rev-lang" className="block text-sm font-medium text-[#16213A]">
                  Language
                </label>
                <select
                  id="rev-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                  className="mt-1 min-h-[44px] w-full rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm capitalize"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
              <span className="text-xs text-[#5A6478]">
                {code.length.toLocaleString()} / {LIMITS.PASTE_MAX_CHARS.toLocaleString()} chars
              </span>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-[#16213A]">Code</label>
              <CodeMirrorPane value={code} language={language} onChange={setCode} height="360px" />
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              className="rounded-[4px] border border-dashed border-[#D9DEE8] bg-white p-8 text-center"
            >
              <Upload className="mx-auto h-6 w-6 text-[#5A6478]" />
              <p className="mt-2 text-sm font-medium text-[#16213A]">
                Drag and drop source files here, or choose files
              </p>
              <p className="mt-1 text-xs text-[#5A6478]">
                1 to 5 UTF-8 files (.js, .jsx, .ts, .tsx, .py). Max 100 KB per file, 200 KB total.
              </p>
              <label className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center rounded-[6px] border border-[#D9DEE8] bg-white px-4 text-sm font-medium text-[#16213A] hover:bg-[#F7F9FC]">
                Choose files
                <input
                  type="file"
                  multiple
                  accept=".js,.jsx,.ts,.tsx,.py"
                  onChange={(e) => addFiles(e.target.files)}
                  className="sr-only"
                />
              </label>
            </div>

            {files.length > 0 && (
              <ul className="divide-y divide-[#D9DEE8] rounded-[4px] border border-[#D9DEE8] bg-white">
                {files.map((f, idx) => (
                  <li key={`${f.name}-${idx}`} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <div className="text-sm font-medium text-[#16213A]">{f.name}</div>
                      <div className="text-xs text-[#5A6478]">{(f.size / 1024).toFixed(1)} KB</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove ${f.name}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[6px] text-[#5A6478] hover:text-[#B3261E]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <p className="rounded-[4px] border border-[#D9DEE8] bg-white p-3 text-xs text-[#5A6478]">
          Privacy notice: Submitted code is stored in your review history and sent to Google&apos;s
          AI service. Do not submit secrets, API keys, or confidential code.
        </p>

        {error && (
          <p role="alert" className="text-sm text-[#B3261E]">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="min-h-[44px] rounded-[6px] bg-[#3446C8] px-6 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
        >
          {busy ? 'Submitting...' : 'Review code'}
        </button>
      </form>
    </div>
  );
}
