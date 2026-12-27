import { useEffect, useId, useLayoutEffect, useRef, type PointerEvent } from 'react'
import type { Metal } from '../../core/types'
import { edgePaint, GOLD, outline, platePaint, SILVER, type Pose } from './metal'

const W = 540, H = 306, D = 70, R = 24
interface Layer { z: number; inset: number; tilt: number; shade: number }
/** From the table up: rounded foot, slightly tapered wall, rounded shoulder. */
const LAYERS: Layer[] = (() => {
  const out: Layer[] = []
  for (let i = 0; i < 4; i++) out.push({ z: i * 1.6, inset: 5 - i * 1.6, tilt: 125 - i * 12, shade: 0.45 + i * 0.12 })
  const foot = 6, shoulder = D - 15, n = 36
  for (let i = 0; i < n; i++) { const t = i / n; out.push({ z: foot + t * (shoulder - foot), inset: t * 13, tilt: 76, shade: 0.8 + t * 0.2 }) }
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * (Math.PI / 2); out.push({ z: shoulder + Math.sin(a) * 15, inset: 13 + (1 - Math.cos(a)) * 14, tilt: 76 * (1 - i / 12), shade: 1 }) }
  return out
})()
const TOP = 27, RIM = 17, STEPS = 5
const edges = LAYERS.map((l) => outline(W - 2 * l.inset, H - 2 * l.inset, R - l.inset * 0.5))
const stepEdges = Array.from({ length: STEPS }, (_, i) => outline(W - 2 * (TOP + RIM + i), H - 2 * (TOP + RIM + i), 6))
const REST: Pose = { x: 47, z: -17 }

/** Relative size: bigger weights are visibly bigger, small ones stay readable. */
const sizeOf = (metal: Metal, grams: number) => Math.pow(grams / (metal === 'gold' ? 100 : 420), 0.2)

export function Bar({ metal, brand, grams, turnIn }: { metal: Metal; brand: string; grams: number; turnIn?: boolean }) {
  const id = useId().replace(/\W/g, '')
  const pose = useRef<HTMLDivElement>(null)
  const layers = useRef<(HTMLElement | null)[]>([])
  const steps = useRef<(HTMLElement | null)[]>([])
  const rim = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLDivElement>(null)
  const lamp = useRef<SVGFEDistantLightElement>(null)
  const now = useRef<Pose>({ ...REST })
  const goal = useRef<Pose>({ ...REST })
  const frame = useRef(0)
  const drag = useRef<{ x: number; z: number } | null>(null)
  const ramp = useRef(GOLD)
  const still = useRef(false)

  const paint = () => {
    const p = now.current, m = ramp.current
    pose.current!.style.transform = `rotateX(${p.x.toFixed(2)}deg) rotateZ(${p.z.toFixed(2)}deg)`
    LAYERS.forEach((l, i) => { layers.current[i]!.style.background = edgePaint(edges[i], l.z, l.tilt, p, m, l.shade, 0.15 + 0.45 * Math.min(1, l.tilt / 76)) })
    stepEdges.forEach((e, i) => { steps.current[i]!.style.background = edgePaint(e, D, -52, p, m, 0.95, 0.3) })
    rim.current!.style.background = platePaint(W - 2 * TOP, H - 2 * TOP, D, p, m, 0.25, 0.93)
    field.current!.style.background = platePaint(W - 2 * (TOP + RIM), H - 2 * (TOP + RIM), D, p, m, 1, 0.92)
    lamp.current!.setAttribute('azimuth', String(Math.round(238 - p.z)))
  }
  const run = () => {
    cancelAnimationFrame(frame.current)
    const tick = () => {
      const a = now.current, g = goal.current
      const dx = g.x - a.x, dz = g.z - a.z
      const done = still.current || Math.abs(dx) + Math.abs(dz) < 0.05
      now.current = done ? { ...g } : { x: a.x + dx * 0.075, z: a.z + dz * 0.075 }
      paint()
      if (!done) frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }

  useLayoutEffect(() => {
    still.current = matchMedia('(prefers-reduced-motion: reduce)').matches
    // The one page-load moment: the bar turns into the light.
    if (turnIn && !still.current) now.current = { x: 55, z: -46 }
    paint()
    run()
    return () => cancelAnimationFrame(frame.current)
  }, [])
  useEffect(() => { ramp.current = metal === 'gold' ? GOLD : SILVER; paint() }, [metal])

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    if (drag.current) goal.current = { x: REST.x, z: Math.max(-62, Math.min(34, drag.current.z + (e.clientX - drag.current.x) * 0.28)) }
    else if (e.pointerType === 'mouse')
      goal.current = { x: REST.x - ((e.clientY - r.top) / r.height - 0.5) * 9, z: REST.z + ((e.clientX - r.left) / r.width - 0.5) * 22 }
    else return
    run()
  }
  const rest = () => { drag.current = null; goal.current = { ...REST }; run() }
  const s = sizeOf(metal, grams)
  const weight = grams.toLocaleString('id-ID')
  return (
    <div className="bar-stage" role="img" aria-label={`Ilustrasi ${metal === 'gold' ? 'emas' : 'perak'} batangan ${brand} ${weight} gram`}
      onPointerMove={move} onPointerLeave={rest} onPointerCancel={rest}
      onPointerDown={(e) => { drag.current = { x: e.clientX, z: goal.current.z }; e.currentTarget.setPointerCapture(e.pointerId) }}
      onPointerUp={(e) => (e.pointerType === 'mouse' ? (drag.current = null) : rest())}>
      <div className="bar-fit">
        <div className="bar-pose" ref={pose}>
          <div className="bar-size" data-metal={metal} style={{ width: W, height: H, transform: `scale3d(${s},${s},${s})` }}>
            <i className="bar-shadow" /><i className="bar-bounce" /><i className="bar-contact" />
            {LAYERS.map((l, i) => (
              <i key={i} ref={(el) => { layers.current[i] = el }} style={{ inset: l.inset, borderRadius: R - l.inset * 0.5, transform: `translateZ(${l.z}px)` }} />
            ))}
            <div className="bar-face" style={{ inset: TOP, transform: `translateZ(${D + 0.3}px)` }}>
              <div className="bar-plate" ref={rim} />
              {stepEdges.map((_, i) => <i key={i} ref={(el) => { steps.current[i] = el }} style={{ inset: RIM + i, borderRadius: 7 }} />)}
              <div className="bar-plate bar-field" ref={field} style={{ inset: RIM + STEPS }} />
              <svg className="bar-floor" viewBox="0 0 486 252" aria-hidden="true"><Engraving metal={metal} brand={brand} weight={weight} /></svg>
              <svg className="bar-cut" viewBox="0 0 486 252" aria-hidden="true">
                <defs>
                  <filter id={id} x="0" y="0" width="100%" height="100%" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
                    <feGaussianBlur in="SourceAlpha" stdDeviation="0.9" result="b" />
                    {/* A light 30 degrees up turns flat metal into mid grey, which hard-light then ignores. */}
                    <feDiffuseLighting in="b" surfaceScale="-1.9" diffuseConstant="1" lightingColor="#fff"><feDistantLight ref={lamp} azimuth="250" elevation="30" /></feDiffuseLighting>
                    <feComponentTransfer>{(["R", "G", "B"] as const).map((c) => { const F = `feFunc${c}` as const; return <F key={c} type="table" tableValues="0.14 0.32 0.5 0.8 0.96" /> })}</feComponentTransfer>
                  </filter>
                </defs>
                <g filter={`url(#${id})`}><rect width="486" height="252" fill="none" /><Engraving metal={metal} brand={brand} weight={weight} /></g>
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Engraving({ metal, brand, weight }: { metal: Metal; brand: string; weight: string }) {
  const name = brand.toUpperCase()
  return (
    <g>
      <text x="44" y="82" className="cut-brand" textLength={name.length > 9 ? 262 : undefined} lengthAdjust="spacingAndGlyphs">{name}</text>
      <rect x="45" y="101" width="396" height="2.4" />
      <text x="40" y="203" className="cut-weight">{weight}<tspan className="cut-unit" dx="10">gram</tspan></text>
      <text x="442" y="82" textAnchor="end" className="cut-symbol">{metal === 'gold' ? 'Au' : 'Ag'}</text>
      <text x="442" y="177" textAnchor="end" className="cut-small">{metal === 'gold' ? 'EMAS' : 'PERAK'}</text>
      <text x="442" y="202" textAnchor="end" className="cut-small">BATANGAN</text>
    </g>
  )
}
