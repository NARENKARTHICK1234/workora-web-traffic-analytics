import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react'

export function PageHeader({ eyebrow, title, description, right }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && (
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-400">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-3xl text-sm text-slate-400">{description}</p>
        )}
      </div>
      {right && <div className="flex shrink-0 flex-wrap items-center gap-2">{right}</div>}
    </div>
  )
}

export function LoadingState({ message = 'Processing real-time analytics from datasets...' }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="glass-card h-28 animate-pulse rounded-2xl p-5">
            <div className="h-3 w-24 rounded bg-slate-800" />
            <div className="mt-4 h-7 w-32 rounded bg-slate-800/80" />
            <div className="mt-3 h-2.5 w-20 rounded bg-slate-800/60" />
          </div>
        ))}
      </div>
      <div className="glass-card flex h-72 flex-col items-center justify-center rounded-2xl">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-cyan-500/20 border-t-cyan-400" />
        <p className="mt-3 text-xs font-medium text-slate-400">{message}</p>
      </div>
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="glass-card flex flex-col items-center justify-center rounded-2xl border-rose-500/30 p-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-400">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h3 className="mt-4 font-display text-lg font-semibold text-white">Unable to Load Analytics</h3>
      <p className="mt-1.5 max-w-md text-sm text-slate-400">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="btn-primary mt-5">
          <RefreshCw className="h-4 w-4" />
          Retry Request
        </button>
      )}
    </div>
  )
}

export function EmptyState({ title = 'No matching data', message = 'Try adjusting your date range or filter selections.', onReset }) {
  return (
    <div className="glass-card flex flex-col items-center justify-center rounded-2xl p-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-700/70 bg-navy-800 text-slate-400">
        <Inbox className="h-6 w-6" />
      </div>
      <h3 className="mt-4 font-display text-base font-semibold text-white">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-slate-400">{message}</p>
      {onReset && (
        <button onClick={onReset} className="btn-ghost mt-4">
          Reset Filters
        </button>
      )}
    </div>
  )
}

export function Badge({ children, tone = 'cyan', className = '' }) {
  const tones = {
    cyan: 'border-cyan-400/30 bg-cyan-500/10 text-cyan-300',
    purple: 'border-violet-400/30 bg-violet-500/10 text-violet-300',
    emerald: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300',
    amber: 'border-amber-400/30 bg-amber-500/10 text-amber-300',
    rose: 'border-rose-400/30 bg-rose-500/10 text-rose-300',
    slate: 'border-slate-700 bg-navy-800/80 text-slate-300',
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${tones[tone] || tones.cyan} ${className}`}
    >
      {children}
    </span>
  )
}
