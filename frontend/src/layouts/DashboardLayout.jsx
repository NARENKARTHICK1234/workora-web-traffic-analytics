import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  Calendar,
  CheckCircle2,
  Database,
  Filter,
  GitBranch,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Menu,
  Radio,
  RefreshCw,
  RotateCcw,
  Users,
  X,
} from 'lucide-react'
import FibreBackground from '../components/FibreBackground'
import { useFilters } from '../context/FilterContext'
import { formatNumber } from '../utils/formatters'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Executive Overview', icon: LayoutDashboard, badge: '01' },
  { to: '/traffic-sources', label: 'Traffic Sources', icon: Radio, badge: '02' },
  { to: '/user-behaviour', label: 'User Behaviour', icon: Users, badge: '03' },
  { to: '/conversion-funnel', label: 'Conversion Funnel', icon: Filter, badge: '04' },
  { to: '/exit-analysis', label: 'Exit Page Analysis', icon: LogOut, badge: '05' },
  { to: '/insights', label: 'Insights & Actions', icon: Lightbulb, badge: '06' },
  { to: '/data-explorer', label: 'Data Explorer', icon: Database, badge: '07' },
]

const PRESETS = [
  { id: 'all', label: 'All (Sep–Nov)' },
  { id: 'sep', label: 'Sep' },
  { id: 'oct', label: 'Oct' },
  { id: 'nov', label: 'Nov' },
  { id: 'offer', label: 'Offer Peak' },
]

export default function DashboardLayout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const {
    startDate,
    endDate,
    setStartDate,
    setEndDate,
    dateBounds,
    resetDates,
    applyPreset,
    isFiltered,
    metadata,
    refreshing,
    refreshAnalytics,
  } = useFilters()

  const activePreset = (() => {
    if (startDate === dateBounds.min && endDate === dateBounds.max) return 'all'
    if (startDate === '2026-09-01' && endDate === '2026-09-30') return 'sep'
    if (startDate === '2026-10-01' && endDate === '2026-10-31') return 'oct'
    if (startDate === '2026-11-01' && endDate === '2026-11-30') return 'nov'
    if (startDate === '2026-10-20' && endDate === '2026-11-15') return 'offer'
    return null
  })()

  const SidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand mark */}
      <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-5">
        <NavLink to="/dashboard" className="flex items-center gap-3" onClick={() => setMobileOpen(false)}>
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-violet-600 shadow-lg shadow-cyan-500/25">
            <Activity className="h-5 w-5 text-white" strokeWidth={2.4} />
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-navy-950 bg-emerald-400" />
          </div>
          <div>
            <div className="font-display text-sm font-bold tracking-tight text-white">
              Zephyrlink <span className="text-cyan-400">Fibre</span>
            </div>
            <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">
              Web Analytics
            </div>
          </div>
        </NavLink>
        <button
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-navy-800 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
          Analytics Suite
        </p>
        {NAV_ITEMS.map(({ to, label, icon: Icon, badge }) => {
          const isActive = location.pathname === to
          return (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className={`group relative flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? 'text-white'
                  : 'text-slate-400 hover:bg-navy-800/60 hover:text-slate-100'
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="activeNavIndicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-xl border border-cyan-400/30 bg-gradient-to-r from-cyan-500/20 via-sky-500/10 to-violet-500/15 shadow-lg shadow-cyan-500/10"
                />
              )}
              <span className="relative z-10 flex items-center gap-3">
                <Icon
                  className={`h-[18px] w-[18px] transition-colors ${
                    isActive ? 'text-cyan-300' : 'text-slate-500 group-hover:text-cyan-400'
                  }`}
                />
                <span>{label}</span>
              </span>
              <span
                className={`relative z-10 font-mono text-[10px] ${
                  isActive ? 'text-cyan-300' : 'text-slate-600 group-hover:text-slate-400'
                }`}
              >
                {badge}
              </span>
            </NavLink>
          )
        })}
      </nav>

      {/* Dataset Health Card */}
      <div className="border-t border-slate-800/80 p-4">
        <div className="rounded-xl border border-slate-800/90 bg-navy-900/75 p-3.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Data Integrity
            </span>
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-300">
              {metadata?.validation
                ? `${metadata.validation.checks_passed}/${metadata.validation.total_checks}`
                : 'Live'}
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
            <div>
              <p className="text-slate-500">Sessions</p>
              <p className="font-mono font-semibold text-slate-200">
                {metadata ? formatNumber(metadata.sessions_count) : '10,524'}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Funnel Logs</p>
              <p className="font-mono font-semibold text-slate-200">
                {metadata ? formatNumber(metadata.steps_count) : '25,979'}
              </p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 border-t border-slate-800/80 pt-2 text-[10px] text-slate-500">
            <GitBranch className="h-3 w-3 text-cyan-500" />
            <span>Workora Task 3 of 7</span>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <div className="relative min-h-screen bg-navy-950 text-slate-100">
      <FibreBackground />

      {/* Desktop Fixed Sidebar */}
      <aside className="glass-sidebar fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="glass-sidebar fixed inset-y-0 left-0 z-50 w-64 lg:hidden"
            >
              {SidebarContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="relative z-10 flex min-h-screen flex-col lg:pl-64">
        {/* Sticky Top Control Bar */}
        <header className="sticky top-0 z-20 border-b border-slate-800/70 bg-navy-950/75 backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                className="rounded-xl border border-slate-700/70 bg-navy-900/80 p-2 text-slate-300 hover:border-cyan-400/40 hover:text-white lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="hidden items-center gap-1 rounded-xl border border-slate-800 bg-navy-900/70 p-1 sm:flex">
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => applyPreset(p.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                      activePreset === p.id
                        ? 'bg-gradient-to-r from-cyan-500/25 to-violet-500/25 text-cyan-200 ring-1 ring-cyan-400/30'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Global Date Pickers + Refresh */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/60 bg-navy-900/80 px-2.5 py-1.5">
                <Calendar className="h-3.5 w-3.5 text-cyan-400" />
                <input
                  type="date"
                  value={startDate}
                  min={dateBounds.min}
                  max={endDate || dateBounds.max}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-transparent text-xs text-slate-200 focus:outline-none"
                  aria-label="Start date"
                />
                <span className="text-slate-500">→</span>
                <input
                  type="date"
                  value={endDate}
                  min={startDate || dateBounds.min}
                  max={dateBounds.max}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-transparent text-xs text-slate-200 focus:outline-none"
                  aria-label="End date"
                />
              </div>

              {isFiltered && (
                <button
                  onClick={resetDates}
                  className="btn-ghost px-2.5 py-1.5 text-xs"
                  title="Reset date range"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
              )}

              <button
                onClick={refreshAnalytics}
                disabled={refreshing}
                className="btn-ghost px-3 py-1.5 text-xs"
                title="Reload datasets and refresh analytics"
              >
                <RefreshCw className={`h-3.5 w-3.5 text-cyan-400 ${refreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{refreshing ? 'Refreshing...' : 'Refresh'}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Footer */}
        <footer className="border-t border-slate-800/60 px-6 py-4 text-center text-[11px] text-slate-500">
          Zephyrlink Fibre — Web Traffic Analytics Platform · Workora Data Analytics Internship (Task 3 of 7) ·
          Real-time calculations powered by Flask, Pandas &amp; NumPy on verified task datasets (Sep–Nov 2026)
        </footer>
      </div>
    </div>
  )
}
