import { useState } from 'react'
import { AlertTriangle, CheckCircle2, Clock, ShieldCheck } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
  DEVICE_COLORS,
  FUNNEL_GRADIENT_COLORS,
  formatNumber,
  formatPercent,
} from '../utils/formatters'

const SOURCE_OPTIONS = ['All', 'Organic', 'Direct', 'Ads', 'Social']

export default function ConversionFunnel() {
  const { startDate, endDate, refreshKey, resetDates } = useFilters()
  const [sourceFilter, setSourceFilter] = useState('All')
  const [activeDevice, setActiveDevice] = useState('All')

  const { data: funnelData, loading: loadingFunnel, error: errFunnel, refetch: refetchFunnel } = useAnalytics(
    (signal) =>
      api.getFunnel({ start_date: startDate, end_date: endDate, source: sourceFilter }, signal),
    [startDate, endDate, sourceFilter, refreshKey]
  )

  const { data: deviceData, loading: loadingDev, error: errDev, refetch: refetchDev } = useAnalytics(
    (signal) =>
      api.getFunnelByDevice({ start_date: startDate, end_date: endDate, source: sourceFilter }, signal),
    [startDate, endDate, sourceFilter, refreshKey]
  )

  if ((loadingFunnel || loadingDev) && (!funnelData || !deviceData)) return <LoadingState />
  if (errFunnel || errDev) {
    return (
      <ErrorState
        message={errFunnel || errDev}
        onRetry={() => {
          refetchFunnel()
          refetchDev()
        }}
      />
    )
  }
  if (!funnelData?.steps?.length || funnelData.steps[0].sessions === 0) {
    return <EmptyState onReset={() => { setSourceFilter('All'); resetDates() }} />
  }

  const activeSteps = deviceData.by_device[activeDevice] || funnelData.steps
  const worst = deviceData.worst_dropoff
  const validation = funnelData.validation
  const stepConversionData = deviceData.comparison.filter((r) => r.step_number >= 2)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Conversion Funnel · 6-Stage Analysis"
        title="Where visitors drop on the path to an order"
        description="Validated directly against zephyrlink_funnel_steps.csv. Each step counts sessions that reached it or went further, so counts never increase."
        right={
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-700/60 bg-navy-900/80 p-1">
            {SOURCE_OPTIONS.map((s) => (
              <button
                key={s}
                onClick={() => setSourceFilter(s)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                  sourceFilter === s
                    ? 'bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/35'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        }
      />

      {/* Biggest Loss Callout + Validation Badge */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {worst && (
          <div className="glass-card flex items-start gap-4 rounded-2xl border-rose-500/30 bg-rose-500/[0.06] p-5 lg:col-span-2">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/15 text-rose-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-rose-300">
                  Biggest Conversion Loss Identified
                </span>
                <Badge tone="rose">{worst.device}</Badge>
              </div>
              <p className="mt-1.5 font-display text-lg font-bold text-white">
                {worst.prev_step_name} → {worst.step_name} loses {worst.drop_off_pct.toFixed(1)}% on {worst.device}
              </p>
              <p className="mt-1 text-xs text-slate-300">
                {formatNumber(worst.dropped_sessions)} {worst.device} sessions dropped between {worst.prev_step_name} and{' '}
                {worst.step_name} ({worst.step_conversion.toFixed(1)}% converted forward).
              </p>
            </div>
          </div>
        )}

        <div className="glass-card flex flex-col justify-between rounded-2xl border-emerald-500/25 p-5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              <ShieldCheck className="h-4 w-4" /> Step Log Validation
            </span>
            <Badge tone={validation.exact_match ? 'emerald' : 'rose'}>
              {validation.exact_match ? 'Exact Match' : 'Mismatch'}
            </Badge>
          </div>
          <p className="mt-2 text-xs text-slate-300">
            Cross-checked against <span className="font-mono text-cyan-300">zephyrlink_funnel_steps.csv</span> (
            {formatNumber(validation.step_records_checked)} step logs).
          </p>
          <div className="mt-3 flex items-center gap-2 text-[11px] text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {validation.monotonic_non_increasing ? 'Monotonic non-increasing verified' : 'Check funnel sequence'}
          </div>
        </div>
      </div>

      {/* Interactive Funnel Visualizer */}
      <ChartCard
        title={`Interactive 6-stage order funnel (${activeDevice})`}
        subtitle="Toggle devices below to inspect exact sessions reaching each stage, share of initial visits, and step drop-off"
        action={
          <div className="flex items-center gap-1 rounded-xl border border-slate-700/60 bg-navy-900/80 p-1">
            {['All', 'Mobile', 'Desktop', 'Tablet'].map((dev) => (
              <button
                key={dev}
                onClick={() => setActiveDevice(dev)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                  activeDevice === dev
                    ? 'bg-gradient-to-r from-cyan-500/30 to-violet-500/30 text-white ring-1 ring-cyan-400/35'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {dev}
              </button>
            ))}
          </div>
        }
        delay={0.08}
      >
        <div className="space-y-3 py-1">
          {activeSteps.map((step, idx) => {
            const widthPct = Math.max(8, step.pct_of_start)
            const isWorstStep =
              worst && step.step_number === worst.step_number && (activeDevice === worst.device || activeDevice === 'All')
            return (
              <div key={step.step_number} className="group grid grid-cols-1 items-center gap-3 md:grid-cols-12">
                <div className="md:col-span-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-navy-800 font-mono text-[11px] font-bold text-cyan-300 ring-1 ring-slate-700/80">
                      {step.step_number}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{step.step_name}</p>
                      <p className="truncate font-mono text-[10px] text-slate-500">{step.page_path}</p>
                    </div>
                  </div>
                </div>

                {/* Animated funnel bar */}
                <div className="md:col-span-6">
                  <div className="relative h-10 w-full overflow-hidden rounded-xl bg-navy-900/80 ring-1 ring-slate-800/80">
                    <div
                      className="flex h-full items-center justify-between rounded-xl px-3 transition-all duration-700 ease-out"
                      style={{
                        width: `${widthPct}%`,
                        background: `linear-gradient(90deg, ${FUNNEL_GRADIENT_COLORS[idx]} 0%, ${
                          FUNNEL_GRADIENT_COLORS[Math.min(idx + 1, 5)]
                        } 100%)`,
                        boxShadow: isWorstStep ? '0 0 22px rgba(244, 63, 94, 0.45)' : undefined,
                      }}
                    >
                      <span className="whitespace-nowrap font-mono text-xs font-bold text-navy-950">
                        {formatNumber(step.sessions)}
                      </span>
                      {widthPct > 22 && (
                        <span className="whitespace-nowrap font-mono text-[11px] font-semibold text-navy-950/80">
                          {step.pct_of_start.toFixed(1)}%
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Conversion & Drop metrics */}
                <div className="flex items-center justify-between gap-3 md:col-span-3 md:justify-end">
                  {step.step_number === 1 ? (
                    <Badge tone="cyan">Start (100%)</Badge>
                  ) : (
                    <>
                      <div className="text-right">
                        <p className="font-mono text-xs font-semibold text-emerald-300">
                          {step.step_conversion.toFixed(1)}% conv.
                        </p>
                        <p className={`font-mono text-[11px] ${isWorstStep ? 'font-bold text-rose-400' : 'text-rose-300/80'}`}>
                          -{step.drop_off_pct.toFixed(1)}% drop
                        </p>
                      </div>
                      <div className="hidden items-center gap-1 rounded-lg bg-navy-900/80 px-2 py-1 font-mono text-[10px] text-slate-400 xl:flex">
                        <Clock className="h-3 w-3 text-cyan-400" />
                        {step.median_time_from_prev_sec.toFixed(0)}s med
                      </div>
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </ChartCard>

      {/* Grouped Device Comparison Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCard
          title="Step conversion rate by device (%)"
          subtitle="Spot where Mobile falls sharply behind Desktop and Tablet"
          delay={0.14}
        >
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stepConversionData} margin={{ top: 10, right: 16, left: 0, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="step_name"
                  tick={{ fill: '#CBD5E1', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.18)' }}
                  tickLine={false}
                  angle={-12}
                  textAnchor="end"
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => `${Number(v).toFixed(1)}%`} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="mobile_step_conv" name="Mobile" fill={DEVICE_COLORS.Mobile} radius={[5, 5, 0, 0]} />
                <Bar dataKey="desktop_step_conv" name="Desktop" fill={DEVICE_COLORS.Desktop} radius={[5, 5, 0, 0]} />
                <Bar dataKey="tablet_step_conv" name="Tablet" fill={DEVICE_COLORS.Tablet} radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Drop-off percentage by funnel stage"
          subtitle={`Highest single-step loss across all visits: ${funnelData.biggest_drop?.step_name} (${funnelData.biggest_drop?.drop_off_pct.toFixed(1)}% lost)`}
          delay={0.18}
        >
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stepConversionData} margin={{ top: 10, right: 16, left: 0, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="step_name"
                  tick={{ fill: '#CBD5E1', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.18)' }}
                  tickLine={false}
                  angle={-12}
                  textAnchor="end"
                />
                <YAxis
                  domain={[0, 75]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => `${Number(v).toFixed(1)}% lost`} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="mobile_drop_off" name="Mobile Drop %" fill="#F43F5E" radius={[5, 5, 0, 0]} />
                <Bar dataKey="desktop_drop_off" name="Desktop Drop %" fill="#A78BFA" radius={[5, 5, 0, 0]} />
                <Bar dataKey="tablet_drop_off" name="Tablet Drop %" fill="#38BDF8" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Side-by-side Funnel Table */}
      <ChartCard
        title="Device-wise funnel comparison matrix"
        subtitle="Sessions reaching each step and step-to-step conversion rates (Mobile + Desktop + Tablet = All)"
        delay={0.22}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 pr-4">Funnel Stage</th>
                <th className="px-3 py-3 text-right">All Sessions</th>
                <th className="px-3 py-3 text-right">All Step %</th>
                <th className="px-3 py-3 text-right">Mobile</th>
                <th className="px-3 py-3 text-right">Desktop</th>
                <th className="px-3 py-3 text-right">Tablet</th>
                <th className="pl-3 py-3 text-right">Desktop–Mobile Gap</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {deviceData.comparison.map((row) => (
                <tr key={row.step_number} className="hover:bg-navy-800/45">
                  <td className="py-3 pr-4 font-medium text-white">
                    <span className="mr-2 font-mono text-xs text-cyan-400">{row.step_number}.</span>
                    {row.step_name}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-slate-200">{formatNumber(row.all_sessions)}</td>
                  <td className="px-3 py-3 text-right font-mono text-slate-300">
                    {row.step_number === 1 ? '—' : formatPercent(row.all_step_conv, 1)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    <span className="text-cyan-300">{formatNumber(row.mobile_sessions)}</span>
                    {row.step_number > 1 && (
                      <span className="ml-1.5 text-[11px] text-slate-400">({row.mobile_step_conv.toFixed(1)}%)</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    <span className="text-violet-300">{formatNumber(row.desktop_sessions)}</span>
                    {row.step_number > 1 && (
                      <span className="ml-1.5 text-[11px] text-slate-400">({row.desktop_step_conv.toFixed(1)}%)</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    <span className="text-emerald-300">{formatNumber(row.tablet_sessions)}</span>
                    {row.step_number > 1 && (
                      <span className="ml-1.5 text-[11px] text-slate-400">({row.tablet_step_conv.toFixed(1)}%)</span>
                    )}
                  </td>
                  <td className="pl-3 py-3 text-right font-mono">
                    {row.step_number === 1 ? (
                      <span className="text-slate-500">—</span>
                    ) : (
                      <span className={row.mobile_vs_desktop_gap > 10 ? 'font-bold text-rose-400' : 'text-slate-300'}>
                        {row.mobile_vs_desktop_gap > 0 ? `+${row.mobile_vs_desktop_gap.toFixed(1)} pp` : `${row.mobile_vs_desktop_gap.toFixed(1)} pp`}
                      </span>
                    )}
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
