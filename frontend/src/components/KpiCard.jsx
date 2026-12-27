import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'

export function AnimatedNumber({ value, formatter, duration = 850 }) {
  const [display, setDisplay] = useState(0)

  useEffect(() => {
    const target = Number(value) || 0
    const startTime = performance.now()
    let rafId

    const tick = (now) => {
      const elapsed = now - startTime
      const progress = Math.min(elapsed / duration, 1)
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplay(target * eased)
      if (progress < 1) {
        rafId = requestAnimationFrame(tick)
      } else {
        setDisplay(target)
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [value, duration])

  return <span>{formatter ? formatter(display) : Math.round(display).toLocaleString('en-IN')}</span>
}

const ACCENT_MAP = {
  cyan: {
    iconBg: 'bg-cyan-500/15 border-cyan-400/25 text-cyan-300',
    glow: 'from-cyan-500/20 via-transparent to-transparent',
    bar: 'bg-cyan-400',
  },
  purple: {
    iconBg: 'bg-violet-500/15 border-violet-400/25 text-violet-300',
    glow: 'from-violet-500/20 via-transparent to-transparent',
    bar: 'bg-violet-400',
  },
  blue: {
    iconBg: 'bg-sky-500/15 border-sky-400/25 text-sky-300',
    glow: 'from-sky-500/20 via-transparent to-transparent',
    bar: 'bg-sky-400',
  },
  emerald: {
    iconBg: 'bg-emerald-500/15 border-emerald-400/25 text-emerald-300',
    glow: 'from-emerald-500/20 via-transparent to-transparent',
    bar: 'bg-emerald-400',
  },
  rose: {
    iconBg: 'bg-rose-500/15 border-rose-400/25 text-rose-300',
    glow: 'from-rose-500/20 via-transparent to-transparent',
    bar: 'bg-rose-400',
  },
  amber: {
    iconBg: 'bg-amber-500/15 border-amber-400/25 text-amber-300',
    glow: 'from-amber-500/20 via-transparent to-transparent',
    bar: 'bg-amber-400',
  },
}

export default function KpiCard({
  label,
  value,
  formatter,
  subtitle,
  icon: Icon,
  accent = 'cyan',
  badge,
  index = 0,
  onClick,
}) {
  const styles = ACCENT_MAP[accent] || ACCENT_MAP.cyan

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, delay: index * 0.045, ease: 'easeOut' }}
      onClick={onClick}
      className={`glass-card-hover relative overflow-hidden rounded-2xl p-5 ${onClick ? 'cursor-pointer' : ''}`}
    >
      {/* Top accent glow */}
      <div className={`pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-gradient-to-br ${styles.glow} blur-2xl`} />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
            {label}
          </p>
          <div className="mt-2 font-display text-2xl font-bold tracking-tight text-white sm:text-[1.65rem]">
            <AnimatedNumber value={value} formatter={formatter} />
          </div>
        </div>
        {Icon && (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${styles.iconBg}`}>
            <Icon className="h-5 w-5" strokeWidth={1.9} />
          </div>
        )}
      </div>

      <div className="relative mt-3 flex items-center justify-between gap-2">
        {subtitle && <p className="truncate text-xs text-slate-400">{subtitle}</p>}
        {badge && (
          <span className="shrink-0 rounded-full border border-slate-700/70 bg-navy-900/70 px-2 py-0.5 text-[10px] font-medium text-cyan-300">
            {badge}
          </span>
        )}
      </div>
      <div className={`absolute bottom-0 left-0 h-[2px] w-12 opacity-60 ${styles.bar}`} />
    </motion.div>
  )
}
