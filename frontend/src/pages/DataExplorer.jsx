import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  RotateCcw,
  Search,
} from 'lucide-react'
import ChartCard from '../components/ChartCard'
import { Badge, EmptyState, ErrorState, LoadingState, PageHeader } from '../components/StateViews'
import { useFilters } from '../context/FilterContext'
import { useAnalytics } from '../hooks/useAnalytics'
import { api } from '../services/api'
import { formatDuration, formatINR, formatNumber } from '../utils/formatters'

const SORTABLE_COLUMNS = [
  { key: 'SessionID', label: 'Session ID', align: 'left' },
  { key: 'UserID', label: 'User ID', align: 'left' },
  { key: 'SessionStart', label: 'Start Time', align: 'left' },
  { key: 'TrafficSource', label: 'Source', align: 'left' },
  { key: 'Device', label: 'Device', align: 'left' },
  { key: 'LandingPage', label: 'Landing Page', align: 'left' },
  { key: 'PagesViewed', label: 'Pages', align: 'right' },
  { key: 'SessionDurationSec', label: 'Duration', align: 'right' },
  { key: 'Bounced', label: 'Bounced', align: 'center' },
  { key: 'FurthestStep', label: 'Step', align: 'center' },
  { key: 'ExitPage', label: 'Exit Page', align: 'left' },
  { key: 'Converted', label: 'Order', align: 'center' },
  { key: 'OrderValueINR', label: 'Value', align: 'right' },
  { key: 'UserFirstMonth', label: 'Cohort', align: 'left' },
]

export default function DataExplorer() {
  const { startDate, endDate, refreshKey, resetDates } = useFilters()

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [source, setSource] = useState('All')
  const [device, setDevice] = useState('All')
  const [converted, setConverted] = useState('All')
  const [bounced, setBounced] = useState('All')
  const [sortBy, setSortBy] = useState('SessionStart')
  const [sortDir, setSortDir] = useState('desc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  const queryParams = {
    search,
    source: source !== 'All' ? source : undefined,
    device: device !== 'All' ? device : undefined,
    converted: converted !== 'All' ? converted : undefined,
    bounced: bounced !== 'All' ? bounced : undefined,
    start_date: startDate,
    end_date: endDate,
    sort_by: sortBy,
    sort_dir: sortDir,
    page,
    page_size: pageSize,
  }

  const { data, loading, error, refetch } = useAnalytics(
    (signal) => api.getData(queryParams, signal),
    [search, source, device, converted, bounced, startDate, endDate, sortBy, sortDir, page, pageSize, refreshKey]
  )

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    setSearch(searchInput.trim())
    setPage(1)
  }

  const handleSort = (colKey) => {
    if (sortBy === colKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(colKey)
      setSortDir('asc')
    }
    setPage(1)
  }

  const handleResetFilters = () => {
    setSearchInput('')
    setSearch('')
    setSource('All')
    setDevice('All')
    setConverted('All')
    setBounced('All')
    setSortBy('SessionStart')
    setSortDir('desc')
    setPage(1)
    resetDates()
  }

  const exportUrl = api.getExportUrl({
    search,
    source: source !== 'All' ? source : undefined,
    device: device !== 'All' ? device : undefined,
    converted: converted !== 'All' ? converted : undefined,
    bounced: bounced !== 'All' ? bounced : undefined,
    start_date: startDate,
    end_date: endDate,
    sort_by: sortBy,
    sort_dir: sortDir,
  })

  if (loading && !data) return <LoadingState message="Loading session records..." />
  if (error) return <ErrorState message={error} onRetry={refetch} />

  const records = data?.records || []
  const pagination = data?.pagination
  const filteredSummary = data?.filtered_summary
  const info = data?.dataset_info

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Data Explorer · Raw Verified Sessions"
        title="Inspect, filter, sort & export original session records"
        description="Direct server-side query over zephyrlink_web_sessions.csv enriched with user first-visit cohort."
        right={
          <a href={exportUrl} download="zephyrlink_filtered_sessions.csv" className="btn-primary text-xs">
            <Download className="h-4 w-4" />
            Export Filtered CSV
          </a>
        }
      />

      {/* Dataset Information Summary */}
      {info && (
        <div className="glass-card grid grid-cols-2 gap-4 rounded-2xl p-4 sm:grid-cols-4 sm:p-5">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-slate-400">
              <Database className="h-3.5 w-3.5 text-cyan-400" /> Total Records
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-white">
              {formatNumber(info.total_sessions)}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Matching Filter</p>
            <p className="mt-1 font-mono text-xl font-bold text-cyan-300">
              {formatNumber(pagination?.total_records || 0)}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Filtered Revenue</p>
            <p className="mt-1 font-mono text-xl font-bold text-emerald-300">
              {formatINR(filteredSummary?.total_revenue || 0)}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Columns Available</p>
            <p className="mt-1 font-mono text-xl font-bold text-violet-300">
              {info.columns.length}
            </p>
          </div>
        </div>
      )}

      {/* Search & Multi-Filter Toolbar */}
      <div className="glass-card rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-3">
          <form onSubmit={handleSearchSubmit} className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search SessionID, UserID, page, source..."
              className="input-dark w-full pl-9 pr-20"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-cyan-500/20 px-2.5 py-1 text-xs font-medium text-cyan-200 hover:bg-cyan-500/30"
            >
              Search
            </button>
          </form>

          <select
            value={source}
            onChange={(e) => { setSource(e.target.value); setPage(1) }}
            className="input-dark"
            aria-label="Filter source"
          >
            <option value="All">All Sources</option>
            {info?.filter_options?.sources?.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            value={device}
            onChange={(e) => { setDevice(e.target.value); setPage(1) }}
            className="input-dark"
            aria-label="Filter device"
          >
            <option value="All">All Devices</option>
            {info?.filter_options?.devices?.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={converted}
            onChange={(e) => { setConverted(e.target.value); setPage(1) }}
            className="input-dark"
            aria-label="Filter conversion status"
          >
            <option value="All">All Statuses</option>
            <option value="Yes">Converted (Yes)</option>
            <option value="No">Not Converted (No)</option>
          </select>

          <select
            value={bounced}
            onChange={(e) => { setBounced(e.target.value); setPage(1) }}
            className="input-dark"
            aria-label="Filter bounced status"
          >
            <option value="All">All Engagement</option>
            <option value="No">Engaged Only</option>
            <option value="Yes">Bounced Only</option>
          </select>

          <button onClick={handleResetFilters} className="btn-ghost text-xs">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Interactive Table */}
      <ChartCard
        title="Session records table"
        subtitle={`Showing page ${pagination?.page || 1} of ${pagination?.total_pages || 1} (${formatNumber(pagination?.total_records || 0)} matching sessions)`}
        action={
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Rows:</span>
            <select
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1) }}
              className="input-dark py-1 text-xs"
            >
              {[15, 25, 50, 100].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>
        }
        delay={0.08}
      >
        {records.length === 0 ? (
          <EmptyState onReset={handleResetFilters} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1160px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                    {SORTABLE_COLUMNS.map((col) => {
                      const active = sortBy === col.key
                      return (
                        <th
                          key={col.key}
                          onClick={() => handleSort(col.key)}
                          className={`cursor-pointer select-none whitespace-nowrap px-2.5 py-3 transition-colors hover:text-cyan-300 ${
                            col.align === 'right'
                              ? 'text-right'
                              : col.align === 'center'
                              ? 'text-center'
                              : 'text-left'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1">
                            {col.label}
                            {active ? (
                              sortDir === 'asc' ? (
                                <ArrowUp className="h-3 w-3 text-cyan-400" />
                              ) : (
                                <ArrowDown className="h-3 w-3 text-cyan-400" />
                              )
                            ) : (
                              <ArrowUpDown className="h-3 w-3 opacity-35" />
                            )}
                          </span>
                        </th>
                      )
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/55">
                  {records.map((r) => (
                    <tr key={r.SessionID} className="transition-colors hover:bg-navy-800/45">
                      <td className="px-2.5 py-2.5 font-mono font-medium text-cyan-300">{r.SessionID}</td>
                      <td className="px-2.5 py-2.5 font-mono text-slate-300">{r.UserID}</td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 font-mono text-slate-300">{r.SessionStart}</td>
                      <td className="px-2.5 py-2.5 text-slate-200">{r.TrafficSource}</td>
                      <td className="px-2.5 py-2.5 text-slate-200">{r.Device}</td>
                      <td className="px-2.5 py-2.5 font-mono text-slate-300">{r.LandingPage}</td>
                      <td className="px-2.5 py-2.5 text-right font-mono text-slate-200">{r.PagesViewed}</td>
                      <td className="px-2.5 py-2.5 text-right font-mono text-slate-300">
                        {formatDuration(r.SessionDurationSec)}
                      </td>
                      <td className="px-2.5 py-2.5 text-center">
                        <Badge tone={r.Bounced === 'Yes' ? 'rose' : 'slate'}>
                          {r.Bounced}
                        </Badge>
                      </td>
                      <td className="px-2.5 py-2.5 text-center font-mono text-slate-200" title={r.FurthestStepName}>
                        {r.FurthestStep}
                      </td>
                      <td className="px-2.5 py-2.5 font-mono text-slate-300">{r.ExitPage}</td>
                      <td className="px-2.5 py-2.5 text-center">
                        <Badge tone={r.Converted === 'Yes' ? 'emerald' : 'slate'}>
                          {r.Converted}
                        </Badge>
                      </td>
                      <td className="px-2.5 py-2.5 text-right font-mono font-semibold text-white">
                        {r.OrderValueINR > 0 ? formatINR(r.OrderValueINR) : '—'}
                      </td>
                      <td className="px-2.5 py-2.5 font-mono text-violet-300">{r.UserFirstMonth}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {pagination && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4 text-xs">
                <p className="text-slate-400">
                  Page <span className="font-mono font-semibold text-white">{pagination.page}</span> of{' '}
                  <span className="font-mono font-semibold text-white">{pagination.total_pages}</span> ·{' '}
                  <span className="font-mono text-cyan-300">{formatNumber(pagination.total_records)}</span> records
                </p>
                <div className="flex items-center gap-2">
                  <button
                    disabled={!pagination.has_prev}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="btn-ghost px-3 py-1.5 text-xs"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Prev
                  </button>
                  <button
                    disabled={!pagination.has_next}
                    onClick={() => setPage((p) => p + 1)}
                    className="btn-ghost px-3 py-1.5 text-xs"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </ChartCard>

      {/* Column Dictionary Pill Grid */}
      {info?.columns && (
        <ChartCard
          title="Dataset schema & column reference"
          subtitle={`Source file: data/zephyrlink_web_sessions.csv (${info.date_min} to ${info.date_max})`}
          delay={0.14}
        >
          <div className="flex flex-wrap gap-2">
            {info.columns.map((col) => (
              <div
                key={col.key}
                className="flex items-center gap-2 rounded-xl border border-slate-800 bg-navy-900/70 px-3 py-1.5 text-xs"
              >
                <span className="font-mono font-medium text-cyan-300">{col.key}</span>
                <span className="text-[10px] uppercase text-slate-500">{col.type}</span>
              </div>
            ))}
          </div>
        </ChartCard>
      )}
    </div>
  )
}
