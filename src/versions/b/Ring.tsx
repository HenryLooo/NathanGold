import { useMemo } from 'react'
import { circle, edgePaint, karatRamp } from './metal'

const POSE = { x: 58, z: -20 }
const RAD = 150, HALF = 34, THICK = 17, N = 40
/** A plain band, built like the bar: thin discs, each with an outer and an inner wall. */
const DISCS = Array.from({ length: N + 1 }, (_, i) => {
  const t = (i / N) * 2 - 1
  const bulge = THICK * Math.pow(1 - Math.pow(Math.abs(t), 2.6), 0.5)
  const lean = Math.acos(Math.sign(t) * Math.pow(Math.abs(t), 2.2)) * (180 / Math.PI)
  return { z: t * HALF + HALF, bulge: Math.max(1.5, bulge), lean }
})
const edge = circle(RAD)

export function Ring({ karat }: { karat: number }) {
  const paints = useMemo(() => {
    const r = karatRamp(karat)
    return DISCS.map((d) => ({ out: edgePaint(edge, d.z, d.lean, POSE, r, 1.3, 0.5), in: edgePaint(edge, d.z, -d.lean, POSE, r, 1.15, 0.5) }))
  }, [karat])
  return (
    <div className="ring-stage" role="img" aria-label={`Ilustrasi cincin emas ${karat} karat`}>
      <div className="ring-pose" style={{ transform: `rotateX(${POSE.x}deg) rotateZ(${POSE.z}deg)` }}>
        <i className="ring-shadow" />
        {DISCS.map((d, i) => {
          const outer = RAD + d.bulge, inner = RAD - d.bulge * 0.55
          const band = (a: number, b: number) => `radial-gradient(circle closest-side, transparent ${(a / outer) * 100 - 0.25}%, #000 ${(a / outer) * 100 + 0.25}%, #000${b === outer ? '' : ` ${(b / outer) * 100 + 0.6}%, transparent ${(b / outer) * 100 + 0.8}%`})`
          const box = { width: outer * 2, height: outer * 2, margin: -outer }
          return (
            <span key={i} style={{ transform: `translateZ(${d.z}px)` }}>
              <i style={{ ...box, background: paints[i].in, maskImage: band(inner, RAD) }} />
              <i style={{ ...box, background: paints[i].out, maskImage: band(RAD, outer) }} />
            </span>
          )
        })}
      </div>
    </div>
  )
}
