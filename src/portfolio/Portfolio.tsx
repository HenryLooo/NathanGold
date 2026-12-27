import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { date, dateShort, gram, pctSigned, phone as phoneText, rp, rpShort, rpSigned, time } from '../core/format'
import { gateway, useCustomer, useDB } from '../core/hooks'
import { normalisePhone, portfolio, portfolioHistory, type Holding, type Portfolio as Data } from '../core/money'
import type { Customer, Transaction } from '../core/types'
import { DateField, Dialog, LineChart, NumberField, Segmented, TextField } from '../ui'
import { Logo } from '../ui/Logo'
import { productName, qtyText, useProductPicker } from './shared'
import './portfolio.css'

export default function PortfolioPage() {
  const customer = useCustomer()
  return <div className="p-root">{customer ? <Account key={customer.id} customer={customer} /> : <SignIn />}</div>
}

function SignIn() {
  const db = useDB()
  const [who, setWho] = useState('')
  const [name, setName] = useState('')
  const [isNew, setIsNew] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (isNew) {
      const r = await gateway.register(name, who)
      if (!r.ok) setError(r.error)
      return
    }
    const r = await gateway.signIn(who)
    if (r.ok) return
    if (normalisePhone(who)) setIsNew(true)
    else setError('Masukkan nomor HP seperti 0812 3456 7890, atau ID seperti NG-0001.')
  }
  return (
    <main className="p-signin">
      <section className="p-signin-brand">
        <Logo height={56} />
        <h1>Emasmu, tercatat rapi.</h1>
        <p>Setiap pembelian di Nathan masuk ke sini sendiri. Nilainya ikut harga buyback terbaru.</p>
      </section>
      <section className="p-signin-form">
        <form onSubmit={submit} noValidate>
          <h2>{isNew ? 'Nomor ini belum terdaftar' : 'Masuk ke portofolio'}</h2>
          {isNew && <p>Isi nama kamu untuk membuat akun dengan nomor {who}.</p>}
          {isNew
            ? <TextField key="name" label="Nama" value={name} onChange={setName} error={error} />
            : <TextField key="who" label="Nomor HP atau ID membership" value={who} onChange={setWho} error={error} inputMode="text" />}
          <button className="p-btn" type="submit">{isNew ? 'Buat akun' : 'Masuk'}</button>
          {isNew && <button className="p-link" type="button" onClick={() => { setIsNew(false); setError('') }}>Ganti nomor</button>}
        </form>
        <div className="p-demo">
          <p><b>Demo:</b> belum ada verifikasi. Di versi asli, kode masuk dikirim ke WhatsApp. Coba akun contoh:</p>
          <div>{db.customers.slice(0, 3).map((c) => (
            <button key={c.id} type="button" onClick={() => gateway.signIn(c.memberId)}><b>{c.name}</b><span>{phoneText(c.phone)}</span></button>
          ))}</div>
        </div>
      </section>
    </main>
  )
}

const RANGES = [{ value: 30, label: '30 hari' }, { value: 90, label: '3 bulan' }, { value: 365, label: '1 tahun' }]
const tone = (n: number) => (n > 0 ? 'p-up' : n < 0 ? 'p-down' : '')

function Account({ customer }: { customer: Customer }) {
  const db = useDB()
  const data = useMemo(() => portfolio(db, customer.id), [db, customer.id])
  const txs = useMemo(() => db.transactions.filter((t) => t.customerId === customer.id).sort((a, b) => b.at - a.at), [db, customer.id])
  const [days, setDays] = useState(90)
  const history = useMemo(() => portfolioHistory(db, customer.id, days, Date.now()), [db, customer.id, days])
  const [dialog, setDialog] = useState<'manual' | 'goal' | null>(null)
  const news = useNews(data, txs)

  return (
    <>
      <header className="p-top">
        <Link to="/" aria-label="Nathan Gold Silver, ke halaman utama"><Logo height={40} /></Link>
        <div><span>{customer.name}<small>{customer.memberId}</small></span><button type="button" onClick={() => gateway.signOut()}>Keluar</button></div>
      </header>
      <main className="p-main">
        <section className="p-worth" aria-labelledby="worth">
          <div className="p-worth-head">
            <h1 id="worth">Nilai emas dan perakmu</h1>
            <p className="p-total">{rp(data.value)}</p>
            <p className="p-gain">
              <b className={tone(data.gain)}>{rpSigned(data.gain)} ({pctSigned(data.gainPct)})</b>
              <span>{data.gain < 0 ? 'di bawah modal' : 'di atas modal'} {rp(data.cost)}</span>
            </p>
            <p className="p-fresh">Memakai harga buyback {date(db.pricesUpdatedAt)}, {time(db.pricesUpdatedAt)}</p>
          </div>
          <div role="status" aria-live="polite">{news && <p className="p-news" key={news.id}>{news.text}</p>}</div>
          {txs.length > 0 ? (
            <div className="p-chart">
              <div className="p-chart-head">
                <p className="p-legend"><span><i />Nilai buyback</span><span><i className="p-dash" />Modal</span></p>
                <Segmented label="Rentang grafik" value={days} options={RANGES} onChange={setDays} />
              </div>
              <LineChart label="Perkembangan nilai aset" height={250} dates={history.map((h) => h.at)} format={rp} formatAxis={rpShort} formatDate={days > 90 ? date : dateShort}
                series={[{ name: 'Nilai', values: history.map((h) => h.value), color: 'var(--p-line)' }, { name: 'Modal', values: history.map((h) => h.cost), color: 'var(--p-muted)', dashed: true }]} />
            </div>
          ) : (
            <div className="p-empty"><p>Belum ada emas di sini. Pembelian di toko Nathan dengan nomor {phoneText(customer.phone)} akan muncul sendiri.</p></div>
          )}
        </section>

        <aside className="p-side">
          <dl className="p-totals">
            <div><dt>Emas</dt><dd>{gram(data.goldGrams)}</dd></div>
            <div><dt>Perak</dt><dd>{gram(data.silverGrams)}</dd></div>
            <div><dt>Hasil dari yang sudah dijual</dt><dd className={tone(data.realisedGain)}>{rpSigned(data.realisedGain)}</dd></div>
          </dl>
          <GoalBox customer={customer} grams={data.goldGrams} onEdit={() => setDialog('goal')} />
        </aside>

        <section className="p-holdings" aria-labelledby="holdings">
          <div className="p-head"><h2 id="holdings">Yang kamu punya</h2><button type="button" className="p-btn p-btn-quiet" onClick={() => setDialog('manual')}>Catat emas dari luar</button></div>
          <HoldingList title="Dibeli di Nathan" note="Tercatat otomatis dari toko" official items={data.holdings.filter((h) => h.pool === 'nathan')} empty="Belum ada pembelian di toko." />
          <HoldingList title="Dari luar Nathan" note="Kamu catat sendiri, belum dicek toko" items={data.holdings.filter((h) => h.pool === 'manual')} empty="Punya emas dari tempat lain? Catat di sini supaya totalnya lengkap." />
        </section>

        <History txs={txs} data={data} />
      </main>
      {dialog === 'manual' && <ManualDialog customer={customer} data={data} onClose={() => setDialog(null)} />}
      {dialog === 'goal' && <GoalDialog customer={customer} onClose={() => setDialog(null)} />}
    </>
  )
}

/** Says what just changed while the page is open: the live link with the shop. */
function useNews(data: Data, txs: Transaction[]) {
  const db = useDB()
  const before = useRef({ value: data.value, ids: new Set(txs.map((t) => t.id)), prices: db.pricesUpdatedAt })
  const [news, setNews] = useState<{ id: number; text: string } | null>(null)
  useEffect(() => {
    const b = before.current
    const fresh = txs.find((t) => t.channel === 'pos' && !b.ids.has(t.id))
    const diff = data.value - b.value
    if (fresh) {
      const p = db.products.find((x) => x.id === fresh.productId)!
      setNews({ id: Date.now(), text: fresh.type === 'buy' ? `Pembelian baru dari toko: ${productName(p)}, ${qtyText(p, fresh.qty)}.` : `Penjualan ke Nathan tercatat: ${productName(p)}, ${qtyText(p, fresh.qty)}.` })
    } else if (db.pricesUpdatedAt !== b.prices && diff !== 0)
      setNews({ id: Date.now(), text: `Harga buyback baru. Nilai portofoliomu ${diff > 0 ? 'naik' : 'turun'} ${rp(Math.abs(diff))}.` })
    before.current = { value: data.value, ids: new Set(txs.map((t) => t.id)), prices: db.pricesUpdatedAt }
  }, [data.value, txs, db])
  useEffect(() => {
    if (!news) return
    const t = setTimeout(() => setNews(null), 9000)
    return () => clearTimeout(t)
  }, [news])
  return news
}

function HoldingList({ title, note, items, empty, official }: { title: string; note: string; items: Holding[]; empty: string; official?: boolean }) {
  return (
    <div className="p-group" data-official={official || undefined}>
      <h3>{title}<small>{note}</small></h3>
      {items.length === 0 ? <p className="p-none">{empty}</p> : (
        <ul>{items.map((h) => (
          <li key={h.productId}>
            <i className="p-bar" data-metal={h.product.metal} data-ring={!!h.product.karat || undefined} aria-hidden="true" />
            <div className="p-item"><b>{productName(h.product)}</b><span>{qtyText(h.product, h.qty)}{!h.product.karat && `, total ${gram(h.grams)}`}</span></div>
            <div className="p-num"><b>{rp(h.value)}</b><span className={tone(h.gain)}>{rpSigned(h.gain)} ({pctSigned(h.gainPct)})</span></div>
            <p className="p-basis">Modal {rp(h.cost)}. Buyback {rp(h.product.buyback)} per {h.product.karat ? 'gram' : 'keping'}.</p>
          </li>
        ))}</ul>
      )}
    </div>
  )
}

type Filter = 'all' | 'nathan' | 'own'
function History({ txs, data }: { txs: Transaction[]; data: Data }) {
  const db = useDB()
  const [filter, setFilter] = useState<Filter>('all')
  const [confirm, setConfirm] = useState<string | null>(null)
  const [error, setError] = useState<{ id: string; text: string } | null>(null)
  const shown = txs.filter((t) => filter === 'all' || (filter === 'nathan') === (t.channel === 'pos'))
  const remove = async (id: string) => {
    const r = await gateway.deleteManual(id)
    setConfirm(null)
    setError(r.ok ? null : { id, text: r.error })
  }
  return (
    <section className="p-history" aria-labelledby="history">
      <div className="p-head"><h2 id="history">Riwayat jual beli</h2>
        <Segmented label="Tampilkan" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'Semua' }, { value: 'nathan', label: 'Nathan' }, { value: 'own', label: 'Catatanku' }]} />
      </div>
      {shown.length === 0 && <p className="p-none">Belum ada transaksi.</p>}
      <ul>{shown.map((t) => {
        const p = db.products.find((x) => x.id === t.productId)!
        const r = data.realised[t.id]
        return (
          <li key={t.id}>
            <div className="p-item">
              <b>{t.type === 'buy' ? 'Beli' : 'Jual'} {productName(p)}</b>
              <span>{date(t.at)}, {qtyText(p, t.qty)}</span>
              <span className="p-tag" data-official={t.channel === 'pos' || undefined}>{t.channel === 'pos' ? `Resmi Nathan, nota ${t.receipt}` : 'Catatan sendiri'}{t.channel === 'pos' && t.pool === 'manual' && ' (emas dari luar)'}{t.note && `: ${t.note}`}</span>
            </div>
            <div className="p-num"><b>{rp(t.qty * t.unitPrice)}</b>
              {r && <span className={tone(r.gain)}>{r.gain < 0 ? 'Rugi' : 'Untung'} {rp(Math.abs(r.gain))}</span>}
              {t.channel === 'customer' && (confirm === t.id
                ? <span className="p-confirm"><button type="button" className="p-link p-danger" autoFocus onClick={() => remove(t.id)}>Ya, hapus</button><button type="button" className="p-link" onClick={() => setConfirm(null)}>Batal</button></span>
                : <button type="button" className="p-link" aria-label={`Hapus catatan ${productName(p)} ${date(t.at)}`} onClick={() => { setConfirm(t.id); setError(null) }}>Hapus</button>)}
            </div>
            {error?.id === t.id && <p className="p-basis p-down" role="alert">{error.text}</p>}
          </li>
        )
      })}</ul>
    </section>
  )
}

function GoalBox({ customer, grams, onEdit }: { customer: Customer; grams: number; onEdit: () => void }) {
  const goal = customer.goal
  if (!goal) return (
    <div className="p-goal"><h2>Target emas</h2><p>Mau kumpulkan berapa gram? Pasang target dan lihat progresnya di sini.</p>
      <button type="button" className="p-btn p-btn-quiet" onClick={onEdit}>Pasang target</button></div>
  )
  const left = Math.max(0, goal.grams - grams)
  const months = Math.max(1, Math.ceil((goal.by - Date.now()) / (30.4 * 86_400_000)))
  const share = Math.min(100, (grams / goal.grams) * 100)
  return (
    <div className="p-goal">
      <div className="p-head"><h2>Target {gram(goal.grams)}</h2><button type="button" className="p-link" onClick={onEdit}>Ubah target</button></div>
      <div className="p-meter" role="progressbar" aria-label="Progres target emas" aria-valuenow={Math.round(share)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: share + '%' }} /></div>
      <p>{left === 0 ? <><b>Target tercapai.</b> Waktunya pasang target baru?</>
        : goal.by < Date.now() ? <><b>Kurang {gram(left)}.</b> Tenggatnya sudah lewat, perpanjang yuk.</>
        : <><b>Kurang {gram(left)}</b> sampai {date(goal.by)}. Kira-kira {gram(Math.ceil((left / months) * 10) / 10)} per bulan.</>}</p>
    </div>
  )
}

const thisYear = new Date().getFullYear()
const nextYears = Array.from({ length: 11 }, (_, i) => thisYear + i)
const pastYears = Array.from({ length: 30 }, (_, i) => thisYear - i)

function GoalDialog({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const [grams, setGrams] = useState(customer.goal?.grams ?? 10)
  const [by, setBy] = useState(customer.goal?.by ?? new Date(thisYear + 1, new Date().getMonth(), 1, 12).getTime())
  const [error, setError] = useState('')
  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (by <= Date.now()) return setError('Pilih tanggal yang belum lewat.')
    const r = await gateway.setGoal(customer.id, { grams, by })
    if (r.ok) onClose(); else setError(r.error)
  }
  return (
    <Dialog title="Target emas" onClose={onClose}>
      <form className="p-form" onSubmit={save} onChange={() => setError('')} noValidate>
        <NumberField label="Ingin punya" suffix="gram" value={grams} onChange={setGrams} step={5} min={1} />
        <DateField label="Tercapai sebelum" value={by} onChange={setBy} years={nextYears} />
        {error && <p className="ui-error" role="alert">{error}</p>}
        <button className="p-btn" type="submit">Simpan target</button>
        {customer.goal && <button className="p-link" type="button" onClick={async () => { await gateway.setGoal(customer.id, null); onClose() }}>Hapus target</button>}
      </form>
    </Dialog>
  )
}

function ManualDialog({ customer, data, onClose }: { customer: Customer; data: Data; onClose: () => void }) {
  const own = data.holdings.filter((h) => h.pool === 'manual')
  const [type, setType] = useState<'buy' | 'sell'>('buy')
  return (
    <Dialog title="Catat emas dari luar" onClose={onClose}>
      <div className="p-form">
        <Segmented label="Jenis catatan" value={type} onChange={setType} options={[{ value: 'buy', label: 'Tambah' }, { value: 'sell', label: 'Kurangi' }]} />
        {type === 'sell' && own.length === 0
          ? <p className="p-none">Belum ada emas dari luar yang bisa dikurangi. Emas dari Nathan berkurang otomatis saat kamu menjualnya di toko.</p>
          : <ManualForm key={type} type={type} customer={customer} own={own} onClose={onClose} />}
      </div>
    </Dialog>
  )
}

function ManualForm({ type, customer, own, onClose }: { type: 'buy' | 'sell'; customer: Customer; own: Holding[]; onClose: () => void }) {
  const ids = new Set(own.map((h) => h.productId))
  const { product, qty, fields } = useProductPicker(type === 'sell' ? (p) => ids.has(p.id) : undefined)
  const [price, setPrice] = useState(NaN)
  const [at, setAt] = useState(() => new Date().setHours(12, 0, 0, 0))
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const save = async (e: FormEvent) => {
    e.preventDefault()
    const now = Date.now()
    // "Today" is stored as right now; noon may not have happened yet.
    const when = new Date(at).toDateString() === new Date(now).toDateString() ? now : at
    const r = await gateway.addManual({ customerId: customer.id, type, productId: product.id, qty, unitPrice: price / qty, at: when, note: note.trim() || undefined })
    if (r.ok) onClose(); else setError(r.error)
  }
  const held = own.find((h) => h.productId === product.id)
  return (
    <form className="p-form" onSubmit={save} onChange={() => setError('')} noValidate>
      {fields}
      {type === 'sell' && held && <p className="p-hint">Tercatat sekarang: {qtyText(product, held.qty)}.</p>}
      <NumberField label={type === 'buy' ? 'Total harga beli' : 'Total uang yang diterima'} prefix="Rp" money stepper={false} value={price} onChange={setPrice} />
      <DateField label={type === 'buy' ? 'Tanggal beli' : 'Tanggal jual'} value={at} onChange={setAt} years={pastYears} />
      <TextField label="Catatan (boleh kosong)" value={note} onChange={setNote} />
      {error && <p className="ui-error" role="alert">{error}</p>}
      <button className="p-btn" type="submit">Simpan catatan</button>
    </form>
  )
}
