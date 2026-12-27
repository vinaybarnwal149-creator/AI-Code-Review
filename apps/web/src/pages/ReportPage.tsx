import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import Markdown from 'react-markdown';
import { Copy, Download, RefreshCw, Trash2 } from 'lucide-react';
import { CATEGORY_LABELS, SEVERITIES } from '@ai-review/shared';
import { CodeMirrorPane } from '../components/CodeMirrorPane';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SeverityBadge } from '../components/SeverityBadge';
import { apiFetch, type ReviewReport } from '../lib/api';
import { useAuth } from '../lib/auth';

type ReportTab = 'findings' | 'complexity' | 'explanation' | 'documentation' | 'refactoring';

export function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<ReportTab>('findings');
  const [selectedFile, setSelectedFile] = useState<string>('');
  const [activeLine, setActiveLine] = useState<number | null>(null);
  const [sevFilter, setSevFilter] = useState<string>('');
  const [catFilter, setCatFilter] = useState<string>('');
  const [srcFilter, setSrcFilter] = useState<string>('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [slowNotice, setSlowNotice] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['review', id],
    queryFn: () =>
      apiFetch<ReviewReport>(`/api/reviews/${id}`, token!, {}, () => setSlowNotice(true)),
    enabled: Boolean(token && id),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status === 'queued' || status === 'analyzing' || status === 'ai') {
        return 2000;
      }
      return false;
    },
  });

  useEffect(() => {
    setSelectedFile('');
    setActiveLine(null);
    setSevFilter('');
    setCatFilter('');
    setSrcFilter('');
  }, [id]);

  useEffect(() => {
    if (data?.files?.length && !selectedFile) {
      setSelectedFile(data.files[0].fileName);
    }
  }, [data, selectedFile]);

  const deleteMutation = useMutation({
    mutationFn: () => apiFetch<void>(`/api/reviews/${id}`, token!, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
      navigate('/reviews');
    },
  });

  const retryMutation = useMutation({
    mutationFn: () => apiFetch(`/api/reviews/${id}/retry-ai`, token!, { method: 'POST' }),
    onSuccess: () => {
      refetch();
    },
  });

  const currentFile = useMemo(
    () => data?.files.find((f) => f.fileName === selectedFile) ?? data?.files[0],
    [data, selectedFile],
  );

  const fileFindings = useMemo(() => {
    if (!data) return [];
    if (currentFile && data.files.length > 1) {
      return data.findings.filter((f) => f.fileName === currentFile.fileName);
    }
    return data.findings;
  }, [data, currentFile]);

  const availableCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of fileFindings) {
      counts.set(f.category, (counts.get(f.category) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [fileFindings]);

  const filteredFindings = useMemo(() => {
    return fileFindings.filter((f) => {
      if (sevFilter && f.severity !== sevFilter) return false;
      if (catFilter && f.category !== catFilter) return false;
      if (srcFilter && f.source !== srcFilter) return false;
      return true;
    });
  }, [fileFindings, sevFilter, catFilter, srcFilter]);

  const annotatedLines = useMemo(
    () =>
      filteredFindings
        .map((f) => f.lineNumber)
        .filter((ln): ln is number => typeof ln === 'number' && ln >= 1),
    [filteredFindings],
  );

  const copyText = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const downloadMarkdown = (fileName: string, content: string) => {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName}.docs.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-[#5A6478]">Loading review report...</p>
        {slowNotice && (
          <p className="text-sm text-[#5A6478]">
            Waking the server. This can take about a minute on the free plan.
          </p>
        )}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div role="alert" className="rounded-[4px] border border-[#F5B8B5] bg-[#FDECEC] p-4 text-sm text-[#B3261E]">
        {error instanceof Error ? error.message : 'Review not found.'}
      </div>
    );
  }

  const isRunning = data.status === 'queued' || data.status === 'analyzing' || data.status === 'ai';

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#D9DEE8] pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-[#16213A]">{data.title}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#5A6478]">
            <span>{data.projectName}</span>
            <span>{new Date(data.createdAt).toLocaleString()}</span>
            <span className="capitalize">Status: {data.status}</span>
            {data.status === 'partial' && (
              <span className="font-medium text-[#A84600]">Static checks only</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-4">
          {data.overallScore !== null && (
            <div className="text-right">
              <div className="text-2xl font-bold text-[#16213A]">{data.overallScore}/100</div>
              <div className="text-[11px] text-[#5A6478]">Score is a guide, not a guarantee</div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            aria-label="Delete review"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm font-medium text-[#B3261E] hover:bg-[#FDECEC]"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
        </div>
      </div>

      {/* Live status */}
      {isRunning && (
        <div
          aria-live="polite"
          className="mt-6 flex items-center gap-3 rounded-[4px] border border-[#D9DEE8] bg-white p-4 text-sm"
        >
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#3446C8] border-t-transparent" />
          <span>
            Running stage: <strong className="capitalize">{data.status}</strong>...
          </span>
        </div>
      )}

      {data.status === 'partial' && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#F4C8A8] bg-[#FFF0E5] p-4 text-sm text-[#A84600]">
          <span>
            Static analysis finished, but the AI review didn&apos;t.
            {data.errorMessage && !data.errorMessage.startsWith('Static analysis finished')
              ? ` (${data.errorMessage})`
              : ''}{' '}
            Retry AI review.
          </span>
          <button
            type="button"
            onClick={() => retryMutation.mutate()}
            disabled={retryMutation.isPending}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] bg-[#A84600] px-4 text-sm font-medium text-white"
          >
            <RefreshCw className="h-4 w-4" />
            Retry AI review
          </button>
        </div>
      )}

      {data.status === 'failed' && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#F5B8B5] bg-[#FDECEC] p-4 text-sm text-[#B3261E]">
          <span>{data.errorMessage || 'Review failed.'}</span>
          <button
            type="button"
            onClick={() => retryMutation.mutate()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] bg-[#B3261E] px-4 text-sm font-medium text-white"
          >
            Retry
          </button>
        </div>
      )}

      {/* File selector */}
      {data.files.length > 1 && (
        <div className="mt-5 flex items-center gap-3">
          <label htmlFor="file-select" className="text-sm font-medium text-[#16213A]">
            File:
          </label>
          <select
            id="file-select"
            value={currentFile?.fileName ?? ''}
            onChange={(e) => {
              setSelectedFile(e.target.value);
              setActiveLine(null);
            }}
            className="min-h-[44px] rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm"
          >
            {data.files.map((f) => (
              <option key={f.id} value={f.fileName}>
                {f.fileName}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-[#D9DEE8]">
        {(
          [
            ['findings', `Findings (${data.findings.length})`],
            ['complexity', 'Complexity'],
            ['explanation', 'Explanation'],
            ['documentation', 'Documentation'],
            ['refactoring', 'Refactoring'],
          ] as Array<[ReportTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`min-h-[44px] border-b-2 px-4 text-sm font-medium ${
              tab === key
                ? 'border-[#3446C8] text-[#3446C8]'
                : 'border-transparent text-[#5A6478] hover:text-[#16213A]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab 1: Findings */}
      {tab === 'findings' && currentFile && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7">
            <CodeMirrorPane
              value={currentFile.content}
              language={currentFile.language}
              readOnly
              annotatedLines={annotatedLines}
              activeLine={activeLine}
              height="520px"
            />
          </div>

          <div className="space-y-4 lg:col-span-5">
            <div className="grid grid-cols-3 gap-2">
              <select
                aria-label="Filter findings by severity"
                value={sevFilter}
                onChange={(e) => setSevFilter(e.target.value)}
                className="min-h-[44px] rounded-[6px] border border-[#D9DEE8] bg-white px-2 text-xs capitalize"
              >
                <option value="">All severities</option>
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter findings by category"
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="min-h-[44px] rounded-[6px] border border-[#D9DEE8] bg-white px-2 text-xs"
              >
                <option value="">All categories ({fileFindings.length})</option>
                {availableCategories.map(([cat, count]) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat as keyof typeof CATEGORY_LABELS] ?? cat} ({count})
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter findings by source"
                value={srcFilter}
                onChange={(e) => setSrcFilter(e.target.value)}
                className="min-h-[44px] rounded-[6px] border border-[#D9DEE8] bg-white px-2 text-xs"
              >
                <option value="">All sources</option>
                <option value="static">Static</option>
                <option value="ai">AI</option>
              </select>
            </div>

            {filteredFindings.length === 0 ? (
              <div className="rounded-[4px] border border-[#D9DEE8] bg-white p-5 text-sm text-[#5A6478]">
                No issues found by these checks. That doesn&apos;t guarantee the code is bug-free.
              </div>
            ) : (
              <div className="max-h-[460px] space-y-3 overflow-y-auto pr-1">
                {filteredFindings.map((f) => (
                  <div
                    key={f.id}
                    onClick={() => f.lineNumber && setActiveLine(f.lineNumber)}
                    className={`cursor-pointer rounded-[4px] border bg-white p-4 transition-colors ${
                      activeLine && f.lineNumber === activeLine
                        ? 'border-[#3446C8]'
                        : 'border-[#D9DEE8] hover:border-[#5A6478]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <SeverityBadge severity={f.severity} />
                        <span className="text-xs text-[#5A6478]">
                          {f.source.toUpperCase()} ·{' '}
                          {CATEGORY_LABELS[f.category] ?? f.category}
                        </span>
                      </div>
                      <span className="font-mono text-xs text-[#5A6478]">
                        {f.lineNumber ? `Line ${f.lineNumber}` : 'File-level'}
                      </span>
                    </div>
                    <h3 className="mt-2 text-sm font-semibold text-[#16213A]">{f.issue}</h3>
                    <p className="mt-1 text-xs text-[#5A6478]">{f.explanation}</p>
                    {f.suggestedFix && (
                      <div className="mt-2 rounded-[4px] border border-[#D9DEE8] bg-[#F7F9FC] p-2.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-[#16213A]">Suggested fix</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              copyText(f.suggestedFix!, f.id);
                            }}
                            className="inline-flex items-center gap-1 text-[#3446C8] hover:underline"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            {copiedId === f.id ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <p className="mt-1 text-[#16213A]">{f.suggestedFix}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Complexity */}
      {tab === 'complexity' && currentFile && (
        <div className="mt-6 space-y-6">
          {currentFile.metrics.unavailable ? (
            <div className="rounded-[4px] border border-[#D9DEE8] bg-white p-5 text-sm text-[#5A6478]">
              Complexity metrics are unavailable because this file contains a syntax error (
              {currentFile.metrics.totalLines} total lines).
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div className="rounded-[4px] border border-[#D9DEE8] bg-white p-4">
                  <div className="text-xs text-[#5A6478]">Total lines</div>
                  <div className="mt-1 text-xl font-semibold">{currentFile.metrics.totalLines}</div>
                </div>
                <div className="rounded-[4px] border border-[#D9DEE8] bg-white p-4">
                  <div className="text-xs text-[#5A6478]">Code lines</div>
                  <div className="mt-1 text-xl font-semibold">
                    {currentFile.metrics.nonBlankNonCommentLines ?? 0}
                  </div>
                </div>
                <div className="rounded-[4px] border border-[#D9DEE8] bg-white p-4">
                  <div className="text-xs text-[#5A6478]">Functions</div>
                  <div className="mt-1 text-xl font-semibold">
                    {currentFile.metrics.functionCount ?? 0}
                  </div>
                </div>
                <div className="rounded-[4px] border border-[#D9DEE8] bg-white p-4">
                  <div className="text-xs text-[#5A6478]">Classes</div>
                  <div className="mt-1 text-xl font-semibold">
                    {currentFile.metrics.classCount ?? 0}
                  </div>
                </div>
                <div className="rounded-[4px] border border-[#D9DEE8] bg-white p-4">
                  <div className="text-xs text-[#5A6478]">File complexity</div>
                  <div className="mt-1 text-xl font-semibold">
                    {currentFile.metrics.fileComplexity ?? 0}
                  </div>
                </div>
              </div>

              {data.complexityNotes && (
                <div className="rounded-[4px] border border-[#D9DEE8] bg-white p-4 text-sm text-[#5A6478]">
                  {data.complexityNotes}
                </div>
              )}

              <div className="overflow-x-auto rounded-[4px] border border-[#D9DEE8] bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#D9DEE8] bg-[#F7F9FC] text-xs font-medium text-[#5A6478]">
                    <tr>
                      <th className="px-4 py-3">Function</th>
                      <th className="px-4 py-3">Start line</th>
                      <th className="px-4 py-3">Length (lines)</th>
                      <th className="px-4 py-3">Cyclomatic complexity</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D9DEE8]">
                    {currentFile.metrics.functions.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-4 text-[#5A6478]">
                          No functions detected in this file.
                        </td>
                      </tr>
                    ) : (
                      currentFile.metrics.functions.map((fn, i) => (
                        <tr key={`${fn.name}-${i}`}>
                          <td className="px-4 py-3 font-mono text-xs">{fn.name}</td>
                          <td className="px-4 py-3">{fn.startLine}</td>
                          <td className="px-4 py-3">{fn.length}</td>
                          <td className="px-4 py-3 font-medium">{fn.complexity}</td>
                          <td className="px-4 py-3">
                            {fn.flagged ? (
                              <SeverityBadge severity="medium" />
                            ) : (
                              <span className="text-xs text-[#5A6478]">OK</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab 3: Explanation */}
      {tab === 'explanation' && (
        <div className="prose prose-sm mt-6 max-w-none rounded-[4px] border border-[#D9DEE8] bg-white p-6">
          {data.summary && <p className="font-medium text-[#16213A]">{data.summary}</p>}
          {data.explanation ? (
            <Markdown>{data.explanation}</Markdown>
          ) : (
            <p className="text-sm text-[#5A6478]">No AI explanation available for this review.</p>
          )}
        </div>
      )}

      {/* Tab 4: Documentation */}
      {tab === 'documentation' && currentFile && (
        <div className="mt-6 rounded-[4px] border border-[#D9DEE8] bg-white p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#D9DEE8] pb-3">
            <h2 className="text-base font-semibold">{currentFile.fileName}</h2>
            {currentFile.documentation && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => copyText(currentFile.documentation!, 'doc')}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#D9DEE8] px-3 text-xs font-medium"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedId === 'doc' ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadMarkdown(currentFile.fileName, currentFile.documentation!)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#D9DEE8] px-3 text-xs font-medium"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download .md
                </button>
              </div>
            )}
          </div>
          {currentFile.documentation ? (
            <div className="prose prose-sm max-w-none">
              <Markdown>{currentFile.documentation}</Markdown>
            </div>
          ) : (
            <p className="text-sm text-[#5A6478]">No generated documentation available.</p>
          )}
        </div>
      )}

      {/* Tab 5: Refactoring */}
      {tab === 'refactoring' && (
        <div className="mt-6 space-y-4">
          {data.refactoring.length === 0 ? (
            <div className="rounded-[4px] border border-[#D9DEE8] bg-white p-6 text-sm text-[#5A6478]">
              No refactoring recommendations for this submission.
            </div>
          ) : (
            data.refactoring.map((item, idx) => (
              <div key={idx} className="rounded-[4px] border border-[#D9DEE8] bg-white p-5">
                <h3 className="text-base font-semibold text-[#16213A]">{item.title}</h3>
                <p className="mt-1 text-sm text-[#5A6478]">{item.reason}</p>
                {item.code && (
                  <pre className="mt-3 overflow-x-auto rounded-[4px] border border-[#D9DEE8] bg-[#F7F9FC] p-3 font-mono text-xs">
                    <code>{item.code}</code>
                  </pre>
                )}
              </div>
            ))
          )}
        </div>
      )}

      <ConfirmDialog
        open={deleteOpen}
        title="Delete review"
        message="Delete this review? This can't be undone."
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
        busy={deleteMutation.isPending}
      />
    </div>
  );
}
