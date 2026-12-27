/** Invented demo data. None of these prices, people or purchases are real. */
import { DAY, startOfDay } from './money'
import type { DB, Product, Transaction } from './types'

const k = (n: number) => Math.round(n / 1000) * 1000

function products(): Product[] {
  const out: Product[] = []
  const add = (p: Omit<Product, 'baseBuyback'>) => out.push({ ...p, baseBuyback: p.buyback })
  // [grams, extra charge per gram when the shop sells, buyback share of the reference]
  const gold: [number, number, number][] = [
    [0.5, 0.075, 0.965], [1, 0.045, 0.985], [2, 0.034, 0.99], [3, 0.03, 0.992], [5, 0.024, 0.995],
    [10, 0.018, 1], [25, 0.014, 1], [50, 0.011, 1], [100, 0.009, 1],
  ]
  for (const [brand, slug, sell, buyback] of [
    ['Antam', 'antam', 2_340_000, 2_190_000],
    ['UBS', 'ubs', 2_215_000, 2_125_000],
    ['Galeri 24', 'galeri24', 2_245_000, 2_150_000],
  ] as const)
    for (const [g, extra, share] of gold)
      add({ id: `${slug}-${g}`, metal: 'gold', brand, grams: g, sell: k(sell * g * (1 + extra)), buyback: k(buyback * g * share) })
  for (const [brand, slug, sell, buyback] of [
    ['Antam Silver', 'antamsilver', 44_000, 35_500],
    ['Eurosilver', 'eurosilver', 41_000, 34_000],
  ] as const)
    for (const [g, extra] of [[25, 0.08], [50, 0.05], [100, 0.03], [250, 0.015], [500, 0]])
      add({ id: `${slug}-${g}`, metal: 'silver', brand, grams: g, sell: k(sell * g * (1 + extra)), buyback: k(buyback * g) })
  for (const kt of [6, 8, 9, 10, 14, 16, 17, 18, 20, 21, 22, 23, 24])
    add({ id: `perhiasan-${kt}`, metal: 'gold', brand: 'Perhiasan', grams: 1, karat: kt, sell: null, buyback: k(2_080_000 * (kt / 24) * (kt === 24 ? 1 : 0.975)) })
  return out
}

const HISTORY_DAYS = 400
function series(start: number, wobble: number, seed: number) {
  let r = seed
  const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647) - 0.5
  let noise = 0
  const raw = Array.from({ length: HISTORY_DAYS }, (_, i) => {
    const t = i / (HISTORY_DAYS - 1)
    noise = noise * 0.93 + rand() * wobble
    return start + (1 - start) * t + Math.sin(t * 17) * wobble * 1.6 + noise
  })
  const last = raw[raw.length - 1]
  return raw.map((v) => Math.round((v / last) * 1e5) / 1e5)
}

export function seed(now: number): DB {
  const ps = products()
  const index = { lastDay: startOfDay(now), gold: series(0.74, 0.011, 4211), silver: series(0.66, 0.02, 977) }
  const at = (daysAgo: number) => startOfDay(now) - daysAgo * DAY + 11 * 3_600_000
  let n = 0
  const tx = (customerId: string, type: 'buy' | 'sell', productId: string, qty: number, daysAgo: number, extra: Partial<Transaction> = {}): Transaction => {
    const p = ps.find((x) => x.id === productId)!
    const level = index[p.metal][HISTORY_DAYS - 1 - daysAgo]
    const pool = extra.pool ?? 'nathan'
    n++
    return {
      id: `seed-${n}`, customerId, productId, type, qty, at: at(daysAgo), pool,
      unitPrice: k((type === 'buy' ? p.sell ?? p.buyback * 1.12 : p.buyback) * level),
      channel: pool === 'nathan' ? 'pos' : 'customer',
      receipt: pool === 'nathan' ? `NG-${String(1040 + n * 7)}` : undefined,
      ...extra,
    }
  }
  return {
    products: ps,
    customers: [
      { id: 'c1', name: 'Ayu Contoh', phone: '6281200000001', memberId: 'NG-0001', goal: { grams: 50, by: at(-400) } },
      { id: 'c2', name: 'Dimas Contoh', phone: '6281200000002', memberId: 'NG-0002', goal: { grams: 10, by: at(-250) } },
      { id: 'c3', name: 'Sari Contoh', phone: '6281200000003', memberId: 'NG-0003', goal: null },
    ],
    transactions: [
      tx('c1', 'buy', 'antam-5', 1, 352),
      tx('c1', 'buy', 'perhiasan-17', 6.5, 330, { pool: 'manual', note: 'Kalung dari Mama' }),
      tx('c1', 'buy', 'antam-5', 1, 268),
      tx('c1', 'buy', 'ubs-2', 3, 214),
      tx('c1', 'buy', 'antamsilver-100', 2, 171),
      tx('c1', 'buy', 'galeri24-10', 1, 118),
      tx('c1', 'sell', 'ubs-2', 1, 63),
      tx('c1', 'buy', 'antam-1', 2, 34),
      tx('c1', 'buy', 'ubs-1', 1, 6),
      tx('c2', 'buy', 'antam-1', 1, 90),
      tx('c2', 'buy', 'galeri24-2', 1, 41),
    ],
    priceChanges: [],
    index,
    pricesUpdatedAt: now,
  }
}
