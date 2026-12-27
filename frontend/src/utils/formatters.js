// Consistent palette across all charts — same colour for the same source/device everywhere
export const SOURCE_COLORS = {
  Organic: '#22D3EE', // Cyan
  Direct: '#A78BFA',  // Purple
  Ads: '#38BDF8',     // Sky Blue
  Social: '#F472B6',  // Rose / Magenta
}

export const DEVICE_COLORS = {
  Mobile: '#22D3EE',  // Cyan
  Desktop: '#8B5CF6', // Violet
  Tablet: '#34D399',  // Emerald
}

export const COHORT_COLORS = {
  '2026-09': '#22D3EE',
  '2026-10': '#60A5FA',
  '2026-11': '#A78BFA',
}

export const FUNNEL_GRADIENT_COLORS = [
  '#22D3EE',
  '#06B6D4',
  '#3B82F6',
  '#6366F1',
  '#8B5CF6',
  '#A78BFA',
]

export function formatNumber(value, decimals = 0) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '0'
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(value))
}

export function formatINR(value, decimals = 0) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '₹0'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(value))
}

export function formatINRCompact(value) {
  const num = Number(value) || 0
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)} Cr`
  if (num >= 100000) return `₹${(num / 100000).toFixed(2)} L`
  if (num >= 1000) return `₹${(num / 1000).toFixed(1)}K`
  return `₹${num.toFixed(0)}`
}

export function formatPercent(value, decimals = 2) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '0%'
  return `${Number(value).toFixed(decimals)}%`
}

export function formatDuration(seconds) {
  const total = Math.round(Number(seconds) || 0)
  if (total <= 0) return '0s'
  const mins = Math.floor(total / 60)
  const secs = total % 60
  if (mins === 0) return `${secs}s`
  return `${mins}m ${secs.toString().padStart(2, '0')}s`
}

export function formatShortDate(dateStr) {
  if (!dateStr) return ''
  const d = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
}
