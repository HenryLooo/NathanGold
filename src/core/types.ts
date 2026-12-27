export type Metal = 'gold' | 'silver'
/** Where a piece of gold came from. Official and outside gold are never mixed. */
export type Pool = 'nathan' | 'manual'

export interface Product {
  id: string
  metal: Metal
  /** 'Antam', 'UBS', 'Galeri 24', 'Perhiasan', ... */
  brand: string
  /** Bars: weight of one bar. Jewellery: 1, so quantity is simply grams. */
  grams: number
  karat?: number
  /** Price the shop sells one unit for. null = the shop does not sell it. */
  sell: number | null
  /** Price the shop pays for one unit, right now. */
  buyback: number
  /** Buyback price on the day the price history was made. Past days scale from it. */
  baseBuyback: number
}

export interface PriceChange { productId: string; at: number; buyback: number }

export interface Goal { grams: number; by: number }

export interface Customer {
  id: string
  name: string
  /** Normalised: 628... */
  phone: string
  memberId: string
  goal: Goal | null
}

export interface Transaction {
  id: string
  customerId: string
  productId: string
  /** From the customer's side: 'buy' adds gold, 'sell' takes it away. */
  type: 'buy' | 'sell'
  qty: number
  /** Rupiah per unit. */
  unitPrice: number
  at: number
  /** Which stock it touches. */
  pool: Pool
  /** Who wrote it down. Customers can only delete what they wrote themselves. */
  channel: 'pos' | 'customer'
  receipt?: string
  note?: string
}

/** Price level per day compared with the last day (= 1). */
export interface PriceIndex { lastDay: number; gold: number[]; silver: number[] }

export interface DB {
  products: Product[]
  customers: Customer[]
  transactions: Transaction[]
  priceChanges: PriceChange[]
  index: PriceIndex
  pricesUpdatedAt: number
}
