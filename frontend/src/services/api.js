const API_BASE = '/api'

function buildQuery(params = {}) {
  const qs = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      qs.set(key, String(value))
    }
  })
  const str = qs.toString()
  return str ? `?${str}` : ''
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  })
  if (!res.ok) {
    let message = `Request failed (${res.status})`
    try {
      const payload = await res.json()
      if (payload?.error) message = payload.error
    } catch {
      // ignore non-json error body
    }
    throw new Error(message)
  }
  return res.json()
}

export const api = {
  getMetadata: (signal) => request('/metadata', { signal }),
  refreshData: () => request('/refresh', { method: 'POST' }),
  getOverview: (params, signal) => request(`/overview${buildQuery(params)}`, { signal }),
  getTrafficSources: (params, signal) => request(`/traffic-sources${buildQuery(params)}`, { signal }),
  getCohorts: (params, signal) => request(`/cohorts${buildQuery(params)}`, { signal }),
  getFunnel: (params, signal) => request(`/funnel${buildQuery(params)}`, { signal }),
  getFunnelByDevice: (params, signal) => request(`/funnel/device${buildQuery(params)}`, { signal }),
  getExitPages: (params, signal) => request(`/exit-pages${buildQuery(params)}`, { signal }),
  getInsights: (params, signal) => request(`/insights${buildQuery(params)}`, { signal }),
  getData: (params, signal) => request(`/data${buildQuery(params)}`, { signal }),
  getExportUrl: (params) => `${API_BASE}/data/export${buildQuery(params)}`,
}
