import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../services/api'

const FilterContext = createContext(null)

const DEFAULT_START = '2026-09-01'
const DEFAULT_END = '2026-11-30'

export function FilterProvider({ children }) {
  const [startDate, setStartDate] = useState(DEFAULT_START)
  const [endDate, setEndDate] = useState(DEFAULT_END)
  const [dateBounds, setDateBounds] = useState({ min: DEFAULT_START, max: DEFAULT_END })
  const [metadata, setMetadata] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    api
      .getMetadata(controller.signal)
      .then((meta) => {
        setMetadata(meta)
        if (meta.date_min && meta.date_max) {
          setDateBounds({ min: meta.date_min, max: meta.date_max })
        }
        setLastUpdated(new Date())
      })
      .catch(() => {})
    return () => controller.abort()
  }, [refreshKey])

  const resetDates = useCallback(() => {
    setStartDate(dateBounds.min)
    setEndDate(dateBounds.max)
  }, [dateBounds])

  const applyPreset = useCallback(
    (preset) => {
      if (preset === 'all') {
        setStartDate(dateBounds.min)
        setEndDate(dateBounds.max)
      } else if (preset === 'sep') {
        setStartDate('2026-09-01')
        setEndDate('2026-09-30')
      } else if (preset === 'oct') {
        setStartDate('2026-10-01')
        setEndDate('2026-10-31')
      } else if (preset === 'nov') {
        setStartDate('2026-11-01')
        setEndDate('2026-11-30')
      } else if (preset === 'offer') {
        setStartDate('2026-10-20')
        setEndDate('2026-11-15')
      }
    },
    [dateBounds]
  )

  const refreshAnalytics = useCallback(async () => {
    setRefreshing(true)
    try {
      await api.refreshData()
      setRefreshKey((k) => k + 1)
      setLastUpdated(new Date())
    } finally {
      setRefreshing(false)
    }
  }, [])

  const isFiltered = startDate !== dateBounds.min || endDate !== dateBounds.max

  return (
    <FilterContext.Provider
      value={{
        startDate,
        endDate,
        setStartDate,
        setEndDate,
        dateBounds,
        resetDates,
        applyPreset,
        isFiltered,
        metadata,
        refreshKey,
        refreshing,
        refreshAnalytics,
        lastUpdated,
      }}
    >
      {children}
    </FilterContext.Provider>
  )
}

export function useFilters() {
  const ctx = useContext(FilterContext)
  if (!ctx) throw new Error('useFilters must be used within FilterProvider')
  return ctx
}
