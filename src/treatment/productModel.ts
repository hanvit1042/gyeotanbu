import { api } from '../lib/api'
import { today } from '../lib/care'
import { validDay } from '../records/common'
export type EvidenceMode = 'official' | 'example'
const evidenceKeys = ['productId', 'productName', 'company', 'strength', 'dosageForm', 'licensePurpose',
  'identified', 'evidenceMode', 'sourceLabel', 'sourceUrl', 'checkedAt', 'ruleId', 'ruleBasis', 'ruleQuestion', 'reviewedOn'] as const
export type Product = Record<typeof evidenceKeys[number], string> & { cautions: string[] }
const storedKeys = [...evidenceKeys, 'cautions', 'changedOn', 'ruleIds'] as const
const storedKeySet = new Set<string>(storedKeys)
const text = (value: unknown) => typeof value === 'string' ? value.trim() : ''
const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' ? value as Record<string, unknown> : {}
function readProduct(raw: unknown): Product {
  const item = record(raw)
  return {
    ...Object.fromEntries(evidenceKeys.map(key => [key, text(item[key])])) as Record<typeof evidenceKeys[number], string>,
    cautions: (Array.isArray(item.cautions) ? item.cautions : text(item.cautions).split('\n')).map(text).filter(Boolean),
  }
}
export function evidenceLink(raw: string) {
  try {
    const url = new URL(raw)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''
  } catch { return '' }
}
export function canMatch(product: Product) {
  return Boolean(product.productId && product.productName && product.strength && product.dosageForm && product.company &&
    product.identified === 'true' && product.sourceLabel && validDay(product.checkedAt) && product.checkedAt <= today() &&
    (product.evidenceMode === 'example' || (product.evidenceMode === 'official' && product.licensePurpose && evidenceLink(product.sourceUrl))))
}
export function storedProduct(meta: Record<string, string>, mode: EvidenceMode) {
  const product = readProduct(meta)
  return product.evidenceMode === mode && canMatch(product) ? product : undefined
}
export function withoutEvidence(meta: Record<string, string> = {}) {
  return Object.fromEntries(Object.entries(meta).filter(([key]) => !storedKeySet.has(key)))
}
export function productMeta(product: Product | undefined, changedOn: string): Record<string, string> {
  if (!product || !canMatch(product)) return {}
  const { cautions, ...fields } = product
  return { ...fields, cautions: cautions.join('\n'), changedOn }
}
export function evidenceChanged(before: Record<string, string>, after: Record<string, string>) {
  return storedKeys.some(key => key === 'identified'
    ? (before[key] === 'true') !== (after[key] === 'true')
    : (before[key] || '') !== (after[key] || ''))
}
type SearchResult = { status: 'ready' | 'unavailable'; message: string; items: Product[] }
export async function searchProducts(query: string, mode: EvidenceMode, signal: AbortSignal): Promise<SearchResult> {
  const params = new URLSearchParams({ q: query, mode })
  const response = await api(`drugs/search?${params}`, { signal, cache: 'no-store' })
  if (!response.ok) throw new Error('품목을 조회하지 못했어요.')
  const data = record(await response.json())
  const message = text(data.message)
  if (data.status === 'unavailable') return { status: 'unavailable', message, items: [] }
  if (data.status !== 'ready' || !Array.isArray(data.items)) throw new Error('품목 조회 결과를 읽지 못했어요.')
  const items = new Map<string, Product>()
  for (const item of data.items.map(readProduct)) {
    if (item.evidenceMode === mode && item.productId && item.productName && !items.has(item.productId)) items.set(item.productId, item)
  }
  return { status: 'ready', message, items: [...items.values()] }
}
