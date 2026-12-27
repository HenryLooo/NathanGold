/**
 * A tiny studio for CSS metal. Shapes are stacks of thin layers in CSS 3D; each layer's
 * edge gets a conic gradient whose colours are real reflections of the lights below.
 * Axes follow CSS: x right, y down, z towards the viewer.
 */
type V = [number, number, number]
type RGB = [number, number, number]
export type Ramp = [number, RGB][]
export interface Pose { x: number; z: number }

const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB
const ramp = (...s: [number, string][]): Ramp => s.map(([at, c]) => [at, hex(c)])

export const GOLD = ramp([0, '#1a0f0a'], [0.16, '#4a2c0d'], [0.36, '#8f6119'], [0.58, '#cb9739'], [0.78, '#edc873'], [0.92, '#fbe7b4'], [1, '#fffaea'])
export const SILVER = ramp([0, '#0a0f24'], [0.16, '#2d3450'], [0.36, '#646c85'], [0.58, '#a2a9ba'], [0.78, '#d3d8e2'], [0.92, '#eff2f7'], [1, '#ffffff'])
const ROSE = ramp([0, '#1c0d0b'], [0.16, '#4c2a1c'], [0.36, '#926146'], [0.58, '#c9987a'], [0.78, '#e8c6ab'], [0.92, '#f8e6d8'], [1, '#fffaf6'])

/** Lower karats carry more copper and silver, so they look paler and pinker. */
export function karatRamp(karat: number): Ramp {
  const t = Math.min(1, Math.max(0, (karat - 6) / 18))
  return GOLD.map(([at, c], i) => [at, c.map((v, k) => ROSE[i][1][k] + (v - ROSE[i][1][k]) * t) as RGB])
}

function tone(r: Ramp, l: number) {
  const v = Math.min(1, Math.max(0, l))
  let i = 1
  while (i < r.length - 1 && r[i][0] < v) i++
  const [a, ca] = r[i - 1], [b, cb] = r[i]
  const t = (v - a) / (b - a)
  return `rgb(${ca.map((c, k) => Math.round(c + (cb[k] - c) * t)).join(' ')})`
}

const unit = (v: V): V => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l] }
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const ease = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }

const KEY = unit([-0.5, -0.86, -0.12]), RIM = unit([0.86, -0.45, 0.2]), FILL = unit([-0.3, 0.62, 0.72]), KICK = unit([0.8, 0.45, 0.4])
/** Brightness arriving from direction r. `rough` softens the lights, like satin against polish. */
function light(r: V, rough: number) {
  const s = rough * 0.22
  return 0.13
    + 0.7 * ease(0.78 - s, 0.985 + s * 0.05, dot(r, KEY))
    + 0.5 * ease(0.82 - s, 0.98, dot(r, RIM))
    + 0.5 * ease(0.62 - s, 1, dot(r, FILL))
    + 0.3 * ease(0.8 - s, 1, dot(r, KICK))
    + 0.16 * ease(0.2, -0.9, r[1])
}

const RAD = Math.PI / 180
const turn = ([x, y, z]: V, p: Pose): V => {
  const cb = Math.cos(p.z * RAD), sb = Math.sin(p.z * RAD), ca = Math.cos(p.x * RAD), sa = Math.sin(p.x * RAD)
  const u = x * cb - y * sb, v = x * sb + y * cb
  return [u, v * ca - z * sa, v * sa + z * ca]
}
function shine(pos: V, normal: V, pose: Pose, rough = 0) {
  const p = turn(pos, pose), n = turn(normal, pose)
  const view = unit([-p[0], -p[1], 820 - p[2]])
  const k = 2 * dot(n, view)
  return light([k * n[0] - view[0], k * n[1] - view[1], k * n[2] - view[2]], rough)
}

export interface Edge { x: number; y: number; nx: number; ny: number; deg: number }
/** Points around a rounded rectangle centred on 0, with outward normals, in conic-gradient order. */
export function outline(w: number, h: number, r: number): Edge[] {
  const out: Edge[] = []
  const add = (x: number, y: number, nx: number, ny: number) => out.push({ x, y, nx, ny, deg: ((Math.atan2(x, -y) / RAD) + 360) % 360 })
  const cx = w / 2 - r, cy = h / 2 - r
  for (const t of [-1, -0.6, -0.2, 0.2, 0.6, 1]) {
    add(t * cx, -h / 2, 0, -1); add(t * cx, h / 2, 0, 1)
    add(w / 2, t * cy, 1, 0); add(-w / 2, t * cy, -1, 0)
  }
  for (const [sx, sy] of [[1, -1], [1, 1], [-1, 1], [-1, -1]])
    for (const a of [18, 36, 54, 72]) {
      const nx = sx * Math.cos(a * RAD), ny = sy * Math.sin(a * RAD)
      add(sx * cx + r * nx, sy * cy + r * ny, nx, ny)
    }
  return out.sort((a, b) => a.deg - b.deg)
}
export function circle(r: number): Edge[] {
  return Array.from({ length: 48 }, (_, i) => {
    const a = i * 7.5 * RAD
    return { x: r * Math.sin(a), y: -r * Math.cos(a), nx: Math.sin(a), ny: -Math.cos(a), deg: i * 7.5 }
  })
}

/** Colours of an edge leaning `tilt` degrees away from facing up (negative leans inwards). */
export function edgePaint(edge: Edge[], z: number, tilt: number, pose: Pose, r: Ramp, shade = 1, rough = 0.15) {
  const s = Math.sin(tilt * RAD), c = Math.cos(tilt * RAD)
  const stops = edge.map((e) => `${tone(r, shade * shine([e.x, e.y, z], [e.nx * s, e.ny * s, c], pose, rough))} ${e.deg.toFixed(1)}deg`)
  const first = stops[0].replace(/ [\d.]+deg$/, '')
  return `conic-gradient(${first} 0deg, ${stops.join(', ')}, ${first} 360deg)`
}

/** Colours of a flat, upward facing plate: reflections along x, dimmed along y. */
export function platePaint(w: number, h: number, z: number, pose: Pose, r: Ramp, rough: number, gain = 1) {
  const at = (x: number, y: number) => gain * shine([x * w, y * h, z], [0, 0, 1], pose, rough)
  const xs = Array.from({ length: 11 }, (_, i) => i / 10)
  const along = xs.map((x) => `${tone(r, at(x - 0.5, 0))} ${x * 100}%`)
  const mid = at(0, 0)
  const down = [0, 0.25, 0.5, 0.75, 1].map((y) => {
    const d = at(0, y - 0.5) - mid
    return `${tone(r, d > 0 ? 0.95 : 0.3).replace(')', ` / ${Math.min(0.6, Math.abs(d) * 1.1).toFixed(3)})`)} ${y * 100}%`
  })
  return `linear-gradient(180deg, ${down.join(', ')}), linear-gradient(97deg, ${along.join(', ')})`
}
