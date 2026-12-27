import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowUpRight,
  Clock,
  IndianRupee,
  Layers,
  MousePointerClick,
  Sparkles,
  Timer,
  TrendingUp,
  Users,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import KpiCard from '../components/KpiCard'
import ChartCard from '../components/ChartCard'
import ChartTooltip from '../components/ChartTooltip'
import { Badge, EmptyState, ErrorState, LoadingState, PageHeader } from '../components/StateViews'
import { useFilters } from '../context/FilterContext'
import { useAnalytics } from '../hooks/useAnalytics'
import { api } from '../services/api'
import {
  DEVICE_COLORS,
  SOURCE_COLORS,
  formatDuration,
  formatINR,
  formatINRCompact,
  formatNumber,
  formatPercent,
  formatShortDate,
} from '../utils/formatters'

export default function ExecutiveOverview() {
  const navigate = useNavigate()
  const { startDate, endDate, refreshKey, resetDates, applyPreset } = useFilters()

  const { data, loading, error, refetch } = useAnalytics(
    (signal) => api.getOverview({ start_date: startDate, end_date: endDate }, signal),
    [startDate, endDate, refreshKey]
  )

  const dailyData = useMemo(() => data?.daily_trend || [], [data])

  const offerWindowVisible = useMemo(() => {
    if (!data?.offer_period || !dailyData.length) return null
    const start = data.offer_period.start
    const end = data.offer_period.end
    const visibleDates = dailyData.filter((d) => d.date >= start && d.date <= end)
    if (visibleDates.length < 2) return null
    return {
      x1: visibleDates[0].date,
      x2: visibleDates[visibleDates.length - 1].date,
    }
  }, [data, dailyData])

  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState message={error} onRetry={refetch} />
  if (!data || data.kpis.total_sessions === 0) {
    return <EmptyState onReset={resetDates} />
  }

  const { kpis, source_distribution, device_distribution, monthly_performance, offer_period } = data

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Executive Overview · Sep – Nov 2026"
        title="Zephyrlink Fibre Traffic Pulse"
        description="Real-time synthesis of website sessions, visitor engagement, conversion performance and order revenue across 40+ Indian cities."
        right={
          <>
            <Badge tone="emerald">
              <Sparkles className="h-3 w-3" />
              {offer_period.lift_pct > 0
                ? `+${offer_period.lift_pct}% Festive Offer Lift`
                : 'Live Analytics'}
            </Badge>
            <button onClick={() => applyPreset('offer')} className="btn-ghost text-xs">
              Focus Offer Peak
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </>
        }
      />

      {/* 8 Interactive KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          index={0}
          label="Total Sessions"
          value={kpis.total_sessions}
          formatter={(v) => formatNumber(Math.round(v))}
          subtitle={`${formatNumber(kpis.total_orders)} completed orders`}
          badge="Explorer"
          icon={Activity}
          accent="cyan"
          onClick={() => navigate('/data-explorer')}
        />
        <KpiCard
          index={1}
          label="Unique Users"
          value={kpis.unique_users}
          formatter={(v) => formatNumber(Math.round(v))}
          subtitle={`${(kpis.total_sessions / Math.max(1, kpis.unique_users)).toFixed(2)} sessions / user`}
          badge="Cohorts"
          icon={Users}
          accent="purple"
          onClick={() => navigate('/user-behaviour')}
        />
        <KpiCard
          index={2}
          label="Bounce Rate"
          value={kpis.bounce_rate}
          formatter={(v) => formatPercent(v, 1)}
          subtitle={`${formatNumber(kpis.bounced_sessions)} single-page visits`}
          badge="Guide def."
          icon={MousePointerClick}
          accent="rose"
          onClick={() => navigate('/exit-analysis')}
        />
        <KpiCard
          index={3}
          label="Avg. Session Duration"
          value={kpis.avg_session_duration}
          formatter={(v) => formatDuration(v)}
          subtitle="All visits (bounces = 0s)"
          icon={Clock}
          accent="blue"
        />
        <KpiCard
          index={4}
          label="Engaged Duration"
          value={kpis.engaged_session_duration}
          formatter={(v) => formatDuration(v)}
          subtitle={`${formatNumber(kpis.engaged_sessions)} non-bounced visits`}
          badge="Engaged"
          icon={Timer}
          accent="cyan"
        />
        <KpiCard
          index={5}
          label="Conversion Rate"
          value={kpis.conversion_rate}
          formatter={(v) => formatPercent(v, 2)}
          subtitle="Orders ÷ total sessions"
          badge="Funnel"
          icon={TrendingUp}
          accent="emerald"
          onClick={() => navigate('/conversion-funnel')}
        />
        <KpiCard
          index={6}
          label="Total Revenue"
          value={kpis.total_revenue}
          formatter={(v) => formatINR(Math.round(v))}
          subtitle={`₹${kpis.revenue_per_session.toFixed(2)} revenue / session`}
          badge={`AOV ${formatINRCompact(kpis.avg_order_value)}`}
          icon={IndianRupee}
          accent="purple"
          onClick={() => navigate('/traffic-sources')}
        />
        <KpiCard
          index={7}
          label="Avg. Pages / Session"
          value={kpis.avg_pages_per_session}
          formatter={(v) => v.toFixed(2)}
          subtitle={`${formatNumber(kpis.total_pageviews)} total pageviews`}
          icon={Layers}
          accent="amber"
        />
      </div>

      {/* Primary Traffic Trend Chart */}
      <ChartCard
        title={
          offer_period.lift_pct > 0
            ? `Daily visits rose ${offer_period.lift_pct}% during the Festive Offer period`
            : 'Daily website traffic trend with 7-day rolling average'
        }
        subtitle={`Shaded window marks 20 Oct – 15 Nov 2026 (${offer_period.offer_avg_daily_sessions} avg visits/day vs ${offer_period.other_avg_daily_sessions} on other days)`}
        action={
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-cyan-400/50" /> Daily
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded bg-cyan-300" /> 7-day avg
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-violet-400/40 bg-violet-500/20" /> Festive offer
            </span>
          </div>
        }
        delay={0.08}
      >
        <div className="h-[310px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={dailyData} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
              <defs>
                <linearGradient id="dailySessionsGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#22D3EE" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              {offerWindowVisible && (
                <ReferenceArea
                  x1={offerWindowVisible.x1}
                  x2={offerWindowVisible.x2}
                  fill="#8B5CF6"
                  fillOpacity={0.1}
                  stroke="#A78BFA"
                  strokeOpacity={0.28}
                  strokeDasharray="4 4"
                />
              )}
              <XAxis
                dataKey="date"
                tickFormatter={formatShortDate}
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                axisLine={{ stroke: 'rgba(148,163,184,0.18)' }}
                tickLine={false}
                minTickGap={26}
              />
              <YAxis
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                label={{
                  value: 'Sessions',
                  angle: -90,
                  position: 'insideLeft',
                  style: { fill: '#64748B', fontSize: 11 },
                }}
              />
              <Tooltip
                content={
                  <ChartTooltip
                    labelFormatter={(lbl) => formatShortDate(lbl)}
                    valueFormatter={(val, name) =>
                      name.includes('Revenue') ? formatINR(val) : formatNumber(val, name.includes('7-day') ? 1 : 0)
                    }
                  />
                }
              />
              <Area
                type="monotone"
                dataKey="sessions"
                name="Daily Sessions"
                stroke="#38BDF8"
                strokeOpacity={0.55}
                strokeWidth={1.5}
                fill="url(#dailySessionsGrad)"
              />
              <Line
                type="monotone"
                dataKey="ma7_sessions"
                name="7-day Average"
                stroke="#22D3EE"
                strokeWidth={2.75}
                dot={false}
                activeDot={{ r: 5, fill: '#22D3EE', stroke: '#040814', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* Distribution Donuts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Traffic Source Donut */}
        <ChartCard
          title="Organic & Direct account for the largest traffic share"
          subtitle="Session distribution across the four acquisition channels (with conversion rate on hover)"
          action={
            <button onClick={() => navigate('/traffic-sources')} className="text-xs font-medium text-cyan-400 hover:text-cyan-300">
              Deep dive →
            </button>
          }
          delay={0.12}
        >
          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={source_distribution}
                    dataKey="sessions"
                    nameKey="source"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={94}
                    paddingAngle={3}
                    stroke="rgba(4,8,20,0.9)"
                    strokeWidth={2}
                  >
                    {source_distribution.map((entry) => (
                      <Cell key={entry.source} fill={SOURCE_COLORS[entry.source] || '#60A5FA'} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={
                      <ChartTooltip
                        valueFormatter={(val, _n, p) =>
                          `${formatNumber(val)} (${p.share_pct}% · ${p.conversion_rate}% conv.)`
                        }
                      />
                    }
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-3">
              {source_distribution.map((item) => (
                <div
                  key={item.source}
                  className="flex items-center justify-between rounded-xl border border-slate-800/70 bg-navy-900/50 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: SOURCE_COLORS[item.source] }}
                    />
                    <div>
                      <p className="text-xs font-semibold text-white">{item.source}</p>
                      <p className="text-[11px] text-slate-400">
                        {formatNumber(item.sessions)} sessions · {item.conversion_rate}% conv.
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xs font-semibold text-slate-200">{item.share_pct}%</p>
                    <p className="font-mono text-[10px] text-cyan-400">₹{item.revenue_per_session}/sess</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </ChartCard>

        {/* Device Distribution Donut */}
        <ChartCard
          title="Mobile drives most visits, yet Desktop & Tablet convert higher"
          subtitle="Share of sessions by device category alongside order conversion rates"
          action={
            <button onClick={() => navigate('/conversion-funnel')} className="text-xs font-medium text-cyan-400 hover:text-cyan-300">
              See funnel →
            </button>
          }
          delay={0.16}
        >
          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={device_distribution}
                    dataKey="sessions"
                    nameKey="device"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={94}
                    paddingAngle={3}
                    stroke="rgba(4,8,20,0.9)"
                    strokeWidth={2}
                  >
                    {device_distribution.map((entry) => (
                      <Cell key={entry.device} fill={DEVICE_COLORS[entry.device] || '#38BDF8'} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={
                      <ChartTooltip
                        valueFormatter={(val, _n, p) =>
                          `${formatNumber(val)} (${p.share_pct}% · ${p.conversion_rate}% conv.)`
                        }
                      />
                    }
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-3">
              {device_distribution.map((item) => (
                <div
                  key={item.device}
                  className="flex items-center justify-between rounded-xl border border-slate-800/70 bg-navy-900/50 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: DEVICE_COLORS[item.device] }}
                    />
                    <div>
                      <p className="text-xs font-semibold text-white">{item.device}</p>
                      <p className="text-[11px] text-slate-400">
                        {formatNumber(item.sessions)} sessions · {item.orders} orders
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xs font-semibold text-emerald-300">{item.conversion_rate}%</p>
                    <p className="font-mono text-[10px] text-slate-400">{item.bounce_rate}% bounce</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </ChartCard>
      </div>

      {/* Revenue Performance & Conversion Overview Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCard
          title="Revenue performance by month"
          subtitle="Total first-payment order revenue (₹) and order volume per month"
          delay={0.2}
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly_performance} margin={{ top: 10, right: 12, left: 6, bottom: 5 }}>
                <defs>
                  <linearGradient id="revBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#A78BFA" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#06B6D4" stopOpacity={0.75} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#94A3B8', fontSize: 12 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.18)' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatINRCompact(v)}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={
                    <ChartTooltip
                      valueFormatter={(val, name) =>
                        name === 'Revenue' ? formatINR(val) : formatNumber(val)
                      }
                    />
                  }
                />
                <Bar dataKey="revenue" name="Revenue" fill="url(#revBarGrad)" radius={[8, 8, 0, 0]} maxBarSize={64} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Conversion rate vs bounce rate across months"
          subtitle="Monthly quality benchmark showing steady order conversion"
          delay={0.24}
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthly_performance} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                <defs>
                  <linearGradient id="convGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#34D399" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#34D399" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="bounceGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F472B6" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#F472B6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#94A3B8', fontSize: 12 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.18)' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => `${v}%`} />} />
                <Legend wrapperStyle={{ fontSize: 12, color: '#CBD5E1' }} />
                <Area
                  type="monotone"
                  dataKey="bounce_rate"
                  name="Bounce Rate"
                  stroke="#F472B6"
                  strokeWidth={2.2}
                  fill="url(#bounceGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="conversion_rate"
                  name="Conversion Rate"
                  stroke="#34D399"
                  strokeWidth={2.5}
                  fill="url(#convGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>
    </div>
  )
}
