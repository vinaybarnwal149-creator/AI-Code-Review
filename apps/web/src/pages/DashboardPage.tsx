import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { FilePlus2 } from 'lucide-react';
import { apiFetch, type DashboardStats } from '../lib/api';
import { useAuth } from '../lib/auth';
import { SeverityBadge } from '../components/SeverityBadge';

export function DashboardPage() {
  const { token } = useAuth();

  const { data, isLoading, error } = useQuery({
    queryKey: ['stats'],
    queryFn: () => apiFetch<DashboardStats>('/api/stats', token!),
    enabled: Boolean(token),
  });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#16213A]">Dashboard</h1>
          <p className="mt-1 text-sm text-[#5A6478]">Overview of your recent code reviews.</p>
        </div>
        <Link
          to="/reviews/new"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] bg-[#3446C8] px-4 text-sm font-medium text-white hover:opacity-90"
        >
          <FilePlus2 className="h-4 w-4" />
          New review
        </Link>
      </div>

      {isLoading && (
        <p className="mt-8 text-sm text-[#5A6478]">Loading dashboard...</p>
      )}

      {error && (
        <div role="alert" className="mt-6 rounded-[4px] border border-[#F5B8B5] bg-[#FDECEC] p-4 text-sm text-[#B3261E]">
          {error instanceof Error ? error.message : 'Failed to load dashboard.'}
        </div>
      )}

      {data && (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[4px] border border-[#D9DEE8] bg-white p-4">
              <div className="text-xs font-medium text-[#5A6478]">Total reviews</div>
              <div className="mt-1 text-2xl font-semibold text-[#16213A]">{data.totalReviews}</div>
            </div>
            <div className="rounded-[4px] border border-[#D9DEE8] bg-white p-4">
              <div className="text-xs font-medium text-[#5A6478]">Average score</div>
              <div className="mt-1 text-2xl font-semibold text-[#16213A]">
                {data.averageScore !== null ? `${data.averageScore}/100` : '—'}
              </div>
            </div>
            <div className="rounded-[4px] border border-[#D9DEE8] bg-white p-4">
              <div className="text-xs font-medium text-[#5A6478]">Critical / High findings</div>
              <div className="mt-1 flex items-center gap-3 text-lg font-semibold">
                <span className="text-[#B3261E]">{data.severityCounts.critical} Critical</span>
                <span className="text-[#A84600]">{data.severityCounts.high} High</span>
              </div>
            </div>
            <div className="rounded-[4px] border border-[#D9DEE8] bg-white p-4">
              <div className="text-xs font-medium text-[#5A6478]">Medium / Low findings</div>
              <div className="mt-1 flex items-center gap-3 text-lg font-semibold">
                <span className="text-[#7A5C00]">{data.severityCounts.medium} Medium</span>
                <span className="text-[#2F6690]">{data.severityCounts.low} Low</span>
              </div>
            </div>
          </div>

          <section className="mt-8">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#16213A]">Recent reviews</h2>
              {data.totalReviews > 0 && (
                <Link to="/reviews" className="text-sm font-medium text-[#3446C8] hover:underline">
                  View all history
                </Link>
              )}
            </div>

            {data.recentReviews.length === 0 ? (
              <div className="mt-4 rounded-[4px] border border-[#D9DEE8] bg-white p-8">
                <p className="text-sm text-[#5A6478]">
                  No reviews yet. Paste some code to get your first one.
                </p>
                <Link
                  to="/reviews/new"
                  className="mt-4 inline-flex min-h-[44px] items-center rounded-[6px] bg-[#3446C8] px-4 text-sm font-medium text-white"
                >
                  New review
                </Link>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-[#D9DEE8] rounded-[4px] border border-[#D9DEE8] bg-white">
                {data.recentReviews.map((rev) => (
                  <Link
                    key={rev.id}
                    to={`/reviews/${rev.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-[#F7F9FC]"
                  >
                    <div>
                      <div className="font-medium text-[#16213A]">{rev.title}</div>
                      <div className="mt-0.5 text-xs text-[#5A6478]">
                        {rev.projectName} · {rev.languages.join(', ')} ·{' '}
                        {new Date(rev.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {rev.highestSeverity && <SeverityBadge severity={rev.highestSeverity} />}
                      <span className="text-sm font-medium text-[#16213A]">
                        {rev.overallScore !== null ? `${rev.overallScore}/100` : rev.status}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
