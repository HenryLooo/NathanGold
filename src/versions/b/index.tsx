import '@fontsource/gilda-display'
import '@fontsource-variable/hanken-grotesk'
import './style.css'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { FAQ, SHOP, TESTIMONIALS, waLink } from '../../core/content'
import { date, dateShort, gram, num, pctSigned, rp, rpShort, time } from '../../core/format'
import { JEWELLERY, useCalculator, useMarket } from '../../core/hooks'
import type { Product } from '../../core/types'
import { Accordion, LineChart, NumberField, Segmented, Select } from '../../ui'
import { Logo } from '../../ui/Logo'
import { Bar } from './Bar'
import { Ring } from './Ring'

const NAV = [
  { href: '#harga', label: 'Harga' },
  { href: '#perhiasan', label: 'Perhiasan' },
  { href: '#hitung', label: 'Hitung' },
  { href: '#portofolio', label: 'Portofolio' },
  { href: '#tanya', label: 'Tanya jawab' },
]
const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
const word = (n: number) => (n > 0 ? 'naik' : n < 0 ? 'turun' : 'tetap')
const dir = (n: number) => (n > 0 ? 'up' : n < 0 ? 'down' : 'flat')

export default function VersionB() {
  const market = useMarket(2)
  const calc = useCalculator({ brand: 'Antam', grams: 10 })
  /** Jewellery counts grams, bars count pieces: a quantity never carries over between them. */
  const pickBrand = (b: string) => {
    if ((b === JEWELLERY) !== calc.isJewellery) calc.setQty(b === JEWELLERY ? 5 : 1)
    calc.setBrand(b)
  }
  const pickMode = (m: 'jual' | 'beli') => {
    if (m === 'beli' && calc.isJewellery) pickBrand('Antam')
    calc.setMode(m)
  }
  const countBar = (p: Product) => { pickMode('jual'); pickBrand(p.brand); calc.setGrams(p.grams); go('hitung') }
  const countKarat = (karat: number) => { calc.setMode('jual'); pickBrand(JEWELLERY); calc.setKarat(karat); go('hitung') }

  return (
    <div className="vb">
      <Header />
      <main>
        <Hero market={market} onCount={countBar} />
        <Prices />
        <Jewellery karats={market.karats} onCount={countKarat} />
        <Calculator calc={calc} pickBrand={pickBrand} pickMode={pickMode} />
        <Why />
        <PortfolioTeaser bars={market.bars} />
        <Voices />
        <Questions />
        <Contact />
      </main>
      <footer className="foot wrap">
        <Logo height={44} />
        <p>Semua harga, nama, dan testimoni di halaman ini adalah data contoh.</p>
      </footer>
    </div>
  )
}

function Header() {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const head = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => { if (!head.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])
  return (
    <header className="head" ref={head} onKeyDown={(e) => { if (e.key === 'Escape' && open) { setOpen(false); button.current?.focus() } }}>
      <div className="wrap head-row">
        <a href="#atas" className="head-logo" aria-label="Nathan Gold Silver, ke atas"><Logo height={42} /></a>
        <nav id="menu" className="head-nav" data-open={open || undefined} aria-label="Bagian halaman">
          {NAV.map((n) => <a key={n.href} href={n.href} onClick={() => setOpen(false)}>{n.label}</a>)}
        </nav>
        <Link to="/portofolio" className="btn btn-line">Masuk</Link>
        <button ref={button} type="button" className="head-menu" aria-expanded={open} aria-controls="menu" aria-label={open ? 'Tutup menu' : 'Buka menu'} onClick={() => setOpen(!open)}>
          <svg viewBox="0 0 22 14" width="22" height="14" aria-hidden="true"><path d={open ? 'm4 0 14 14M18 0 4 14' : 'M0 2h22M0 12h22'} stroke="currentColor" strokeWidth="1.8" /></svg>
        </button>
      </div>
    </header>
  )
}

function Hero({ market, onCount }: { market: ReturnType<typeof useMarket>; onCount: (p: Product) => void }) {
  const [brand, setBrand] = useState('Antam')
  const [grams, setGrams] = useState(10)
  const options = market.bars.filter((p) => p.brand === brand)
  const product = options.find((p) => p.grams === grams) ?? options[Math.floor(options.length / 2)]
  const pickBrand = (b: string) => {
    const next = market.bars.filter((p) => p.brand === b)
    if (!next.some((p) => p.grams === grams)) setGrams(next[Math.floor(next.length / 2)].grams)
    setBrand(b)
  }
  const brands = market.barBrands.map((b) => ({ value: b, label: b }))
  const name = `${brand} ${gram(product.grams)}`
  return (
    <section className="hero" id="atas">
      <div className="wrap hero-grid">
        <div className="hero-title">
          <h1>Berapa nilai emasmu hari ini?</h1>
          <p className="today">
            <span>Buyback perhiasan 24K</span> <b>{rp(market.perGram)}</b> <span>per gram</span>
            <em data-dir={dir(market.change)}>{word(market.change)} {rp(Math.abs(market.change))} ({pctSigned(market.changePct)})</em>
          </p>
        </div>
        <Bar metal={product.metal} brand={brand} grams={product.grams} turnIn />
        <div className="hero-value">
          <p className="hero-name">{name}, harga buyback</p>
          <p className="hero-price" aria-live="polite">{rp(product.buyback)}</p>
          <div className="hero-act">
            <a className="btn btn-gold" target="_blank" rel="noreferrer" href={waLink(`Halo Nathan, saya mau jual ${name}. Di website harga buyback-nya ${rp(product.buyback)}. Apakah masih sama?`)}>Jual lewat WhatsApp</a>
            <button type="button" className="link" onClick={() => onCount(product)}>Hitung beberapa batang</button>
          </div>
        </div>
        <div className="hero-pick">
          <Select className="only-m" label="Merek" hideLabel value={brand} options={brands} onChange={pickBrand} />
          <Segmented className="only-d brandrow" label="Merek" value={brand} options={brands} onChange={pickBrand} />
          <Segmented className="weights" label="Berat dalam gram" value={product.grams} options={options.map((p) => ({ value: p.grams, label: p.grams.toLocaleString('id-ID') + ' g' }))} onChange={setGrams} />
        </div>
      </div>
    </section>
  )
}

function Prices() {
  const [days, setDays] = useState(30)
  const m = useMarket(days)
  const [brand, setBrand] = useState('Antam')
  const rows = m.bars.filter((p) => p.brand === brand)
  return (
    <section className="pale" id="harga">
      <div className="wrap">
        <div className="trend">
          <div className="trend-side">
            <h2>Lihat dulu arahnya, baru putuskan</h2>
            <p>Harga buyback perhiasan 24K per gram. Diperbarui {date(m.updatedAt)}, pukul {time(m.updatedAt)}.</p>
            <Segmented label="Rentang waktu" value={days} options={[{ value: 7, label: '7 hari' }, { value: 30, label: '30 hari' }]} onChange={setDays} />
            <dl className="stats">
              <div><dt>Tertinggi</dt><dd>{rp(m.high)}</dd></div>
              <div><dt>Terendah</dt><dd>{rp(m.low)}</dd></div>
              <div><dt>Perubahan {days} hari</dt><dd data-dir={dir(m.periodPct)}>{pctSigned(m.periodPct)}</dd></div>
            </dl>
          </div>
          <LineChart label={`Harga buyback perhiasan 24K, ${days} hari`} dates={m.series.map((p) => p.at)} height={340}
            series={[{ name: 'Buyback perhiasan 24K', values: m.series.map((p) => p.value), color: '#0b1f8f' }]}
            format={rp} formatAxis={rpShort} formatDate={dateShort} />
        </div>

        <div className="list">
          <h2 id="daftar">Harga batangan</h2>
          <Segmented className="brandlist" label="Merek batangan" value={brand} options={m.barBrands.map((b) => ({ value: b, label: b }))} onChange={setBrand} />
          <table>
            <caption className="ui-sr">Harga {brand} per batang</caption>
            <thead><tr><th scope="col">Berat</th><th scope="col">Kamu beli</th><th scope="col">Buyback</th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}><th scope="row">{gram(p.grams)}</th><td>{p.sell === null ? 'Tanya dulu' : <><i>Rp&nbsp;</i>{num(p.sell)}</>}</td><td><i>Rp&nbsp;</i>{num(p.buyback)}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="note">Harga dalam rupiah per batang. Buyback adalah harga yang kami bayar ke kamu.</p>
        </div>
      </div>
    </section>
  )
}

function Jewellery({ karats, onCount }: { karats: Product[]; onCount: (karat: number) => void }) {
  const [karat, setKarat] = useState(17)
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const picked = karats.find((p) => p.karat === karat) ?? karats[0]
  const onKey = (e: KeyboardEvent, i: number) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const n = (i + step + karats.length) % karats.length
    setKarat(karats[n].karat!)
    refs.current[n]?.focus()
  }
  return (
    <section className="jewel" id="perhiasan">
      <div className="wrap jewel-grid">
        <div className="jewel-text">
          <h2>Cincin lama, kalung putus, anting sebelah</h2>
          <p>Semua dihitung dari kadar dan beratnya. Pilih kadar perhiasanmu, biasanya terukir kecil di bagian dalam.</p>
        </div>
        <Ring karat={picked.karat!} />
        <div className="jewel-now" aria-live="polite">
          <p><b>{rp(picked.buyback)}</b> per gram</p>
          <p>{picked.karat === 24 ? 'Emas 24K adalah kadar tertinggi.' : `Emas ${picked.karat}K mengandung sekitar ${Math.round((picked.karat! / 24) * 100)}% emas murni.`}</p>
          <button type="button" className="btn btn-line" onClick={() => onCount(picked.karat!)}>Hitung perhiasan {picked.karat}K</button>
        </div>
        <div className="karats" role="radiogroup" aria-label="Kadar perhiasan">
          {karats.map((p, i) => (
            <button key={p.id} type="button" role="radio" aria-checked={p === picked} tabIndex={p === picked ? 0 : -1} ref={(el) => { refs.current[i] = el }}
              onClick={() => setKarat(p.karat!)} onKeyDown={(e) => onKey(e, i)}><b>{p.karat}K</b><span>{rp(p.buyback)}</span></button>
          ))}
        </div>
      </div>
    </section>
  )
}

function Calculator({ calc, pickBrand, pickMode }: { calc: ReturnType<typeof useCalculator>; pickBrand: (b: string) => void; pickMode: (m: 'jual' | 'beli') => void }) {
  const whole = calc.isJewellery || Number.isInteger(calc.qty)
  const ok = calc.validQty && whole
  const error = !calc.validQty ? 'Isi angka lebih dari 0' : !whole ? 'Jumlah batang harus bulat' : undefined
  const item = calc.isJewellery ? `perhiasan ${calc.karat}K` : `${calc.brand} ${gram(calc.grams)}`
  const amount = calc.isJewellery ? gram(calc.qty) : `${num(calc.qty)} batang`
  const message = `Halo Nathan, saya mau ${calc.mode} ${item}, ${amount}. Perkiraan di website ${rp(calc.total)}. Boleh dicek?`
  return (
    <section className="calc" id="hitung">
      <div className="wrap calc-grid">
        <div className="calc-form">
          <h2>Hitung sebelum berangkat</h2>
          <Segmented label="Kamu mau" value={calc.mode} options={[{ value: 'jual', label: 'Saya mau jual' }, { value: 'beli', label: 'Saya mau beli' }]} onChange={pickMode} />
          <div className="calc-fields">
            <Select label="Jenis" value={calc.brand} options={calc.brands.map((b) => ({ value: b, label: b }))} onChange={pickBrand} />
            {calc.isJewellery
              ? <Select label="Kadar" value={calc.karat} options={[...calc.karats].reverse().map((k) => ({ value: k, label: k + 'K' }))} onChange={calc.setKarat} />
              : <Select label="Berat per batang" value={calc.grams} options={calc.weights.map((g) => ({ value: g, label: gram(g) }))} onChange={calc.setGrams} />}
            <NumberField label={calc.isJewellery ? 'Berat perhiasan' : 'Jumlah batang'} value={calc.qty} onChange={calc.setQty} step={calc.isJewellery ? 0.5 : 1} min={calc.isJewellery ? 0.5 : 1} suffix={calc.isJewellery ? 'gram' : undefined} error={error} />
          </div>
        </div>
        <div className="calc-out">
          <p>{calc.mode === 'jual' ? 'Perkiraan yang kamu terima' : 'Perkiraan yang kamu bayar'}</p>
          <p className="calc-total" aria-live="polite">{ok ? rp(calc.total) : 'Rp\u00a0–'}</p>
          <dl>
            <div><dt>{calc.isJewellery ? `Perhiasan ${calc.karat}K` : `${calc.brand} ${gram(calc.grams)}`}</dt><dd>{rp(calc.unit)}{calc.isJewellery ? ' per gram' : ''}</dd></div>
            <div><dt>{calc.isJewellery ? 'Berat' : 'Jumlah'}</dt><dd>{ok ? amount : '–'}</dd></div>
          </dl>
          {ok
            ? <a className="btn btn-gold" target="_blank" rel="noreferrer" href={waLink(message)}>Kirim ke WhatsApp</a>
            : <button type="button" className="btn btn-gold" disabled>Kirim ke WhatsApp</button>}
          <p className="note">Ini perkiraan. Harga akhir mengikuti hasil cek dan timbang di depan kamu.</p>
        </div>
      </div>
    </section>
  )
}

const REASONS = [
  { t: 'Buyback tinggi', d: 'Angkanya kami tulis terbuka di halaman ini, untuk setiap merek, berat, dan kadar.' },
  { t: 'Ditimbang di depan kamu', d: 'Kamu lihat sendiri timbangannya. Jadi dijual atau tidak, kamu yang putuskan.' },
  { t: 'Bisa COD', d: 'Untuk area tertentu di Bali. Waktu dan tempatnya diatur bareng lewat WhatsApp.' },
  { t: 'Batangan dan perhiasan', d: 'Emas, perak, sampai perhiasan yang sudah tidak kamu pakai.' },
]
function Why() {
  return (
    <section className="why">
      <div className="wrap why-grid">
        <div>
          <h2>Keputusan besar, proses yang tenang</h2>
          <Bar metal="silver" brand="Antam Silver" grams={250} />
        </div>
        <dl>{REASONS.map((r) => <div key={r.t}><dt>{r.t}</dt><dd>{r.d}</dd></div>)}</dl>
      </div>
    </section>
  )
}

const SAMPLE = [{ id: 'antam-10', qty: 2 }, { id: 'ubs-5', qty: 1 }, { id: 'galeri24-2', qty: 1 }, { id: 'antamsilver-100', qty: 1 }]
const TARGET = 50
function PortfolioTeaser({ bars }: { bars: Product[] }) {
  const items = SAMPLE.flatMap(({ id, qty }) => { const p = bars.find((b) => b.id === id); return p ? [{ p, qty, value: p.buyback * qty }] : [] })
  const total = items.reduce((n, i) => n + i.value, 0)
  const grams = items.reduce((n, i) => n + (i.p.metal === 'gold' ? i.p.grams * i.qty : 0), 0)
  return (
    <section className="folio" id="portofolio">
      <div className="wrap folio-grid">
        <div className="folio-card">
          <p className="folio-tag">Contoh portofolio</p>
          <p className="folio-total">{rp(total)}</p>
          <p className="folio-sub">Nilai hari ini, mengikuti harga buyback</p>
          <ul>
            {items.map(({ p, qty, value }) => (
              <li key={p.id}>
                <span className="chip3" data-metal={p.metal} aria-hidden="true" style={{ width: 20 + Math.pow(p.metal === 'gold' ? p.grams : p.grams / 5, 0.5) * 7 }} />
                <span>{p.brand} {gram(p.grams)}{qty > 1 && <small>{qty} batang</small>}</span><b>{rp(value)}</b>
              </li>
            ))}
          </ul>
          <div className="folio-goal">
            <p><span>Target emas</span><b>{num(grams)} dari {gram(TARGET)}</b></p>
            <div><i style={{ width: `${Math.min(100, (grams / TARGET) * 100)}%` }} /></div>
          </div>
        </div>
        <div className="folio-text">
          <h2>Emasmu punya catatan sendiri</h2>
          <p>Setiap beli emas di Nathan, isinya muncul otomatis di portofoliomu. Nilainya ikut bergerak saat harga buyback berubah, dan untung ruginya langsung kelihatan.</p>
          <p>Cukup masuk pakai nomor HP. Tidak ada aplikasi yang perlu dipasang.</p>
          <Link to="/portofolio" className="btn btn-navy">Lihat portofolio</Link>
        </div>
      </div>
    </section>
  )
}

function Voices() {
  const [first, ...rest] = TESTIMONIALS
  return (
    <section className="voices">
      <div className="wrap voices-grid">
        <h2>Contoh testimoni</h2>
        <figure className="voice-main"><blockquote>{first.text}</blockquote><figcaption>{first.name}, {first.context.toLowerCase().replace('antam', 'Antam')}</figcaption></figure>
        <div className="voice-rest">
          {rest.map((t) => <figure key={t.name}><blockquote>{t.text}</blockquote><figcaption>{t.name}<span>{t.context}</span></figcaption></figure>)}
        </div>
      </div>
    </section>
  )
}

function Questions() {
  return (
    <section className="faq" id="tanya">
      <div className="wrap faq-grid"><h2>Yang sering ditanyakan</h2><Accordion items={FAQ} /></div>
    </section>
  )
}

function Contact() {
  return (
    <section className="contact" id="kontak">
      <div className="wrap contact-grid">
        <div>
          <h2>Tanya dulu juga boleh</h2>
          <a className="contact-wa" target="_blank" rel="noreferrer" href={waLink('Halo Nathan, saya mau tanya soal emas.')}>{SHOP.whatsapp}</a>
          <p>Kirim foto emasnya, kami bantu cek perkiraan harganya.</p>
          <a className="btn btn-gold" target="_blank" rel="noreferrer" href={waLink('Halo Nathan, saya mau tanya soal emas.')}>Buka WhatsApp</a>
        </div>
        <dl>
          <div><dt>Toko</dt><dd>{SHOP.area}<br />{SHOP.address}</dd></div>
          <div><dt>Jam</dt><dd>{SHOP.hours}</dd></div>
          <div><dt>Instagram</dt><dd><a target="_blank" rel="noreferrer" href={SHOP.instagram}>nathan_goldsilver</a></dd></div>
        </dl>
      </div>
    </section>
  )
}
