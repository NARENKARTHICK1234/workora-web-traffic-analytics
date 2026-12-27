import { motion } from 'framer-motion'

export default function ChartCard({
  title,
  subtitle,
  action,
  footer,
  className = '',
  delay = 0.08,
  children,
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.42, delay, ease: 'easeOut' }}
      className={`glass-card flex flex-col rounded-2xl p-5 sm:p-6 ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold tracking-tight text-white sm:text-[1.06rem]">
            {title}
          </h2>
          {subtitle && <p className="mt-1 text-xs leading-relaxed text-slate-400">{subtitle}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="flex-1 min-h-0">{children}</div>
      {footer && (
        <div className="mt-4 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
          {footer}
        </div>
      )}
    </motion.section>
  )
}
