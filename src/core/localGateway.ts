/** Demo gateway: everything lives in this browser. Other tabs hear about changes through the storage event. */
import type { Gateway, Result } from './gateway'
import { normalisePhone, replay, splitBuyback } from './money'
import { seed } from './seed'
import type { Customer, DB, Transaction } from './types'

const DATA = 'nathan-demo-v1'
const SESSION = 'nathan-demo-session'

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function memoryStore(): Store {
  const m = new Map<string, string>()
  return { getItem: (key) => m.get(key) ?? null, setItem: (key, v) => void m.set(key, v), removeItem: (key) => void m.delete(key) }
}

function browserStore(): Store {
  try {
    localStorage.setItem('nathan-demo-test', '1')
    localStorage.removeItem('nathan-demo-test')
    return localStorage
  } catch { return memoryStore() }
}

const ok = <T,>(value: T): Result<T> => ({ ok: true, value })
const fail = (error: string): Result<never> => ({ ok: false, error })

export function createLocalGateway(store: Store = browserStore(), now: () => number = Date.now): Gateway {
  const listeners = new Set<() => void>()
  let raw: string | null = null
  let cache: DB
  let session = store.getItem(SESSION)

  /** Always re-read before use, so a second tab can't overwrite the first one's work. */
  function read(): DB {
    const s = store.getItem(DATA)
    if (s !== null && s === raw) return cache
    if (s !== null) try {
      const parsed = JSON.parse(s) as DB
      if (Array.isArray(parsed.products) && Array.isArray(parsed.transactions)) { raw = s; return (cache = parsed) }
    } catch { /* damaged data: start again below */ }
    return write(seed(now()))
  }
  function write(db: DB) {
    raw = JSON.stringify(db)
    store.setItem(DATA, raw)
    return (cache = db)
  }
  const emit = () => listeners.forEach((l) => l())
  const commit = (patch: Partial<DB>) => { write({ ...read(), ...patch }); emit() }
  const setSession = (id: string | null) => {
    session = id
    if (id) store.setItem(SESSION, id); else store.removeItem(SESSION)
    emit()
  }

  const find = (db: DB, input: string): Customer | undefined => {
    const member = input.trim().toUpperCase()
    const phone = normalisePhone(input)
    return db.customers.find((c) => c.memberId === member || c.phone === phone)
  }
  const newCustomer = (db: DB, name: string, phone: string): Customer => ({
    id: crypto.randomUUID(), name, phone, goal: null,
    memberId: 'NG-' + String(Math.max(0, ...db.customers.map((c) => Number(c.memberId.slice(3)) || 0)) + 1).padStart(4, '0'),
  })
  const qtyError = (db: DB, productId: string, qty: number) => {
    const p = db.products.find((x) => x.id === productId)
    if (!p) return 'Produk tidak ditemukan.'
    if (!(qty > 0)) return 'Isi jumlah lebih dari 0.'
    if (!p.karat && !Number.isInteger(qty)) return 'Jumlah batangan harus bilangan bulat.'
    return null
  }
  const receipt = () => 'NG-' + String(now()).slice(-6)

  read()
  if (typeof window !== 'undefined')
    window.addEventListener('storage', (e) => {
      if (e.key === null || e.key === DATA || e.key === SESSION) { session = store.getItem(SESSION); emit() }
    })

  return {
    snapshot: read,
    subscribe(l) { listeners.add(l); return () => void listeners.delete(l) },

    async recordSale({ phoneOrMember, name, productId, qty }) {
      const db = read()
      const bad = qtyError(db, productId, qty)
      if (bad) return fail(bad)
      const product = db.products.find((p) => p.id === productId)!
      if (product.sell === null) return fail('Produk ini tidak dijual di toko.')
      let customer = find(db, phoneOrMember)
      let customers = db.customers
      if (!customer) {
        const phone = normalisePhone(phoneOrMember)
        if (!phone) return fail('Nomor HP atau ID membership tidak dikenali.')
        customer = newCustomer(db, name?.trim() || 'Pelanggan baru', phone)
        customers = [...customers, customer]
      }
      const tx: Transaction = {
        id: crypto.randomUUID(), customerId: customer.id, productId, type: 'buy', qty,
        unitPrice: product.sell, at: now(), pool: 'nathan', channel: 'pos', receipt: receipt(),
      }
      commit({ customers, transactions: [...db.transactions, tx] })
      return ok(customer)
    },

    async recordBuyback({ phoneOrMember, productId, qty }) {
      const db = read()
      const bad = qtyError(db, productId, qty)
      if (bad) return fail(bad)
      const customer = find(db, phoneOrMember)
      if (!customer) return fail('Pelanggan tidak ditemukan.')
      const parts = splitBuyback(db.transactions.filter((t) => t.customerId === customer.id), productId, qty)
      if (!parts) return fail('Jumlahnya melebihi emas yang tercatat milik pelanggan ini.')
      const product = db.products.find((p) => p.id === productId)!
      const no = receipt()
      const txs = parts.map((part): Transaction => ({
        id: crypto.randomUUID(), customerId: customer.id, productId, type: 'sell', qty: part.qty,
        unitPrice: product.buyback, at: now(), pool: part.pool, channel: 'pos', receipt: no,
      }))
      commit({ transactions: [...db.transactions, ...txs] })
      return ok(customer)
    },

    async setBuyback(changes) {
      const db = read()
      if (changes.some((c) => !(c.buyback > 0) || !Number.isFinite(c.buyback))) return fail('Harga harus lebih dari 0.')
      const next = new Map(changes.map((c) => [c.productId, Math.round(c.buyback)]))
      const at = now()
      commit({
        products: db.products.map((p) => (next.has(p.id) ? { ...p, buyback: next.get(p.id)! } : p)),
        priceChanges: [...db.priceChanges, ...[...next].map(([productId, buyback]) => ({ productId, buyback, at }))],
        pricesUpdatedAt: at,
      })
      return ok(null)
    },

    sessionCustomerId: () => (session && read().customers.some((c) => c.id === session) ? session : null),
    async signIn(input) {
      const customer = find(read(), input)
      if (!customer) return fail('Nomor atau ID ini belum terdaftar.')
      setSession(customer.id)
      return ok(customer)
    },
    async register(name, phoneInput) {
      const db = read()
      const phone = normalisePhone(phoneInput)
      if (!phone) return fail('Nomor HP belum benar. Contoh: 0812 3456 7890.')
      if (!name.trim()) return fail('Isi nama kamu dulu.')
      if (find(db, phone)) return fail('Nomor ini sudah terdaftar. Langsung masuk saja.')
      const customer = newCustomer(db, name.trim(), phone)
      commit({ customers: [...db.customers, customer] })
      setSession(customer.id)
      return ok(customer)
    },
    async signOut() { setSession(null) },

    async addManual(input) {
      const db = read()
      const bad = qtyError(db, input.productId, input.qty)
      if (bad) return fail(bad)
      if (!(input.unitPrice >= 0)) return fail('Isi harganya dulu.')
      if (input.at > now()) return fail('Tanggalnya belum terjadi.')
      const tx: Transaction = { ...input, id: crypto.randomUUID(), pool: 'manual', channel: 'customer' }
      const all = [...db.transactions, tx]
      if (replay(all.filter((t) => t.customerId === input.customerId)).shortfall)
        return fail('Pada tanggal itu, emas yang tercatat belum sebanyak ini.')
      commit({ transactions: all })
      return ok(null)
    },
    async deleteManual(id) {
      const db = read()
      const tx = db.transactions.find((t) => t.id === id)
      if (!tx || tx.channel !== 'customer') return fail('Transaksi resmi Nathan Gold tidak bisa dihapus.')
      const rest = db.transactions.filter((t) => t.id !== id)
      if (replay(rest.filter((t) => t.customerId === tx.customerId)).shortfall)
        return fail('Sebagian emas ini sudah tercatat terjual. Hapus catatan penjualannya dulu.')
      commit({ transactions: rest })
      return ok(null)
    },
    async setGoal(customerId, goal) {
      if (goal && !(goal.grams > 0)) return fail('Isi target lebih dari 0 gram.')
      commit({ customers: read().customers.map((c) => (c.id === customerId ? { ...c, goal } : c)) })
      return ok(null)
    },
    async reset() { write(seed(now())); setSession(null) },
  }
}
