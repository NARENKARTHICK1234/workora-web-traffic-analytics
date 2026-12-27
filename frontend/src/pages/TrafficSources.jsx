import { Award, AlertCircle, BarChart3, IndianRupee, TrendingUp } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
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
  SOURCE_COLORS,
  formatDuration,
  formatINR,
  formatNumber,
  formatPercent,
} from '../utils/formatters'

const TIER_TONES = {
  'High Quality': 'emerald',
  'High Value / High Bounce': 'cyan',
  'Volume Driver': 'purple',
  'Needs Review': 'rose',
}

export default function TrafficSources() {
  const { startDate, endDate, refreshKey, resetDates } = useFilters()

  const { data, loading, error, refetch } = useAnalytics(
    (signal) => api.getTrafficSources({ start_date: startDate, end_date: endDate }, signal),
    [startDate, endDate, refreshKey]
  )

  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState message={error} onRetry={refetch} />
  if (!data || !data.sources.length) return <EmptyState onReset={resetDates} />

  const { sources, totals, highlights } = data
  const sortedByRps = [...sources].sort((a, b) => b.revenue_per_session - a.revenue_per_session)
  const sortedBySessions = [...sources].sort((a, b) => b.sessions - a.sessions)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Traffic Source Analysis · Channel Quality"
        title="Compare channels by rate & value — not volume alone"
        description="Every rate is displayed alongside its session count (n) to distinguish high-intent channels from high-volume, high-bounce sources."
      />

      {/* Highlight Quality Callouts */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="glass-card rounded-2xl border-emerald-500/25 p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
            <Award className="h-4 w-4" /> Highest Visitor Quality
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white">{highlights.best_quality_source}</p>
          {sources.find((s) => s.source === highlights.best_quality_source) && (
            <p className="mt-1 text-xs text-slate-400">
              {formatINR(sources.find((s) => s.source === highlights.best_quality_source).revenue_per_session, 2)}/session ·{' '}
              {sources.find((s) => s.source === highlights.best_quality_source).conversion_rate}% conv. ·{' '}
              {sources.find((s) => s.source === highlights.best_quality_source).bounce_rate}% bounce
            </p>
          )}
        </div>

        <div className="glass-card rounded-2xl border-cyan-500/25 p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
            <BarChart3 className="h-4 w-4" /> Largest Volume Driver
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white">{highlights.highest_volume_source}</p>
          {sources.find((s) => s.source === highlights.highest_volume_source) && (
            <p className="mt-1 text-xs text-slate-400">
              {formatNumber(sources.find((s) => s.source === highlights.highest_volume_source).sessions)} sessions (
              {sources.find((s) => s.source === highlights.highest_volume_source).share_of_sessions}% share)
            </p>
          )}
        </div>

        <div className="glass-card rounded-2xl border-rose-500/25 p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-400">
            <AlertCircle className="h-4 w-4" /> Lowest Efficiency Channel
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white">{highlights.lowest_quality_source}</p>
          {sources.find((s) => s.source === highlights.lowest_quality_source) && (
            <p className="mt-1 text-xs text-slate-400">
              {formatINR(sources.find((s) => s.source === highlights.lowest_quality_source).revenue_per_session, 2)}/session ·{' '}
              {sources.find((s) => s.source === highlights.lowest_quality_source).bounce_rate}% bounce
            </p>
          )}
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCard
          title="Direct & Ads lead conversion rate; Social trails far behind"
          subtitle="Conversion rate (%) by traffic source — sorted descending with session count (n)"
          delay={0.08}
        >
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sources} margin={{ top: 24, right: 20, left: 0, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="source"
                  tick={{ fill: '#CBD5E1', fontSize: 12 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.18)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 'dataMax + 2.5']}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={
                    <ChartTooltip
                      valueFormatter={(val, _n, p) =>
                        `${val}% (${formatNumber(p.orders)} orders / ${formatNumber(p.sessions)} sess.)`
                      }
                    />
                  }
                />
                <Bar dataKey="conversion_rate" name="Conversion Rate" radius={[8, 8, 0, 0]} maxBarSize={68}>
                  {sources.map((entry) => (
                    <Cell key={entry.source} fill={SOURCE_COLORS[entry.source] || '#22D3EE'} />
                  ))}
                  <LabelList
                    dataKey="conversion_rate"
                    position="top"
                    formatter={(v) => `${v}%`}
                    style={{ fill: '#E2E8F0', fontSize: 12, fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap justify-center gap-3 text-[11px] text-slate-400">
            {sources.map((s) => (
              <span key={s.source} className="font-mono">
                {s.source}: n={formatNumber(s.sessions)}
              </span>
            ))}
          </div>
        </ChartCard>

        <ChartCard
          title="Revenue per session reveals true value of every visit"
          subtitle="Total order revenue divided by all sessions from that source (₹/session)"
          delay={0.12}
        >
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sortedByRps} margin={{ top: 24, right: 20, left: 6, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="source"
                  tick={{ fill: '#CBD5E1', fontSize: 12 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.18)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 'dataMax + 30']}
                  tickFormatter={(v) => `₹${v}`}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={
                    <ChartTooltip
                      valueFormatter={(val, _n, p) =>
                        `${formatINR(val, 2)}/sess (Total: ${formatINR(p.revenue)})`
                      }
                    />
                  }
                />
                <Bar dataKey="revenue_per_session" name="Revenue / Session" radius={[8, 8, 0, 0]} maxBarSize={68}>
                  {sortedByRps.map((entry) => (
                    <Cell key={entry.source} fill={SOURCE_COLORS[entry.source] || '#A78BFA'} />
                  ))}
                  <LabelList
                    dataKey="revenue_per_session"
                    position="top"
                    formatter={(v) => `₹${v.toFixed(0)}`}
                    style={{ fill: '#E2E8F0', fontSize: 12, fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex items-center justify-center gap-2 text-[11px] text-slate-400">
            <IndianRupee className="h-3 w-3 text-cyan-400" />
            Site Average: <span className="font-mono font-semibold text-white">{formatINR(totals.revenue_per_session, 2)}/session</span>
          </div>
        </ChartCard>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <ChartCard
          title="Sessions & bounce rate comparison"
          subtitle="High volume paired with bounce rate context"
          className="lg:col-span-2"
          delay={0.16}
        >
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sortedBySessions} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="source"
                  tick={{ fill: '#CBD5E1', fontSize: 12 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.18)' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  label={{ value: 'Sessions', angle: -90, position: 'insideLeft', style: { fill: '#64748B', fontSize: 11 } }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 80]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: '#F472B6', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={
                    <ChartTooltip
                      valueFormatter={(val, name) =>
                        name.includes('Bounce') ? `${val}%` : formatNumber(val)
                      }
                    />
                  }
                />
                <Bar yAxisId="left" dataKey="sessions" name="Sessions" radius={[6, 6, 0, 0]} maxBarSize={54}>
                  {sortedBySessions.map((entry) => (
                    <Cell key={entry.source} fill={SOURCE_COLORS[entry.source] || '#38BDF8'} fillOpacity={0.85} />
                  ))}
                </Bar>
                <Bar yAxisId="right" dataKey="bounce_rate" name="Bounce Rate (%)" fill="#F472B6" fillOpacity={0.7} radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Traffic share donut"
          subtitle="Session mix across all 4 sources"
          delay={0.2}
        >
          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={sortedBySessions}
                  dataKey="sessions"
                  nameKey="source"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={86}
                  paddingAngle={3}
                  stroke="rgba(4,8,20,0.9)"
                  strokeWidth={2}
                >
                  {sortedBySessions.map((entry) => (
                    <Cell key={entry.source} fill={SOURCE_COLORS[entry.source]} />
                  ))}
                </Pie>
                <Tooltip
                  content={
                    <ChartTooltip
                      valueFormatter={(v, _n, p) => `${formatNumber(v)} (${p.share_of_sessions}%)`}
                    />
                  }
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-1 grid grid-cols-2 gap-2 text-xs">
            {sortedBySessions.map((s) => (
              <div key={s.source} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: SOURCE_COLORS[s.source] }} />
                <span className="text-slate-300">{s.source}</span>
                <span className="ml-auto font-mono text-slate-400">{s.share_of_sessions}%</span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Detailed Source Performance Table */}
      <ChartCard
        title="Full traffic source performance matrix"
        subtitle="Session counts are always shown alongside bounce rate, conversion rate, and revenue per session"
        footer={
          <span className="flex items-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5 text-cyan-400" />
            Note: Traffic source is recorded per visit (last touch). A customer who discovers via Ads may convert later on a Direct visit.
          </span>
        }
        delay={0.24}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 pr-4">Source</th>
                <th className="px-3 py-3 text-right">Sessions (n)</th>
                <th className="px-3 py-3 text-right">Bounce Rate</th>
                <th className="px-3 py-3 text-right">Orders</th>
                <th className="px-3 py-3 text-right">Conv. Rate</th>
                <th className="px-3 py-3 text-right">Total Revenue</th>
                <th className="px-3 py-3 text-right">Rev / Session</th>
                <th className="px-3 py-3 text-right">Eng. Duration</th>
                <th className="pl-3 py-3">Quality Assessment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {sources.map((row) => (
                <tr key={row.source} className="transition-colors hover:bg-navy-800/45">
                  <td className="py-3.5 pr-4 font-semibold text-white">
                    <span className="flex items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: SOURCE_COLORS[row.source] }}
                      />
                      {row.source}
                    </span>
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono text-slate-200">
                    {formatNumber(row.sessions)}
                    <span className="ml-1.5 text-[11px] text-slate-500">({row.share_of_sessions}%)</span>
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono text-slate-200">
                    {formatPercent(row.bounce_rate, 1)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono text-slate-200">
                    {formatNumber(row.orders)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono font-semibold text-emerald-300">
                    {formatPercent(row.conversion_rate, 2)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono text-slate-200">
                    {formatINR(row.revenue)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono font-semibold text-cyan-300">
                    {formatINR(row.revenue_per_session, 2)}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono text-slate-300">
                    {formatDuration(row.engaged_session_duration)}
                  </td>
                  <td className="pl-3 py-3.5">
                    <Badge tone={TIER_TONES[row.quality_tier] || 'slate'}>{row.quality_tier}</Badge>
                  </td>
                </tr>
              ))}
              {/* Totals Row */}
              <tr className="border-t-2 border-cyan-500/30 bg-navy-900/70 font-semibold text-white">
                <td className="py-3.5 pr-4">All Sources</td>
                <td className="px-3 py-3.5 text-right font-mono">{formatNumber(totals.total_sessions)}</td>
                <td className="px-3 py-3.5 text-right font-mono">{formatPercent(totals.bounce_rate, 1)}</td>
                <td className="px-3 py-3.5 text-right font-mono">{formatNumber(totals.total_orders)}</td>
                <td className="px-3 py-3.5 text-right font-mono text-emerald-300">{formatPercent(totals.conversion_rate, 2)}</td>
                <td className="px-3 py-3.5 text-right font-mono">{formatINR(totals.total_revenue)}</td>
                <td className="px-3 py-3.5 text-right font-mono text-cyan-300">{formatINR(totals.revenue_per_session, 2)}</td>
                <td className="px-3 py-3.5 text-right font-mono">{formatDuration(totals.engaged_session_duration)}</td>
                <td className="pl-3 py-3.5 text-xs text-slate-400">Site Benchmark</td>
              </tr>
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  )
}
