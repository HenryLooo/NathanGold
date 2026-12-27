/** The money rules. Pure functions only: no storage, no React, no clock. */
import type { DB, Metal, Pool, PriceIndex, Product, Transaction } from './types'

export const DAY = 86_400_000

export function startOfDay(t: number) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() }
export function endOfDay(t: number) { const d = new Date(t); d.setHours(23, 59, 59, 999); return d.getTime() }
function addDays(t: number, n: number) { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime() }

/** Quantities can be fractional grams, so keep them to 3 decimals. */
export const roundQty = (n: number) => Math.round(n * 1000) / 1000

export interface Position { productId: string; pool: Pool; qty: number; cost: number }
export interface Realised { proceeds: number; cost: number; gain: number }
export interface Ledger {
  positions: Position[]
  /** Per sell transaction id. */
  realised: Record<string, Realised>
  /** First sell that takes more than there was at that moment, if any. */
  shortfall: Transaction | null
}

/**
 * Replays transactions in time order using average cost, separately for each
 * product and pool. Selling removes cost at the average, and the difference
 * with the proceeds is the realised gain or loss.
 */
export function replay(transactions: Transaction[]): Ledger {
  const map = new Map<string, Position>()
  const realised: Record<string, Realised> = {}
  let shortfall: Transaction | null = null
  for (const tx of [...transactions].sort((a, b) => a.at - b.at)) {
    const key = tx.pool + '|' + tx.productId
    let p = map.get(key)
    if (!p) map.set(key, (p = { productId: tx.productId, pool: tx.pool, qty: 0, cost: 0 }))
    if (tx.type === 'buy') {
      p.qty = roundQty(p.qty + tx.qty)
      p.cost += Math.round(tx.qty * tx.unitPrice)
      continue
    }
    if (tx.qty > p.qty) { shortfall ??= tx; continue }
    const cost = tx.qty === p.qty ? p.cost : Math.round((p.cost / p.qty) * tx.qty)
    const proceeds = Math.round(tx.qty * tx.unitPrice)
    p.qty = roundQty(p.qty - tx.qty)
    p.cost -= cost
    realised[tx.id] = { proceeds, cost, gain: proceeds - cost }
  }
  return { positions: [...map.values()].filter((p) => p.qty > 0), realised, shortfall }
}

/** Price level of a metal on a day; days outside the history use its nearest end. */
export function indexAt(index: PriceIndex, metal: Metal, t: number) {
  const s = index[metal]
  const daysBack = Math.round((index.lastDay - startOfDay(t)) / DAY)
  return s[Math.min(s.length - 1, Math.max(0, s.length - 1 - daysBack))]
}

/** Buyback price at a moment: the last admin change before it, else the history. */
export function buybackAt(db: Pick<DB, 'priceChanges' | 'index'>, product: Product, t: number) {
  let last: { at: number; buyback: number } | null = null
  for (const c of db.priceChanges)
    if (c.productId === product.id && c.at <= t && (!last || c.at >= last.at)) last = c
  return last ? last.buyback : product.baseBuyback * indexAt(db.index, product.metal, t)
}

export interface Holding extends Position {
  product: Product
  grams: number
  value: number
  gain: number
  gainPct: number
}
export interface Portfolio {
  holdings: Holding[]
  goldGrams: number
  silverGrams: number
  cost: number
  value: number
  gain: number
  gainPct: number
  realisedGain: number
  realised: Record<string, Realised>
}

const pct = (gain: number, cost: number) => (cost > 0 ? (gain / cost) * 100 : 0)

export function portfolio(db: DB, customerId: string): Portfolio {
  const byId = new Map(db.products.map((p) => [p.id, p]))
  const ledger = replay(db.transactions.filter((t) => t.customerId === customerId))
  const holdings = ledger.positions.flatMap((pos): Holding[] => {
    const product = byId.get(pos.productId)
    if (!product) return []
    const value = Math.round(pos.qty * product.buyback)
    const gain = value - pos.cost
    return [{ ...pos, product, grams: roundQty(pos.qty * product.grams), value, gain, gainPct: pct(gain, pos.cost) }]
  }).sort((a, b) => b.value - a.value)
  const sum = (f: (h: Holding) => number) => holdings.reduce((n, h) => n + f(h), 0)
  const cost = sum((h) => h.cost)
  const value = sum((h) => h.value)
  return {
    holdings, cost, value,
    goldGrams: roundQty(sum((h) => (h.product.metal === 'gold' ? h.grams : 0))),
    silverGrams: roundQty(sum((h) => (h.product.metal === 'silver' ? h.grams : 0))),
    gain: value - cost,
    gainPct: pct(value - cost, cost),
    realisedGain: Object.values(ledger.realised).reduce((n, r) => n + r.gain, 0),
    realised: ledger.realised,
  }
}

export interface HistoryPoint { at: number; value: number; cost: number }

/** What the portfolio was worth at the end of each of the last `days` days. The last point is now. */
export function portfolioHistory(db: DB, customerId: string, days: number, now: number): HistoryPoint[] {
  const byId = new Map(db.products.map((p) => [p.id, p]))
  const txs = db.transactions.filter((t) => t.customerId === customerId)
  return Array.from({ length: days }, (_, i) => {
    const today = i === days - 1
    const at = today ? now : endOfDay(addDays(now, i - days + 1))
    const { positions } = replay(txs.filter((t) => t.at <= at))
    let value = 0, cost = 0
    for (const p of positions) {
      const product = byId.get(p.productId)
      if (!product) continue
      value += p.qty * (today ? product.buyback : buybackAt(db, product, at))
      cost += p.cost
    }
    return { at, value: Math.round(value), cost }
  })
}

export function priceHistory(db: DB, product: Product, days: number, now: number) {
  return Array.from({ length: days }, (_, i) => {
    const today = i === days - 1
    const at = today ? now : endOfDay(addDays(now, i - days + 1))
    return { at, value: Math.round(today ? product.buyback : buybackAt(db, product, at)) }
  })
}

/**
 * A customer sells to the shop. Official stock goes first; anything beyond it
 * comes out of gold they recorded from elsewhere. null = they don't have enough.
 */
export function splitBuyback(txs: Transaction[], productId: string, qty: number): { pool: Pool; qty: number }[] | null {
  const { positions } = replay(txs)
  const have = (pool: Pool) => positions.find((p) => p.productId === productId && p.pool === pool)?.qty ?? 0
  const official = Math.min(qty, have('nathan'))
  const outside = roundQty(qty - official)
  if (outside > have('manual')) return null
  return [{ pool: 'nathan' as const, qty: official }, { pool: 'manual' as const, qty: outside }].filter((x) => x.qty > 0)
}

/** 0812-3456, +62 812 3456 and 62812... are the same phone. null if it isn't an Indonesian mobile. */
export function normalisePhone(input: string): string | null {
  let d = input.replace(/\D/g, '')
  if (d.startsWith('0')) d = '62' + d.slice(1)
  else if (d.startsWith('8')) d = '62' + d
  return /^628\d{7,11}$/.test(d) ? d : null
}

/** Accepts "1,5", "1.5" and "2.500.000". Returns NaN when it isn't a number. */
export function parseNumber(input: string): number {
  const s = input.replace(/rp|\s/gi, '')
  if (!s) return NaN
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.'))
  return /^\d+([.,]\d+)?$/.test(s) ? Number(s.replace(',', '.')) : NaN
}
