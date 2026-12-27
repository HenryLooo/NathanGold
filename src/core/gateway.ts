/**
 * The only door to data. Screens use this interface and nothing else, so moving
 * to Supabase or Firebase means writing one more file that implements it:
 * reads arrive through subscribe() (Realtime / onSnapshot), writes are async.
 *
 * recordSale, recordBuyback and setBuyback play the POS in tests. In production
 * the POS writes those itself and the website only reads the result.
 */
import type { Customer, DB, Goal } from './types'

export type Result<T = null> = { ok: true; value: T } | { ok: false; error: string }

export interface NewManual {
  customerId: string
  type: 'buy' | 'sell'
  productId: string
  qty: number
  unitPrice: number
  at: number
  note?: string
}

export interface Gateway {
  snapshot(): DB
  subscribe(listener: () => void): () => void

  // POS side
  recordSale(input: { phoneOrMember: string; name?: string; productId: string; qty: number }): Promise<Result<Customer>>
  recordBuyback(input: { phoneOrMember: string; productId: string; qty: number }): Promise<Result<Customer>>
  setBuyback(changes: { productId: string; buyback: number }[]): Promise<Result>

  // Customer side
  sessionCustomerId(): string | null
  signIn(phoneOrMember: string): Promise<Result<Customer>>
  register(name: string, phone: string): Promise<Result<Customer>>
  signOut(): Promise<void>
  addManual(input: NewManual): Promise<Result>
  deleteManual(transactionId: string): Promise<Result>
  setGoal(customerId: string, goal: Goal | null): Promise<Result>

  // Demo only
  reset(): Promise<void>
}
