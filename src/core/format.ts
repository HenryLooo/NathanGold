const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })
const gf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 })
const pf = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const sf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
const MINUS = '\u2212'

export const rp = (n: number) => (n < 0 ? MINUS : '') + 'Rp\u00a0' + nf.format(Math.abs(n))
export const rpSigned = (n: number) => (n > 0 ? '+' : '') + rp(n)
/** Rp 2,15 jt */
export function rpShort(n: number) {
  const a = Math.abs(n), s = n < 0 ? MINUS : ''
  if (a >= 1e9) return `${s}Rp\u00a0${sf.format(a / 1e9)}\u00a0M`
  if (a >= 1e6) return `${s}Rp\u00a0${sf.format(a / 1e6)}\u00a0jt`
  if (a >= 1e3) return `${s}Rp\u00a0${sf.format(a / 1e3)}\u00a0rb`
  return rp(n)
}
export const num = (n: number) => nf.format(n)
export const gram = (n: number) => gf.format(n) + '\u00a0gram'
export const pctSigned = (n: number) => (n > 0.049 ? '+' : n < -0.049 ? MINUS : '') + pf.format(Math.abs(n)) + '%'
export const date = (t: number) => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
export const dateShort = (t: number) => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
export const time = (t: number) => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
export const phone = (p: string) => ('0' + p.slice(2)).replace(/(\d{4})(\d{4})(\d+)/, '$1-$2-$3')
