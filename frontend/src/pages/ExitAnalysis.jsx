import { useState } from 'react'
import { AlertOctagon, Ban, MonitorSmartphone, ShieldCheck } from 'lucide-react'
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
import { DEVICE_COLORS, formatDuration, formatNumber, formatPercent } from '../utils/formatters'

const DEVICES = ['All', 'Mobile', 'Desktop', 'Tablet']
const SOURCES = ['All', 'Organic', 'Direct', 'Ads', 'Social']

export default function ExitAnalysis() {
  const { startDate, endDate, refreshKey, resetDates } = useFilters()
  const [device, setDevice] = useState('All')
  const [source, setSource] = useState('All')

  const { data, loading, error, refetch } = useAnalytics(
    (signal) =>
      api.getExitPages(
        { start_date: startDate, end_date: endDate, device, source },
        signal
      ),
    [startDate, endDate, device, source, refreshKey]
  )

  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState message={error} onRetry={refetch} />
  if (!data || data.total_non_converted === 0) {
    return (
      <EmptyState
        onReset={() => {
          setDevice('All')
          setSource('All')
          resetDates()
        }}
      />
    )
  }

  const { pages, device_summary, total_non_converted, converted_excluded, note } = data
  const topPage = pages[0]
  const stackedDeviceData = pages.map((p) => ({
    exit_page: p.exit_page,
    Mobile: p.by_device.Mobile,
    Desktop: p.by_device.Desktop,
    Tablet: p.by_device.Tablet,
  }))

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Exit Page Analysis · Non-Converted Sessions Only"
        title={
          topPage
            ? `${topPage.exit_page} collects the most unsuccessful exits (${topPage.pct_of_non_converted.toFixed(1)}%)`
            : 'Top exit pages for non-converted visits'
        }
        description="Identifies where visitors leave without placing an order. Successful order confirmation (/order/confirmed) exits are strictly excluded."
        right={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={device}
              onChange={(e) => setDevice(e.target.value)}
              className="input-dark py-1.5 text-xs"
              aria-label="Filter by device"
            >
              {DEVICES.map((d) => (
                <option key={d} value={d}>
                  {d === 'All' ? 'All Devices' : d}
                </option>
              ))}
            </select>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="input-dark py-1.5 text-xs"
              aria-label="Filter by traffic source"
            >
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s === 'All' ? 'All Sources' : s}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="glass-card rounded-2xl border-rose-500/25 p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-400">
            <AlertOctagon className="h-4 w-4" /> Non-Converted Exits
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-white">
            {formatNumber(total_non_converted)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Sessions ending without an order
          </p>
        </div>

        <div className="glass-card rounded-2xl border-emerald-500/25 p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
            <ShieldCheck className="h-4 w-4" /> Good Exits Excluded
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-white">
            {formatNumber(converted_excluded)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            /order/confirmed exits excluded
          </p>
        </div>

        <div className="glass-card rounded-2xl border-cyan-500/25 p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
            <MonitorSmartphone className="h-4 w-4" /> Highest Exit Device
          </div>
          {device_summary[0] ? (
            <>
              <p className="mt-2 font-display text-3xl font-bold text-white">
                {device_summary.sort((a, b) => b.non_converted_sessions - a.non_converted_sessions)[0].device}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {formatNumber(device_summary[0].non_converted_sessions)} non-converted ({device_summary[0].share_of_non_converted}%)
              </p>
            </>
          ) : (
            <p className="mt-2 text-slate-400">—</p>
          )}
        </div>
      </div>

      {/* Exclusion Guarantee Note */}
      <div className="glass-card flex items-center gap-3 rounded-xl border-cyan-500/20 px-4 py-3 text-xs text-slate-300">
        <Ban className="h-4 w-4 shrink-0 text-cyan-400" />
        <span>{note}</span>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCard
          title="Top exit pages for non-converted sessions"
          subtitle="Sorted by exit volume — read alongside funnel drop-off rates to separate busy pages from real friction"
          delay={0.08}
        >
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={pages}
                layout="vertical"
                margin={{ top: 8, right: 64, left: 26, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.18)' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="exit_page"
                  width={148}
                  tick={{ fill: '#E2E8F0', fontSize: 11.5, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={
                    <ChartTooltip
                      valueFormatter={(v, _n, p) =>
                        `${formatNumber(v)} exits (${p.pct_of_non_converted}% of non-converted)`
                      }
                    />
                  }
                />
                <Bar dataKey="sessions" name="Unsuccessful Exits" radius={[0, 8, 8, 0]} barSize={26}>
                  {pages.map((entry, idx) => (
                    <Cell
                      key={entry.exit_page}
                      fill={
                        idx === 0
                          ? '#F43F5E'
                          : idx === 1
                          ? '#F472B6'
                          : entry.exit_page === '/checkout'
                          ? '#F59E0B'
                          : '#22D3EE'
                      }
                      fillOpacity={0.88}
                    />
                  ))}
                  <LabelList
                    dataKey="sessions"
                    position="right"
                    formatter={(v) => formatNumber(v)}
                    style={{ fill: '#E2E8F0', fontSize: 11.5, fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Device-wise exit breakdown by page"
          subtitle="Stacked count of Mobile, Desktop, and Tablet exits across each non-converted page"
          delay={0.14}
        >
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stackedDeviceData}
                layout="vertical"
                margin={{ top: 8, right: 24, left: 26, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.18)' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="exit_page"
                  width={148}
                  tick={{ fill: '#E2E8F0', fontSize: 11.5, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => formatNumber(v)} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Mobile" stackId="a" fill={DEVICE_COLORS.Mobile} barSize={24} />
                <Bar dataKey="Desktop" stackId="a" fill={DEVICE_COLORS.Desktop} barSize={24} />
                <Bar dataKey="Tablet" stackId="a" fill={DEVICE_COLORS.Tablet} radius={[0, 6, 6, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Exit Page Performance Table */}
      <ChartCard
        title="Exit page performance table"
        subtitle="Includes key pages under focus: /plans, /check-availability, /plans/select, /checkout, /offers, and /blog/fibre-vs-cable"
        delay={0.2}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 pr-4">Exit Page</th>
                <th className="px-3 py-3 text-right">Sessions</th>
                <th className="px-3 py-3 text-right">% Non-Conv.</th>
                <th className="px-3 py-3 text-right">Funnel Step</th>
                <th className="px-3 py-3 text-right">Avg Duration</th>
                <th className="px-3 py-3">Top Device</th>
                <th className="px-3 py-3">Top Source</th>
                <th className="pl-3 py-3 text-right">Device Split (M / D / T)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {pages.map((row) => (
                <tr key={row.exit_page} className="hover:bg-navy-800/45">
                  <td className="py-3 pr-4">
                    <div className="font-mono text-xs font-semibold text-cyan-300">{row.exit_page}</div>
                    <div className="text-[11px] text-slate-500">{row.label}</div>
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-semibold text-white">
                    {formatNumber(row.sessions)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-rose-300">
                    {formatPercent(row.pct_of_non_converted, 2)}
                  </td>
                  <td className="px-3 py-3 text-right">
                    {row.funnel_step ? (
                      <Badge tone={row.is_attention_page ? 'purple' : 'slate'}>
                        Step {row.funnel_step}
                      </Badge>
                    ) : '—'}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-slate-300">
                    {formatDuration(row.avg_duration_sec)}
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-200">{row.top_device}</td>
                  <td className="px-3 py-3 text-xs text-slate-200">{row.top_source}</td>
                  <td className="pl-3 py-3 text-right font-mono text-xs text-slate-300">
                    <span className="text-cyan-300">{row.mobile_share_pct}%</span> /{' '}
                    <span className="text-violet-300">{row.desktop_share_pct}%</span> /{' '}
                    <span className="text-emerald-300">{row.tablet_share_pct}%</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  )
}
