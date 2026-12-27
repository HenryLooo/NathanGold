import { useMemo, useState } from 'react'
import { useDB } from '../core/hooks'
import type { Product } from '../core/types'
import { NumberField, Select } from '../ui'

export const productName = (p: Product) => (p.karat ? `Perhiasan ${p.karat}K` : `${p.brand} ${p.grams.toLocaleString('id-ID')} gram`)
export const qtyText = (p: Product, qty: number) => qty.toLocaleString('id-ID', { maximumFractionDigits: 3 }) + (p.karat ? ' gram' : ' keping')

/** Brand, then weight or karat, then amount. */
export function useProductPicker(allowed: (p: Product) => boolean = () => true, startId?: string) {
  const db = useDB()
  const products = db.products.filter(allowed)
  const [id, setId] = useState(startId ?? products[0]?.id)
  const [qty, setQty] = useState(1)
  const product = products.find((p) => p.id === id) ?? products[0]
  const brands = useMemo(() => [...new Set(products.map((p) => p.brand))], [products])
  const siblings = products.filter((p) => p.brand === product?.brand)
  const fields = product && (
    <>
      <div className="p-pair">
        <Select label="Merek" value={product.brand} options={brands.map((b) => ({ value: b, label: b }))}
          onChange={(b) => { setId((products.find((p) => p.brand === b && p.grams === product.grams) ?? products.find((p) => p.brand === b)!).id); setQty(1) }} />
        <Select label={product.karat ? 'Kadar' : 'Berat'} value={product.id} onChange={setId}
          options={siblings.map((p) => ({ value: p.id, label: p.karat ? `${p.karat}K` : `${p.grams.toLocaleString('id-ID')} gram` }))} />
      </div>
      <NumberField label="Jumlah" suffix={product.karat ? 'gram' : 'keping'} value={qty} onChange={setQty} min={product.karat ? 0.1 : 1} step={product.karat ? 0.5 : 1} />
    </>
  )
  return { product, qty, setQty, fields }
}
