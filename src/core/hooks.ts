import { useMemo, useState, useSyncExternalStore } from 'react'
import { createLocalGateway } from './localGateway'
import { priceHistory } from './money'
import type { Product } from './types'

/** Swap this one line for the Supabase or Firebase gateway. */
export const gateway = createLocalGateway()

export const useDB = () => useSyncExternalStore(gateway.subscribe, gateway.snapshot)
export function useCustomer() {
  const id = useSyncExternalStore(gateway.subscribe, gateway.sessionCustomerId)
  const db = useDB()
  return db.customers.find((c) => c.id === id) ?? null
}

export const REFERENCE_ID = 'perhiasan-24'
export const JEWELLERY = 'Perhiasan'

/** Everything a landing page shows about prices. `days` drives the chart. */
export function useMarket(days = 30) {
  const db = useDB()
  return useMemo(() => {
    const now = Date.now()
    const reference = db.products.find((p) => p.id === REFERENCE_ID)!
    const series = priceHistory(db, reference, days, now)
    const [yesterday, today] = priceHistory(db, reference, 2, now).map((p) => p.value)
    const values = series.map((p) => p.value)
    const bars = db.products.filter((p) => !p.karat)
    return {
      /** Buyback of 24K gold, rupiah per gram. The headline number. */
      perGram: today,
      change: today - yesterday,
      changePct: ((today - yesterday) / yesterday) * 100,
      series,
      high: Math.max(...values),
      low: Math.min(...values),
      periodPct: ((values[values.length - 1] - values[0]) / values[0]) * 100,
      updatedAt: db.pricesUpdatedAt,
      bars,
      barBrands: [...new Set(bars.map((p) => p.brand))],
      /** Jewellery, highest karat first. `buyback` is per gram. */
      karats: db.products.filter((p) => p.karat).sort((a, b) => b.karat! - a.karat!),
    }
  }, [db, days])
}

export type CalcMode = 'jual' | 'beli'
/**
 * State for the "what is my gold worth" tool.
 * mode 'jual': the customer sells to the shop (buyback price). 'beli': the customer buys from the shop.
 * Bars: brand + grams + qty (pieces). Jewellery: karat + qty (grams, may be fractional).
 */
export function useCalculator(initial: { brand?: string; grams?: number; karat?: number; qty?: number } = {}) {
  const db = useDB()
  const [mode, setMode] = useState<CalcMode>('jual')
  const [brandState, setBrand] = useState(initial.brand ?? 'Antam')
  const [gramsState, setGrams] = useState(initial.grams ?? 5)
  const [karat, setKarat] = useState(initial.karat ?? 17)
  const [qty, setQty] = useState(initial.qty ?? 1)
  // The shop doesn't sell jewellery, so buying falls back to the first bar brand.
  const brands = [...new Set(db.products.filter((p) => mode === 'jual' || p.sell !== null).map((p) => p.brand))]
  const brand = brands.includes(brandState) ? brandState : brands[0]
  const isJewellery = brand === JEWELLERY
  const options = db.products.filter((p) => p.brand === brand)
  const product: Product =
    (isJewellery ? options.find((p) => p.karat === karat) : options.find((p) => p.grams === gramsState)) ?? options[0]
  const unit = (mode === 'jual' ? product.buyback : product.sell) ?? 0
  const validQty = Number.isFinite(qty) && qty > 0
  return {
    mode, setMode, brand, setBrand, brands, isJewellery,
    grams: product.grams, setGrams, weights: options.map((p) => p.grams),
    karat: product.karat ?? karat, setKarat, karats: options.flatMap((p) => p.karat ?? []),
    qty, setQty, product, unit, validQty,
    total: validQty ? Math.round(unit * qty) : 0,
    totalGrams: validQty ? qty * product.grams : 0,
  }
}
