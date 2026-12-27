import { motion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  ShieldAlert,
  Sparkles,
  Target,
} from 'lucide-react'
import ChartCard from '../components/ChartCard'
import { Badge, EmptyState, ErrorState, LoadingState, PageHeader } from '../components/StateViews'
import { useFilters } from '../context/FilterContext'
import { useAnalytics } from '../hooks/useAnalytics'
import { api } from '../services/api'

const SEVERITY_STYLE = {
  Critical: {
    border: 'border-rose-500/35',
    badge: 'rose',
    accent: 'from-rose-500/18 to-transparent',
    icon: AlertTriangle,
    iconColor: 'text-rose-400',
  },
  High: {
    border: 'border-amber-500/35',
    badge: 'amber',
    accent: 'from-amber-500/16 to-transparent',
    icon: ShieldAlert,
    iconColor: 'text-amber-400',
  },
  Medium: {
    border: 'border-cyan-500/30',
    badge: 'cyan',
    accent: 'from-cyan-500/15 to-transparent',
    icon: Lightbulb,
    iconColor: 'text-cyan-400',
  },
}

export default function Insights() {
  const { startDate, endDate, refreshKey, resetDates } = useFilters()

  const { data, loading, error, refetch } = useAnalytics(
    (signal) => api.getInsights({ start_date: startDate, end_date: endDate }, signal),
    [startDate, endDate, refreshKey]
  )

  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState message={error} onRetry={refetch} />
  if (!data || !data.findings?.length) return <EmptyState onReset={resetDates} />

  const { findings, recommendations, limitations } = data

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Business Insights & Recommendations"
        title="Data-driven findings & prioritized actions"
        description="Every finding and recommendation below is generated dynamically from live Flask/Pandas calculations on the active date window — zero hardcoded claims."
        right={
          <Badge tone="purple">
            <Sparkles className="h-3 w-3" />
            Dynamically Computed
          </Badge>
        }
      />

      {/* Section 1: Three Major Analytical Findings */}
      <div>
        <div className="mb-4 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-cyan-400" />
          <h2 className="font-display text-lg font-bold text-white">
            Three Major Analytical Findings
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          {findings.map((finding, idx) => {
            const style = SEVERITY_STYLE[finding.severity] || SEVERITY_STYLE.Medium
            const Icon = style.icon
            return (
              <motion.article
                key={finding.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.38, delay: idx * 0.08 }}
                className={`glass-card-hover relative flex flex-col overflow-hidden rounded-2xl p-6 ${style.border}`}
              >
                <div className={`pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-gradient-to-br ${style.accent} blur-2xl`} />
                <div className="relative flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-400">
                    FINDING 0{idx + 1}
                  </span>
                  <div className="flex items-center gap-2">
                    <Badge tone="slate">{finding.category}</Badge>
                    <Badge tone={style.badge}>{finding.severity}</Badge>
                  </div>
                </div>

                <div className="relative mt-4 flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy-900/90 ring-1 ring-slate-700/70">
                    <Icon className={`h-4.5 w-4.5 ${style.iconColor}`} />
                  </div>
                  <h3 className="font-display text-base font-bold leading-snug text-white">
                    {finding.title}
                  </h3>
                </div>

                <p className="relative mt-3 flex-1 text-xs leading-relaxed text-slate-300">
                  {finding.summary}
                </p>

                <div className="relative mt-5 grid grid-cols-2 gap-2.5 border-t border-slate-800/80 pt-4">
                  {finding.supporting_metrics.map((m) => (
                    <div
                      key={m.label}
                      className="rounded-xl border border-slate-800/80 bg-navy-900/65 px-3 py-2"
                    >
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">
                        {m.label}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-white">
                        {m.value}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.article>
            )
          })}
        </div>
      </div>

      {/* Section 2: Three Actionable Recommendations */}
      <div>
        <div className="mb-4 flex items-center gap-2">
          <Target className="h-4 w-4 text-emerald-400" />
          <h2 className="font-display text-lg font-bold text-white">
            Three Prioritized Recommendations
          </h2>
        </div>

        <div className="space-y-4">
          {recommendations.map((rec, idx) => (
            <motion.article
              key={rec.id}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.38, delay: 0.12 + idx * 0.08 }}
              className="glass-card-hover rounded-2xl border-cyan-500/20 p-6"
            >
              <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex-1 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-violet-600 font-mono text-xs font-bold text-white">
                      {idx + 1}
                    </span>
                    <Badge tone="slate">{rec.category}</Badge>
                    <Badge tone={rec.priority === 'High' ? 'rose' : 'amber'}>
                      {rec.priority} Priority
                    </Badge>
                  </div>
                  <h3 className="font-display text-lg font-bold text-white">
                    {rec.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-300">{rec.action}</p>

                  <div className="inline-flex items-start gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] px-3.5 py-2.5 text-xs text-emerald-200">
                    <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>
                      <strong className="font-semibold text-emerald-300">Expected Impact:</strong>{' '}
                      {rec.expected_impact}
                    </span>
                  </div>
                </div>

                {/* Supporting Metric Chips */}
                <div className="flex shrink-0 flex-row flex-wrap gap-2.5 lg:w-64 lg:flex-col">
                  {rec.supporting_metrics.map((m) => (
                    <div
                      key={m.label}
                      className="min-w-[140px] flex-1 rounded-xl border border-slate-800 bg-navy-900/80 px-4 py-3"
                    >
                      <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                        {m.label}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-cyan-300">
                        {m.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </div>

      {/* Section 3: Analytical Methodology & Limitations */}
      <ChartCard
        title="Analytical definitions & caveats to keep in mind"
        subtitle="Transparent documentation aligned with the Workora Task 3 web metrics guide"
        delay={0.28}
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {limitations.map((item, i) => (
            <div
              key={i}
              className="flex items-start gap-2.5 rounded-xl border border-slate-800/80 bg-navy-900/60 p-3.5 text-xs leading-relaxed text-slate-300"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </ChartCard>
    </div>
  )
}
