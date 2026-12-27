import { Info, Repeat, Users } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import ChartCard from '../components/ChartCard'
import ChartTooltip from '../components/ChartTooltip'
import { Badge, EmptyState, ErrorState, LoadingState, PageHeader } from '../components/StateViews'
import { useFilters } from '../context/FilterContext'
import { useAnalytics } from '../hooks/useAnalytics'
import { api } from '../services/api'
import {
  COHORT_COLORS,
  DEVICE_COLORS,
  formatDuration,
  formatNumber,
  formatPercent,
} from '../utils/formatters'

export default function UserBehaviour() {
  const { startDate, endDate, refreshKey, resetDates } = useFilters()

  const { data, loading, error, refetch } = useAnalytics(
    (signal) => api.getCohorts({ start_date: startDate, end_date: endDate }, signal),
    [startDate, endDate, refreshKey]
  )

  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState message={error} onRetry={refetch} />
  if (!data || !data.cohorts.length) return <EmptyState onReset={resetDates} />

  const { cohorts, cohort_totals, repeat_summary, duration_distribution, device_behaviour, landing_pages, cohort_note } = data

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="User Behaviour & Cohort Analysis"
        title="How first-visit cohorts engage over time"
        description="Visitors are grouped by the month of their very first session (Sep, Oct, or Nov 2026) to compare like with like."
      />

      {/* Crucial November Cohort Caveat Banner */}
      <div className="glass-card flex items-start gap-3.5 rounded-2xl border-amber-400/30 bg-amber-500/[0.06] p-4 sm:p-5">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/15 text-amber-300">
          <Info className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-amber-200">
            Important Context: Comparing the November 2026 Cohort Fairly
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">{cohort_note}</p>
        </div>
      </div>

      {/* Cohort KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cohorts.map((c) => (
          <div
            key={c.cohort}
            className="glass-card-hover rounded-2xl p-5"
            style={{ borderTop: `2px solid ${COHORT_COLORS[c.cohort] || '#22D3EE'}` }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {c.label} Cohort
              </span>
              {c.is_latest_cohort ? (
                <Badge tone="amber">Shorter Window</Badge>
              ) : (
                <Badge tone="cyan">Full Follow-up</Badge>
              )}
            </div>
            <p className="mt-2 font-display text-3xl font-bold text-white">
              {c.pageviews_per_user.toFixed(2)}
              <span className="ml-1.5 text-xs font-normal text-slate-400">pv / user</span>
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-3 text-[11px]">
              <div>
                <p className="text-slate-500">Users</p>
                <p className="font-mono font-semibold text-slate-200">{formatNumber(c.users)}</p>
              </div>
              <div>
                <p className="text-slate-500">Sessions</p>
                <p className="font-mono font-semibold text-slate-200">{formatNumber(c.sessions)}</p>
              </div>
              <div>
                <p className="text-slate-500">Sess/User</p>
                <p className="font-mono font-semibold text-cyan-300">{c.sessions_per_user.toFixed(2)}</p>
              </div>
            </div>
          </div>
        ))}

        {/* Repeat Visitor Summary Card */}
        <div className="glass-card rounded-2xl border-violet-500/25 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-violet-300">
              Repeat Visitors
            </span>
            <Repeat className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-white">
            {repeat_summary.repeat_user_pct}%
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {formatNumber(repeat_summary.repeat_visit_users)} of {formatNumber(repeat_summary.total_users)} users returned
          </p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-navy-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500"
              style={{ width: `${Math.min(100, repeat_summary.repeat_user_pct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Cohort Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCard
          title="Pageviews per user by first-visit cohort"
          subtitle="Total pageviews generated by each cohort ÷ unique users in that cohort"
          delay={0.1}
        >
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cohorts} margin={{ top: 24, right: 20, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#CBD5E1', fontSize: 12 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.18)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 'dataMax + 1.2']}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  label={{ value: 'Pageviews / User', angle: -90, position: 'insideLeft', style: { fill: '#64748B', fontSize: 11 } }}
                />
                <Tooltip
                  content={
                    <ChartTooltip
                      valueFormatter={(v, _n, p) =>
                        `${v} pv/user (${formatNumber(p.pageviews)} pv ÷ ${formatNumber(p.users)} users)`
                      }
                    />
                  }
                />
                <Bar dataKey="pageviews_per_user" name="Pageviews per User" radius={[8, 8, 0, 0]} maxBarSize={72}>
                  {cohorts.map((entry) => (
                    <Cell key={entry.cohort} fill={COHORT_COLORS[entry.cohort] || '#22D3EE'} />
                  ))}
                  <LabelList
                    dataKey="pageviews_per_user"
                    position="top"
                    formatter={(v) => `${Number(v).toFixed(2)}`}
                    style={{ fill: '#F8FAFC', fontSize: 12, fontWeight: 700 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Users vs sessions across monthly cohorts"
          subtitle={`Total: ${formatNumber(cohort_totals.users)} unique users generating ${formatNumber(cohort_totals.sessions)} sessions`}
          delay={0.14}
        >
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cohorts} margin={{ top: 10, right: 20, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#CBD5E1', fontSize: 12 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.18)' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => formatNumber(v)} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="users" name="Unique Users" fill="#8B5CF6" radius={[6, 6, 0, 0]} maxBarSize={48} />
                <Bar dataKey="sessions" name="Total Sessions" fill="#22D3EE" radius={[6, 6, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Session Duration & Device Bounce Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCard
          title="Session duration distribution (bounces separated at 0s)"
          subtitle="One-page bounced visits cannot be timed and are counted as 0 seconds"
          delay={0.18}
        >
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={duration_distribution} margin={{ top: 10, right: 16, left: 0, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="bucket"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.18)' }}
                  tickLine={false}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={
                    <ChartTooltip
                      valueFormatter={(v, _n, p) => `${formatNumber(v)} sessions (${p.share_pct}%)`}
                    />
                  }
                />
                <Bar dataKey="sessions" name="Sessions" radius={[6, 6, 0, 0]} maxBarSize={48}>
                  {duration_distribution.map((entry) => (
                    <Cell
                      key={entry.bucket}
                      fill={entry.is_bounced ? '#F472B6' : '#22D3EE'}
                      fillOpacity={entry.is_bounced ? 0.85 : 0.78}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Mobile experiences the highest bounce rate by device"
          subtitle="Comparison of bounce rate (%) and engaged duration across device categories"
          delay={0.22}
        >
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={device_behaviour} margin={{ top: 24, right: 20, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="device"
                  tick={{ fill: '#CBD5E1', fontSize: 12 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.18)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 60]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={
                    <ChartTooltip
                      valueFormatter={(v, _n, p) =>
                        `${v}% bounce (n=${formatNumber(p.sessions)} · Eng. avg ${formatDuration(p.engaged_duration)})`
                      }
                    />
                  }
                />
                <Bar dataKey="bounce_rate" name="Bounce Rate" radius={[8, 8, 0, 0]} maxBarSize={72}>
                  {device_behaviour.map((entry) => (
                    <Cell key={entry.device} fill={DEVICE_COLORS[entry.device] || '#38BDF8'} />
                  ))}
                  <LabelList
                    dataKey="bounce_rate"
                    position="top"
                    formatter={(v) => `${Number(v).toFixed(1)}%`}
                    style={{ fill: '#F8FAFC', fontSize: 12, fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Landing Page Performance (Sorted Bar Chart like PDF Example B) */}
      <ChartCard
        title="Visitors who land on the blog article or /offers bounce most often"
        subtitle="Sorted bounce rate by landing page with session count (n) — high bounce on informational blogs is normal; high bounce on /offers warrants landing-page optimization"
        delay={0.26}
      >
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={landing_pages}
              layout="vertical"
              margin={{ top: 8, right: 90, left: 30, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis
                type="number"
                domain={[0, 68]}
                tickFormatter={(v) => `${v}%`}
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                axisLine={{ stroke: 'rgba(148,163,184,0.18)' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="page"
                width={150}
                tick={{ fill: '#E2E8F0', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={
                  <ChartTooltip
                    valueFormatter={(v, _n, p) =>
                      `${v}% bounce (n=${formatNumber(p.sessions)} · ${p.conversion_rate}% conv. · Top: ${p.top_source})`
                    }
                  />
                }
              />
              <Bar dataKey="bounce_rate" name="Bounce Rate" radius={[0, 8, 8, 0]} barSize={28}>
                {landing_pages.map((entry) => (
                  <Cell
                    key={entry.page}
                    fill={
                      entry.bounce_rate >= 48
                        ? '#F472B6'
                        : entry.bounce_rate >= 35
                        ? '#38BDF8'
                        : '#22D3EE'
                    }
                  />
                ))}
                <LabelList
                  dataKey="bounce_rate"
                  position="right"
                  formatter={(v, _item) => `${Number(v).toFixed(1)}%`}
                  style={{ fill: '#E2E8F0', fontSize: 12, fontWeight: 600 }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 overflow-x-auto border-t border-slate-800/80 pt-4">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2 pr-3">Landing Page</th>
                <th className="px-3 py-2 text-right">Sessions (n)</th>
                <th className="px-3 py-2 text-right">Bounce Rate</th>
                <th className="px-3 py-2 text-right">Conv. Rate</th>
                <th className="px-3 py-2 text-right">Pages / Sess</th>
                <th className="pl-3 py-2">Top Traffic Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {landing_pages.map((lp) => (
                <tr key={lp.page} className="hover:bg-navy-800/40">
                  <td className="py-2.5 pr-3 font-mono text-cyan-300">{lp.page}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-200">{formatNumber(lp.sessions)}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-200">{formatPercent(lp.bounce_rate, 1)}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-emerald-300">{formatPercent(lp.conversion_rate, 2)}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-300">{lp.pages_per_session.toFixed(2)}</td>
                  <td className="pl-3 py-2.5 text-slate-300">
                    {lp.top_source} <span className="text-slate-500">({lp.top_source_share}%)</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      {/* Cohort Detail Table */}
      <ChartCard
        title="Monthly cohort breakdown"
        subtitle="Cohort sums match total unique users and sessions across the selected window"
        delay={0.3}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 pr-4">Cohort</th>
                <th className="px-3 py-3 text-right">Users</th>
                <th className="px-3 py-3 text-right">Sessions</th>
                <th className="px-3 py-3 text-right">Total Pageviews</th>
                <th className="px-3 py-3 text-right">PV / User</th>
                <th className="px-3 py-3 text-right">Sess / User</th>
                <th className="px-3 py-3 text-right">Bounce Rate</th>
                <th className="pl-3 py-3 text-right">Conv. Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {cohorts.map((c) => (
                <tr key={c.cohort} className="hover:bg-navy-800/40">
                  <td className="py-3 pr-4 font-semibold text-white">
                    <span className="flex items-center gap-2">
                      <Users className="h-3.5 w-3.5" style={{ color: COHORT_COLORS[c.cohort] }} />
                      {c.label}
                      {c.is_latest_cohort && <span className="text-[10px] text-amber-300">*</span>}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-slate-200">{formatNumber(c.users)}</td>
                  <td className="px-3 py-3 text-right font-mono text-slate-200">{formatNumber(c.sessions)}</td>
                  <td className="px-3 py-3 text-right font-mono text-slate-200">{formatNumber(c.pageviews)}</td>
                  <td className="px-3 py-3 text-right font-mono font-semibold text-cyan-300">{c.pageviews_per_user.toFixed(2)}</td>
                  <td className="px-3 py-3 text-right font-mono text-slate-300">{c.sessions_per_user.toFixed(2)}</td>
                  <td className="px-3 py-3 text-right font-mono text-slate-300">{formatPercent(c.bounce_rate, 1)}</td>
                  <td className="pl-3 py-3 text-right font-mono text-emerald-300">{formatPercent(c.conversion_rate, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[11px] text-amber-300/80">
            * November 2026 users had fewer weeks to return compared with September and October users.
          </p>
        </div>
      </ChartCard>
    </div>
  )
}
