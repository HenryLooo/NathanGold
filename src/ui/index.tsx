/**
 * Our own controls. No native select, date picker, checkbox, details or dialog.
 * Looks come from the --ui-* variables in ui.css; set them on any wrapper to restyle.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { parseNumber } from '../core/money'
import './ui.css'

export interface Option<T> { value: T; label: string; hint?: string }

export function Select<T extends string | number>({ label, value, options, onChange, hideLabel, className = '' }: {
  label: string; value: T; options: Option<T>[]; onChange: (v: T) => void; hideLabel?: boolean; className?: string
}) {
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const typed = useRef({ text: '', at: 0 })
  const selected = Math.max(0, options.findIndex((o) => o.value === value))
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(selected)
  const [place, setPlace] = useState({ up: false, room: 280 })

  const show = () => {
    const r = root.current!.getBoundingClientRect()
    // A dialog clips its content, so the list has to fit inside it rather than the window.
    const clip = root.current!.closest('.ui-dialog')?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight }
    const below = clip.bottom - r.bottom - 14, above = r.bottom - 48 - clip.top - 14
    const up = below < 280 && above > below
    setPlace({ up, room: Math.max(130, Math.min(280, up ? above : below)) })
    setActive(selected)
    setOpen(true)
  }
  const pick = (i: number) => { onChange(options[i].value); setOpen(false) }

  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])
  useLayoutEffect(() => {
    const ul = list.current, li = ul?.children[active] as HTMLElement | undefined
    if (!open || !ul || !li) return
    if (li.offsetTop < ul.scrollTop) ul.scrollTop = li.offsetTop
    else if (li.offsetTop + li.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = li.offsetTop + li.offsetHeight - ul.clientHeight
  }, [open, active])

  const onKey = (e: KeyboardEvent) => {
    const last = options.length - 1
    if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); return setOpen(false) }
    if (e.key === 'Tab') { if (open) pick(active); return }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return open ? pick(active) : show() }
    const to = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last }[e.key]
    if (to !== undefined) { e.preventDefault(); return open ? setActive(to) : show() }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      const now = Date.now()
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + e.key.toLowerCase(), at: now }
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text))
      if (i >= 0) { if (!open) show(); setActive(i) }
    }
  }

  return (
    <div className={`ui-field ui-select ${className}`} ref={root}>
      <span id={id + 'l'} className={hideLabel ? 'ui-sr' : 'ui-label'}>{label}</span>
      <button type="button" className="ui-control" role="combobox" aria-haspopup="listbox" aria-expanded={open}
        aria-controls={id + 'list'} aria-labelledby={`${id}l ${id}v`} aria-activedescendant={open ? id + active : undefined}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey}>
        <span id={id + 'v'}>{options[selected]?.label}</span>
        <svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true"><path d="m1 1.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <ul className={`ui-list${place.up ? ' ui-list-up' : ''}`} style={{ maxHeight: place.room }} role="listbox" id={id + 'list'} aria-labelledby={id + 'l'} ref={list}>
          {options.map((o, i) => (
            <li key={String(o.value)} id={id + i} role="option" aria-selected={i === selected} data-active={i === active || undefined}
              onPointerMove={() => setActive(i)} onClick={() => pick(i)}>
              <span>{o.label}</span>{o.hint && <small>{o.hint}</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Pick one of a few. A radio group: arrows move and select. */
export function Segmented<T extends string | number>({ label, value, options, onChange, className = '' }: {
  label: string; value: T; options: Option<T>[]; onChange: (v: T) => void; className?: string
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const onKey = (e: KeyboardEvent, i: number) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const n = (i + step + options.length) % options.length
    onChange(options[n].value)
    refs.current[n]?.focus()
  }
  return (
    <div className={`ui-seg ${className}`} role="radiogroup" aria-label={label}>
      {options.map((o, i) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1}
          ref={(el) => { refs.current[i] = el }} onClick={() => onChange(o.value)} onKeyDown={(e) => onKey(e, i)}>{o.label}</button>
      ))}
    </div>
  )
}

const show = (n: number, money?: boolean) =>
  Number.isFinite(n) ? n.toLocaleString('id-ID', { maximumFractionDigits: money ? 0 : 3, useGrouping: !!money }) : ''

/** Number typed the Indonesian way (1,5 or 2.500.000). Gives NaN while empty or invalid. */
export function NumberField({ label, value, onChange, suffix, prefix, step = 1, min = 0, money, stepper = true, error, className = '' }: {
  label: string; value: number; onChange: (n: number) => void; suffix?: string; prefix?: string; step?: number; min?: number
  money?: boolean; stepper?: boolean; error?: string; className?: string
}) {
  const id = useId()
  const [text, setText] = useState(show(value, money))
  const sent = useRef(value)
  useEffect(() => {
    if (!Object.is(sent.current, value)) { sent.current = value; setText(show(value, money)) }
  }, [value, money])
  const send = (n: number, t: string) => { sent.current = n; setText(t); onChange(n) }
  const type = (t: string) => {
    if (!money) return send(parseNumber(t), t)
    const digits = t.replace(/\D/g, '').slice(0, 13)
    const n = digits ? Number(digits) : NaN
    send(n, show(n, true))
  }
  const bump = (d: number) => {
    const n = Math.max(min, Math.round(((Number.isFinite(value) ? value : 0) + d * step) * 1000) / 1000)
    send(n, show(n, money))
  }
  return (
    <div className={`ui-field ${className}`}>
      <label className="ui-label" htmlFor={id}>{label}</label>
      <div className="ui-control ui-number" data-error={!!error || undefined}>
        {stepper && <button type="button" onClick={() => bump(-1)} aria-label={`Kurangi ${label.toLowerCase()}`}>−</button>}
        {prefix && <span className="ui-affix">{prefix}</span>}
        <input id={id} type="text" inputMode={money ? 'numeric' : 'decimal'} autoComplete="off" value={text} onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => { if (stepper && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); bump(e.key === 'ArrowUp' ? 1 : -1) } }}
          aria-invalid={!!error || undefined} aria-describedby={error ? id + 'e' : undefined} />
        {suffix && <span className="ui-affix">{suffix}</span>}
        {stepper && <button type="button" onClick={() => bump(1)} aria-label={`Tambah ${label.toLowerCase()}`}>+</button>}
      </div>
      {error && <p className="ui-error" id={id + 'e'}>{error}</p>}
    </div>
  )
}

export function TextField({ label, value, onChange, error, placeholder, inputMode, autoComplete }: {
  label: string; value: string; onChange: (v: string) => void; error?: string; placeholder?: string
  inputMode?: 'text' | 'tel'; autoComplete?: string
}) {
  const id = useId()
  return (
    <div className="ui-field">
      <label className="ui-label" htmlFor={id}>{label}</label>
      <input id={id} className="ui-control" type="text" value={value} placeholder={placeholder} inputMode={inputMode} autoComplete={autoComplete ?? 'off'}
        onChange={(e) => onChange(e.target.value)} data-error={!!error || undefined} aria-invalid={!!error || undefined} aria-describedby={error ? id + 'e' : undefined} />
      {error && <p className="ui-error" id={id + 'e'}>{error}</p>}
    </div>
  )
}

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
/** Day, month, year as three lists: quick even for a purchase years ago. */
export function DateField({ label, value, onChange, years }: { label: string; value: number; onChange: (t: number) => void; years: number[] }) {
  const d = new Date(value)
  const set = (y: number, m: number, day: number) => onChange(new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate()), 12).getTime())
  const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  return (
    <div className="ui-date" role="group" aria-label={label}>
      <span className="ui-label" aria-hidden="true">{label}</span>
      <Select hideLabel label="Tanggal" value={d.getDate()} options={Array.from({ length: days }, (_, i) => ({ value: i + 1, label: String(i + 1) }))} onChange={(v) => set(d.getFullYear(), d.getMonth(), v)} />
      <Select hideLabel label="Bulan" value={d.getMonth()} options={MONTHS.map((m, i) => ({ value: i, label: m }))} onChange={(v) => set(d.getFullYear(), v, d.getDate())} />
      <Select hideLabel label="Tahun" value={d.getFullYear()} options={years.map((y) => ({ value: y, label: String(y) }))} onChange={(v) => set(v, d.getMonth(), d.getDate())} />
    </div>
  )
}

export function Accordion({ items, className = '' }: { items: { q: string; a: ReactNode }[]; className?: string }) {
  const id = useId()
  const [open, setOpen] = useState<number | null>(null)
  return (
    <div className={`ui-acc ${className}`}>
      {items.map((it, i) => (
        <div key={it.q} data-open={open === i || undefined}>
          <h3><button type="button" aria-expanded={open === i} aria-controls={id + i} onClick={() => setOpen(open === i ? null : i)}>
            <span>{it.q}</span><i aria-hidden="true" />
          </button></h3>
          <div id={id + i} className="ui-acc-body" inert={open !== i}><div><p>{it.a}</p></div></div>
        </div>
      ))}
    </div>
  )
}

/** Modal; slides up as a sheet on phones. Mount it to open it. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const overflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    box.current?.focus()
    return () => { document.documentElement.style.overflow = overflow; before?.focus?.() }
  }, [])
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') return close.current()
    if (e.key !== 'Tab') return
    const all = [...box.current!.querySelectorAll<HTMLElement>('button:not([tabindex="-1"]):not(:disabled), input, a[href]')]
    const first = all[0], last = all[all.length - 1], at = document.activeElement
    if (e.shiftKey && (at === first || at === box.current)) { e.preventDefault(); last?.focus() }
    else if (!e.shiftKey && at === last) { e.preventDefault(); first?.focus() }
  }
  return (
    <div className="ui-scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="ui-dialog" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={box} onKeyDown={onKey}>
        <header><h2 id={id}>{title}</h2>
          <button type="button" className="ui-close" onClick={onClose} aria-label="Tutup"><svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true"><path d="m2 2 10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button>
        </header>
        {children}
      </div>
    </div>
  )
}

export interface ChartSeries { name: string; values: number[]; /** CSS colour */ color: string; dashed?: boolean; fill?: boolean }

/** One-axis line chart. Pointer, touch and arrow keys move the crosshair; a hidden table carries the numbers. */
export function LineChart({ label, dates, series, height = 240, format, formatAxis, formatDate }: {
  label: string; dates: number[]; series: ChartSeries[]; height?: number
  format: (n: number) => string; formatAxis: (n: number) => string; formatDate: (t: number) => string
}) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  const [at, setAt] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = box.current!
    const measure = () => setW(el.clientWidth)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const n = dates.length
  const all = series.flatMap((s) => s.values)
  const lo = Math.min(...all), hi = Math.max(...all)
  const { ticks, min, max } = niceTicks(lo, hi)
  const top = 14, bottom = 26, right = 8
  const x = (i: number) => (n < 2 ? 0 : (i / (n - 1)) * (w - right))
  const y = (v: number) => top + (1 - (v - min) / (max - min || 1)) * (height - top - bottom)
  const path = (v: number[]) => v.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p).toFixed(1)}`).join('')
  const i = at === null ? null : Math.min(at, n - 1)
  const move = (clientX: number) => {
    const r = box.current!.getBoundingClientRect()
    setAt(Math.max(0, Math.min(n - 1, Math.round(((clientX - r.left) / (r.width - right)) * (n - 1)))))
  }
  const onKey = (e: KeyboardEvent) => {
    const cur = i ?? n - 1
    const to = { ArrowLeft: cur - 1, ArrowRight: cur + 1, Home: 0, End: n - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    setAt(Math.max(0, Math.min(n - 1, to)))
  }
  const every = Math.max(1, Math.ceil(n / 12))
  return (
    <div className="ui-chart" ref={box} style={{ height }} role="group" aria-label={`${label}. Pakai panah kiri dan kanan untuk membaca nilainya.`} tabIndex={0}
      onKeyDown={onKey} onBlur={() => setAt(null)} onPointerMove={(e) => move(e.clientX)} onPointerDown={(e) => move(e.clientX)}
      onPointerLeave={() => setAt(null)}>
      {w > 0 && (
        <svg width={w} height={height} aria-hidden="true">
          {ticks.map((t) => (
            <g key={t}><line x1={0} x2={w} y1={y(t)} y2={y(t)} className="ui-grid" /><text x={0} y={y(t) - 5} className="ui-tick">{formatAxis(t)}</text></g>
          ))}
          {[0, Math.floor((n - 1) / 2), n - 1].map((d, k) => (
            <text key={k} x={x(d)} y={height - 6} className="ui-tick" textAnchor={(['start', 'middle', 'end'] as const)[k]}>{formatDate(dates[d])}</text>
          ))}
          {series.map((s) => (
            <g key={s.name}>
              {s.fill && <path d={`${path(s.values)}L${x(n - 1)} ${height - bottom}L0 ${height - bottom}Z`} fill={s.color} opacity=".1" />}
              <path d={path(s.values)} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? '2 5' : undefined} />
              {i === null && !s.dashed && <circle cx={x(n - 1)} cy={y(s.values[n - 1])} r="4" fill={s.color} className="ui-dot" />}
            </g>
          ))}
          {i !== null && <g>
            <line x1={x(i)} x2={x(i)} y1={top} y2={height - bottom} className="ui-cross" />
            {series.map((s) => <circle key={s.name} cx={x(i)} cy={y(s.values[i])} r="4.5" fill={s.color} className="ui-dot" />)}
          </g>}
        </svg>
      )}
      {i !== null && (
        <div className="ui-tip" style={x(i) > w / 2 ? { right: w - x(i) + 12 } : { left: x(i) + 12 }}>
          <span>{formatDate(dates[i])}</span>
          {series.map((s) => <div key={s.name}><i style={{ background: s.color }} />{series.length > 1 && <em>{s.name}</em>}<b>{format(s.values[i])}</b></div>)}
        </div>
      )}
      <div className="ui-sr" aria-live="polite">{i !== null && `${formatDate(dates[i])}: ${series.map((s) => `${s.name} ${format(s.values[i])}`).join(', ')}`}</div>
      <div className="ui-sr"><table><caption>{label}</caption>
        <thead><tr><th>Tanggal</th>{series.map((s) => <th key={s.name}>{s.name}</th>)}</tr></thead>
        <tbody>{dates.map((d, k) => (k % every === 0 || k === n - 1) && <tr key={d}><td>{formatDate(d)}</td>{series.map((s) => <td key={s.name}>{format(s.values[k])}</td>)}</tr>)}</tbody>
      </table></div>
    </div>
  )
}

function niceTicks(lo: number, hi: number) {
  const span = hi - lo || Math.abs(hi) || 1
  const raw = span / 3
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!
  const min = Math.floor(lo / step) * step
  const max = Math.max(min + step, Math.ceil(hi / step) * step)
  const ticks: number[] = []
  for (let v = min; v <= max + step / 2; v += step) ticks.push(v)
  return { ticks, min, max }
}
