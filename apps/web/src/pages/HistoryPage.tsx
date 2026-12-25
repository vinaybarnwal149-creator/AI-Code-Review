import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { SEVERITIES, SUPPORTED_LANGUAGES } from '@ai-review/shared';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SeverityBadge } from '../components/SeverityBadge';
import { apiFetch, type ReviewListItem } from '../lib/api';
import { useAuth } from '../lib/auth';

export function HistoryPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const q = searchParams.get('q') ?? '';
  const language = searchParams.get('language') ?? '';
  const type = searchParams.get('type') ?? '';
  const severity = searchParams.get('severity') ?? '';
  const from = searchParams.get('from') ?? '';
  const to = searchParams.get('to') ?? '';
  const sort = searchParams.get('sort') ?? 'newest';
  const page = Number(searchParams.get('page') ?? '1') || 1;

  const updateParam = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    if (val) next.set(key, val);
    else next.delete(key);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next);
  };

  const apiQuery = new URLSearchParams();
  if (q) apiQuery.set('q', q);
  if (language) apiQuery.set('language', language);
  if (type) apiQuery.set('type', type);
  if (severity) apiQuery.set('severity', severity);
  if (from) apiQuery.set('from', from);
  if (to) apiQuery.set('to', to);
  apiQuery.set('sort', sort);
  apiQuery.set('page', String(page));
  apiQuery.set('pageSize', '20');

  const { data, isLoading, error } = useQuery({
    queryKey: ['reviews', apiQuery.toString()],
    queryFn: () =>
      apiFetch<{ items: ReviewListItem[]; page: number; total: number }>(
        `/api/reviews?${apiQuery.toString()}`,
        token!,
      ),
    enabled: Boolean(token),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/api/reviews/${id}`, token!, { method: 'DELETE' }),
    onSuccess: () => {
      setDeleteId(null);
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });

  const totalPages = data ? Math.max(1, Math.ceil(data.total / 20)) : 1;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#16213A]">History</h1>
          <p className="mt-1 text-sm text-[#5A6478]">Search, filter, and open past reviews.</p>
        </div>
        <Link
          to="/reviews/new"
          className="inline-flex min-h-[44px] items-center rounded-[6px] bg-[#3446C8] px-4 text-sm font-medium text-white"
        >
          New review
        </Link>
      </div>

      {/* Filters */}
      <div className="mt-6 grid gap-3 rounded-[4px] border border-[#D9DEE8] bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
        <input
          type="search"
          aria-label="Search reviews"
          placeholder="Search title, project, file..."
          value={q}
          onChange={(e) => updateParam('q', e.target.value)}
          className="min-h-[44px] rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm lg:col-span-2"
        />
        <select
          aria-label="Filter by language"
          value={language}
          onChange={(e) => updateParam('language', e.target.value)}
          className="min-h-[44px] rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm capitalize"
        >
          <option value="">All languages</option>
          {SUPPORTED_LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by submission type"
          value={type}
          onChange={(e) => updateParam('type', e.target.value)}
          className="min-h-[44px] rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm"
        >
          <option value="">All types</option>
          <option value="paste">Paste</option>
          <option value="upload">Upload</option>
        </select>
        <select
          aria-label="Filter by highest severity"
          value={severity}
          onChange={(e) => updateParam('severity', e.target.value)}
          className="min-h-[44px] rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm capitalize"
        >
          <option value="">All severities</option>
          {SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          aria-label="Sort reviews"
          value={sort}
          onChange={(e) => updateParam('sort', e.target.value)}
          className="min-h-[44px] rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm"
        >
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="score_desc">Highest score</option>
          <option value="score_asc">Lowest score</option>
        </select>
        <input
          type="date"
          aria-label="From date"
          value={from}
          onChange={(e) => updateParam('from', e.target.value)}
          className="min-h-[44px] rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm"
        />
        <input
          type="date"
          aria-label="To date"
          value={to}
          onChange={(e) => updateParam('to', e.target.value)}
          className="min-h-[44px] rounded-[6px] border border-[#D9DEE8] bg-white px-3 text-sm"
        />
      </div>

      {isLoading && <p className="mt-6 text-sm text-[#5A6478]">Loading reviews...</p>}
      {error && (
        <p role="alert" className="mt-6 text-sm text-[#B3261E]">
          {error instanceof Error ? error.message : 'Failed to load reviews'}
        </p>
      )}

      {data && data.items.length === 0 && (
        <div className="mt-6 rounded-[4px] border border-[#D9DEE8] bg-white p-8 text-sm text-[#5A6478]">
          No matching reviews found.
        </div>
      )}

      {data && data.items.length > 0 && (
        <>
          {/* Desktop table */}
          <div className="mt-6 hidden overflow-x-auto rounded-[4px] border border-[#D9DEE8] bg-white md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#D9DEE8] bg-[#F7F9FC] text-xs font-medium text-[#5A6478]">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Language</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Findings</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9DEE8]">
                {data.items.map((rev) => (
                  <tr key={rev.id} className="hover:bg-[#F7F9FC]">
                    <td className="px-4 py-3 font-medium">
                      <Link to={`/reviews/${rev.id}`} className="text-[#3446C8] hover:underline">
                        {rev.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-[#5A6478]">{rev.projectName}</td>
                    <td className="px-4 py-3 capitalize text-[#5A6478]">
                      {rev.languages.join(', ')}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {rev.overallScore !== null ? `${rev.overallScore}/100` : rev.status}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {rev.highestSeverity ? (
                          <SeverityBadge severity={rev.highestSeverity} />
                        ) : (
                          <span className="text-xs text-[#5A6478]">None</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#5A6478]">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteId(rev.id)}
                        aria-label={`Delete ${rev.title}`}
                        className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[6px] text-[#5A6478] hover:text-[#B3261E]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="mt-6 space-y-3 md:hidden">
            {data.items.map((rev) => (
              <div key={rev.id} className="rounded-[4px] border border-[#D9DEE8] bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/reviews/${rev.id}`}
                    className="font-medium text-[#3446C8] hover:underline"
                  >
                    {rev.title}
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDeleteId(rev.id)}
                    aria-label={`Delete ${rev.title}`}
                    className="min-h-[44px] min-w-[44px] text-[#5A6478]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-1 text-xs text-[#5A6478]">
                  {rev.projectName} · {rev.languages.join(', ')} ·{' '}
                  {new Date(rev.createdAt).toLocaleDateString()}
                </div>
                <div className="mt-3 flex items-center justify-between">
                  {rev.highestSeverity ? (
                    <SeverityBadge severity={rev.highestSeverity} />
                  ) : (
                    <span className="text-xs text-[#5A6478]">No findings</span>
                  )}
                  <span className="text-sm font-medium">
                    {rev.overallScore !== null ? `${rev.overallScore}/100` : rev.status}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between text-sm">
              <span className="text-[#5A6478]">
                Page {page} of {totalPages} ({data.total} total)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => updateParam('page', String(page - 1))}
                  className="min-h-[44px] rounded-[6px] border border-[#D9DEE8] bg-white px-4 disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => updateParam('page', String(page + 1))}
                  className="min-h-[44px] rounded-[6px] border border-[#D9DEE8] bg-white px-4 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete review"
        message="Delete this review? This can't be undone."
        onCancel={() => setDeleteId(null)}
        onConfirm={() => deleteId && deleteMutation.mutate(deleteId)}
        busy={deleteMutation.isPending}
      />
    </div>
  );
}
