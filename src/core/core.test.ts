import { beforeEach, describe, expect, it } from 'vitest'
import type { Gateway } from './gateway'
import { createLocalGateway, memoryStore } from './localGateway'
import { DAY, normalisePhone, parseNumber, portfolio, portfolioHistory, replay, splitBuyback } from './money'
import type { Transaction } from './types'

const NOW = new Date(2026, 11, 27, 14).getTime()
const t = (o: Partial<Transaction>): Transaction => ({
  id: 'x', customerId: 'c', productId: 'antam-1', type: 'buy', qty: 1, unitPrice: 100, at: 1, pool: 'nathan', channel: 'pos', ...o,
})

describe('replay', () => {
  it('uses average cost and records the realised gain', () => {
    const l = replay([t({ id: 'a', unitPrice: 100 }), t({ id: 'b', unitPrice: 200, at: 2 }), t({ id: 's', type: 'sell', unitPrice: 180, at: 3 })])
    expect(l.positions).toEqual([{ productId: 'antam-1', pool: 'nathan', qty: 1, cost: 150 }])
    expect(l.realised.s).toEqual({ proceeds: 180, cost: 150, gain: 30 })
  })
  it('records a realised loss and leaves no cost behind when everything is sold', () => {
    const l = replay([t({ qty: 3, unitPrice: 33.4 }), t({ id: 's1', type: 'sell', qty: 1, unitPrice: 20, at: 2 }), t({ id: 's2', type: 'sell', qty: 2, unitPrice: 20, at: 3 })])
    expect(l.positions).toEqual([])
    expect(l.realised.s1.cost + l.realised.s2.cost).toBe(100)
    expect(l.realised.s1.gain).toBeLessThan(0)
  })
  it('keeps official and outside gold apart', () => {
    const l = replay([t({}), t({ pool: 'manual', unitPrice: 50 }), t({ id: 's', type: 'sell', pool: 'manual', unitPrice: 60, at: 2 })])
    expect(l.positions).toEqual([{ productId: 'antam-1', pool: 'nathan', qty: 1, cost: 100 }])
    expect(l.realised.s.gain).toBe(10)
  })
  it('flags selling before owning, whatever order the records arrive in', () => {
    expect(replay([t({ at: 5 }), t({ id: 's', type: 'sell', at: 2 })]).shortfall?.id).toBe('s')
    expect(replay([t({ id: 's', type: 'sell', at: 5 }), t({ at: 2 })]).shortfall).toBeNull()
  })
  it('handles fractional grams', () => {
    expect(replay([t({ qty: 0.1 }), t({ qty: 0.2 }), t({ type: 'sell', qty: 0.3, at: 2 })]).positions).toEqual([])
  })
})

it('takes official stock first on a buyback', () => {
  const txs = [t({ qty: 2 }), t({ qty: 1, pool: 'manual' })]
  expect(splitBuyback(txs, 'antam-1', 3)).toEqual([{ pool: 'nathan', qty: 2 }, { pool: 'manual', qty: 1 }])
  expect(splitBuyback(txs, 'antam-1', 1)).toEqual([{ pool: 'nathan', qty: 1 }])
  expect(splitBuyback(txs, 'antam-1', 4)).toBeNull()
})

it('reads phones and numbers the way people type them', () => {
  for (const p of ['0812-0000-0001', '+62 812 0000 0001', '6281200000001', '81200000001']) expect(normalisePhone(p)).toBe('6281200000001')
  expect(normalisePhone('NG-0001')).toBeNull()
  expect(parseNumber('Rp 2.500.000')).toBe(2_500_000)
  expect(parseNumber('1,5')).toBe(1.5)
  expect(parseNumber('1.5')).toBe(1.5)
  expect(parseNumber('abc')).toBeNaN()
  expect(parseNumber('')).toBeNaN()
})

describe('the demo flows', () => {
  let g: Gateway
  beforeEach(() => { g = createLocalGateway(memoryStore(), () => NOW) })
  const pf = (id: string) => portfolio(g.snapshot(), id)

  it('puts a POS sale in the right account by phone or member ID', async () => {
    const before = pf('c1')
    await g.recordSale({ phoneOrMember: '0812 0000 0001', productId: 'antam-10', qty: 1 })
    await g.recordSale({ phoneOrMember: 'ng-0001', productId: 'antam-10', qty: 1 })
    expect(pf('c1').goldGrams).toBe(before.goldGrams + 20)
    expect(pf('c2').goldGrams).toBe(3)
  })
  it('keeps a sale to an unknown phone until that person signs in', async () => {
    await g.recordSale({ phoneOrMember: '0813 9999 8888', name: 'Budi', productId: 'ubs-1', qty: 1 })
    const r = await g.signIn('+62 813 9999 8888')
    expect(r.ok && pf(r.value.id).goldGrams).toBe(1)
  })
  it('revalues only the matching product, and leaves past days alone', async () => {
    const before = pf('c1')
    const oldHistory = portfolioHistory(g.snapshot(), 'c1', 30, NOW)
    const p = g.snapshot().products.find((x) => x.id === 'antam-5')!
    await g.setBuyback([{ productId: 'antam-5', buyback: p.buyback + 100_000 }])
    expect(pf('c1').value).toBe(before.value + 200_000)
    expect(pf('c1').cost).toBe(before.cost)
    const history = portfolioHistory(g.snapshot(), 'c1', 30, NOW)
    expect(history.slice(0, -1)).toEqual(oldHistory.slice(0, -1))
    expect(history.at(-1)!.value).toBe(pf('c1').value)
  })
  it('lowers holdings and books the gain on a buyback, and refuses overselling', async () => {
    const before = pf('c1')
    const h = before.holdings.find((x) => x.productId === 'antam-5')!
    expect((await g.recordBuyback({ phoneOrMember: 'NG-0001', productId: 'antam-5', qty: 1 })).ok).toBe(true)
    const after = pf('c1')
    expect(after.goldGrams).toBe(before.goldGrams - 5)
    expect(after.realisedGain - before.realisedGain).toBe(h.product.buyback - Math.round(h.cost / 2))
    expect((await g.recordBuyback({ phoneOrMember: 'NG-0001', productId: 'antam-5', qty: 9 })).ok).toBe(false)
    expect(pf('c1')).toEqual(after)
  })
  it('protects official records and refuses deletions that would break history', async () => {
    const official = g.snapshot().transactions.find((x) => x.channel === 'pos')!
    expect((await g.deleteManual(official.id)).ok).toBe(false)
    const base = { customerId: 'c3', productId: 'antam-1', qty: 1, unitPrice: 1_000_000 }
    expect((await g.addManual({ ...base, type: 'sell', at: NOW })).ok).toBe(false)
    expect((await g.addManual({ ...base, type: 'buy', at: NOW - 5 * DAY })).ok).toBe(true)
    expect((await g.addManual({ ...base, type: 'sell', at: NOW - DAY })).ok).toBe(true)
    const [buy, sell] = g.snapshot().transactions.slice(-2)
    expect((await g.deleteManual(buy.id)).ok).toBe(false)
    expect((await g.deleteManual(sell.id)).ok).toBe(true)
    expect((await g.deleteManual(buy.id)).ok).toBe(true)
  })
  it('refuses bad quantities', async () => {
    for (const qty of [0, -1, NaN, 1.5]) expect((await g.recordSale({ phoneOrMember: 'NG-0001', productId: 'ubs-1', qty })).ok).toBe(false)
  })
  it('starts again when stored data is damaged', () => {
    const s = memoryStore()
    s.setItem('nathan-demo-v1', '{oops')
    expect(createLocalGateway(s, () => NOW).snapshot().customers).toHaveLength(3)
  })
})
