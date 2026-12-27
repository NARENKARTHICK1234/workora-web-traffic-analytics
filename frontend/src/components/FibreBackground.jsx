import { useEffect, useRef } from 'react'

/**
 * Subtle 3D-inspired fibre-optic network background.
 * Low-opacity animated nodes, luminous cyan/purple trails and soft radial glows
 * so charts and typography remain effortlessly readable.
 */
export default function FibreBackground() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')

    let width = (canvas.width = window.innerWidth)
    let height = (canvas.height = window.innerHeight)
    let animationId

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const nodeCount = Math.min(44, Math.floor((width * height) / 36000))
    const nodes = Array.from({ length: nodeCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.28,
      vy: (Math.random() - 0.5) * 0.22,
      z: 0.45 + Math.random() * 0.85,
      radius: 1.2 + Math.random() * 1.9,
      hue: i % 3 === 0 ? '139, 92, 246' : i % 3 === 1 ? '34, 211, 238' : '56, 189, 248',
      phase: Math.random() * Math.PI * 2,
    }))

    // Flowing fibre-optic light trails
    const trails = Array.from({ length: 5 }, (_, i) => ({
      yBase: ((i + 1) / 6) * height,
      amp: 26 + Math.random() * 38,
      freq: 0.0018 + Math.random() * 0.0014,
      speed: 0.00045 + Math.random() * 0.00035,
      offset: Math.random() * 1000,
      color: i % 2 === 0 ? '34, 211, 238' : '139, 92, 246',
      pulsePos: Math.random(),
    }))

    const handleResize = () => {
      width = canvas.width = window.innerWidth
      height = canvas.height = window.innerHeight
      trails.forEach((t, i) => {
        t.yBase = ((i + 1) / 6) * height
      })
    }

    window.addEventListener('resize', handleResize)

    let t = 0
    const render = () => {
      t += 1
      ctx.clearRect(0, 0, width, height)

      // Subtle fibre-optic sine light trails
      trails.forEach((trail) => {
        ctx.beginPath()
        const step = 36
        for (let x = 0; x <= width + step; x += step) {
          const y =
            trail.yBase +
            Math.sin(x * trail.freq + t * trail.speed * 18 + trail.offset) * trail.amp +
            Math.cos(x * trail.freq * 0.45 - t * trail.speed * 10) * (trail.amp * 0.4)
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.strokeStyle = `rgba(${trail.color}, 0.06)`
        ctx.lineWidth = 1.2
        ctx.stroke()

        // Travelling light pulse along the fibre line
        if (!prefersReducedMotion) {
          trail.pulsePos = (trail.pulsePos + 0.0014) % 1
          const px = trail.pulsePos * width
          const py =
            trail.yBase +
            Math.sin(px * trail.freq + t * trail.speed * 18 + trail.offset) * trail.amp +
            Math.cos(px * trail.freq * 0.45 - t * trail.speed * 10) * (trail.amp * 0.4)
          const grad = ctx.createRadialGradient(px, py, 0, px, py, 46)
          grad.addColorStop(0, `rgba(${trail.color}, 0.28)`)
          grad.addColorStop(1, `rgba(${trail.color}, 0)`)
          ctx.fillStyle = grad
          ctx.beginPath()
          ctx.arc(px, py, 46, 0, Math.PI * 2)
          ctx.fill()
        }
      })

      // Update & draw connecting edges
      const maxDist = 165
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i]
        if (!prefersReducedMotion) {
          a.x += a.vx * a.z
          a.y += a.vy * a.z
          if (a.x < -20) a.x = width + 20
          if (a.x > width + 20) a.x = -20
          if (a.y < -20) a.y = height + 20
          if (a.y > height + 20) a.y = -20
        }

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j]
          const dx = a.x - b.x
          const dy = a.y - b.y
          const dist = Math.sqrt(dx * dx + dy * dy)
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * 0.11 * ((a.z + b.z) * 0.5)
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
            ctx.strokeStyle = `rgba(96, 165, 250, ${alpha.toFixed(3)})`
            ctx.lineWidth = 0.8
            ctx.stroke()
          }
        }
      }

      // Draw glowing nodes
      nodes.forEach((n) => {
        const pulse = 0.65 + 0.35 * Math.sin(t * 0.025 + n.phase)
        ctx.beginPath()
        ctx.arc(n.x, n.y, n.radius * n.z * 3.4, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${n.hue}, ${(0.07 * pulse).toFixed(3)})`
        ctx.fill()

        ctx.beginPath()
        ctx.arc(n.x, n.y, n.radius * n.z, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${n.hue}, ${(0.38 * pulse).toFixed(3)})`
        ctx.fill()
      })

      if (!prefersReducedMotion) {
        animationId = requestAnimationFrame(render)
      }
    }

    render()

    return () => {
      cancelAnimationFrame(animationId)
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Deep navy radial atmosphere */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 55% at 18% 8%, rgba(6, 182, 212, 0.14), transparent 60%),' +
            'radial-gradient(ellipse 65% 50% at 88% 18%, rgba(139, 92, 246, 0.13), transparent 58%),' +
            'radial-gradient(ellipse 70% 50% at 50% 95%, rgba(30, 64, 175, 0.14), transparent 65%),' +
            'linear-gradient(180deg, #040814 0%, #070D1F 50%, #050A18 100%)',
        }}
      />
      {/* Subtle perspective grid floor */}
      <div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(34,211,238,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.6) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse 85% 75% at 50% 35%, black 15%, transparent 90%)',
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  )
}
