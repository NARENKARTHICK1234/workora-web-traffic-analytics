export default function ChartTooltip({ active, payload, label, labelFormatter, valueFormatter }) {
  if (!active || !payload || !payload.length) return null

  return (
    <div className="rounded-xl border border-cyan-400/25 bg-navy-950/95 px-3.5 py-2.5 shadow-2xl backdrop-blur-xl">
      {label !== undefined && label !== null && (
        <p className="mb-1.5 border-b border-slate-800 pb-1 text-xs font-semibold text-slate-200">
          {labelFormatter ? labelFormatter(label, payload) : label}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.name}-${idx}`} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-2 text-slate-300">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: entry.color || entry.payload?.fill || '#22D3EE' }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-white">
              {valueFormatter ? valueFormatter(entry.value, entry.name, entry.payload) : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
