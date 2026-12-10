export const ITEM_COUNT = 9
export const PAYMENT_COUNT = 10
export const SELLER_COMPANY = '三州産業株式会社'
export const SELLER_ADDRESS = '鹿児島市南栄4丁目11番地2'

const PAYMENT_FIXED_LABELS = ['頭金', '第１回', '第２回', '第３回']
export const PAYMENT_METHODS = ['現金', '小切手', '約束手形'] as const

export type ContractItem = {
  model: string
  qty: string
  unitPrice: string
  remark: string
}

export type ContractPayment = {
  label: string
  year: string
  month: string
  day: string
  amount: string
  methods: string[]
  remark: string
}

export type SalesContractDraft = {
  caseId: string
  caseNo: string
  subject: string
  contractYear: string
  contractMonth: string
  contractDay: string
  buyerPostal: string
  buyerAddress: string
  buyerName: string
  buyerAddress2: string
  buyerName2: string
  sellerAddress: string
  sellerCompany: string
  sellerStaff: string
  items: ContractItem[]
  taxRate: string
  deliveryYear: string
  deliveryMonth: string
  deliveryDay: string
  deliveryPlace: string
  payments: ContractPayment[]
  paymentTermsNote: string
  filledFrom: string[]
  warnings: string[]
}

export type EstimateDetailSource = {
  name: string
  spec: string | null
  quantity: number | null
  unitPrice: number | null
  amount: number | null
  remarks: string | null
  excludeFromTotal: boolean
}

export type EstimateContractSource = {
  caseId: string
  caseNo: string
  subject: string
  deliveryPlace: string | null
  deliveryDeadline: string | null
  deliveryTerms: string | null
  paymentTerms: string | null
  specialDiscount: number
  staffName: string | null
  customerName: string
  postalCode: string | null
  address1: string | null
  address2: string | null
  representative: string | null
  details: EstimateDetailSource[]
}

export function blankItem(): ContractItem {
  return { model: '', qty: '', unitPrice: '', remark: '' }
}

export function blankPayments(): ContractPayment[] {
  return Array.from({ length: PAYMENT_COUNT }, (_, index) => ({
    label: PAYMENT_FIXED_LABELS[index] || '',
    year: '',
    month: '',
    day: '',
    amount: '',
    methods: [],
    remark: '',
  }))
}

export function todayReiwaParts(now = new Date()): { year: string; month: string; day: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const year = Number(parts.find((part) => part.type === 'year')?.value || 0)
  const month = Number(parts.find((part) => part.type === 'month')?.value || 0)
  const day = Number(parts.find((part) => part.type === 'day')?.value || 0)
  return toReiwaParts(year, month, day)
}

export function toReiwaParts(year: number, month: number, day: number) {
  return {
    year: String(year - 2018),
    month: String(month),
    day: String(day),
  }
}

export function parseLooseDate(value: string | null | undefined): { year: number; month: number; day: number } | null {
  const text = String(value || '').trim()
  if (!text) return null
  const iso = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)
  if (iso) return { year: Number(iso[1]), month: Number(iso[2]), day: Number(iso[3]) }
  const reiwa = text.match(/令和\s*(\d+|元)\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/)
  if (reiwa) {
    const reiwaYear = reiwa[1] === '元' ? 1 : Number(reiwa[1])
    return { year: 2018 + reiwaYear, month: Number(reiwa[2]), day: Number(reiwa[3]) }
  }
  const jp = text.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/)
  if (jp) return { year: Number(jp[1]), month: Number(jp[2]), day: Number(jp[3]) }
  return null
}

export function formatReiwaDate(parts: { year: string; month: string; day: string }): string {
  const year = Number(parts.year)
  const month = Number(parts.month)
  const day = Number(parts.day)
  if (!year || !month || !day) return ''
  const yearLabel = year === 1 ? '元' : String(year)
  return `令和${yearLabel}年${month}月${day}日`
}

export function reiwaDateIso(parts: { year: string; month: string; day: string }): string | null {
  const year = Number(parts.year)
  const month = Number(parts.month)
  const day = Number(parts.day)
  if (!year || !month || !day) return null
  const gregorian = 2018 + year
  if (gregorian < 2019 || month < 1 || month > 12 || day < 1 || day > 31) return null
  return `${gregorian}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function reiwaPartsFromIso(iso: string): { year: string; month: string; day: string } {
  const parsed = parseLooseDate(iso)
  if (!parsed) return { year: '', month: '', day: '' }
  return toReiwaParts(parsed.year, parsed.month, parsed.day)
}

export function contractDateIso(draft: Pick<SalesContractDraft, 'contractYear' | 'contractMonth' | 'contractDay'>): string | null {
  return reiwaDateIso({ year: draft.contractYear, month: draft.contractMonth, day: draft.contractDay })
}

function cleanText(value: string | null | undefined): string {
  const text = String(value || '').trim()
  return text === '-' ? '' : text
}

function linePrice(quantity: number, unitPrice: number, amount: number): { qty: string; unitPrice: string } {
  if (quantity && unitPrice && (amount === 0 || Math.abs(quantity * unitPrice - amount) <= 1)) {
    return { qty: String(quantity), unitPrice: String(unitPrice) }
  }
  if (quantity && amount) {
    const divided = Math.round((amount / quantity) * 100) / 100
    return { qty: String(quantity), unitPrice: String(divided) }
  }
  if (amount) return { qty: '1', unitPrice: String(amount) }
  return {
    qty: quantity ? String(quantity) : '',
    unitPrice: unitPrice ? String(unitPrice) : '',
  }
}

function lineValue(item: ContractItem): number {
  const qty = Number(String(item.qty).replace(/,/g, ''))
  const price = Number(String(item.unitPrice).replace(/,/g, ''))
  if (!Number.isFinite(qty) || !Number.isFinite(price)) return 0
  return qty * price
}

export function contractTotals(draft: Pick<SalesContractDraft, 'items' | 'taxRate'>) {
  const exTax = draft.items.reduce((sum, item) => sum + lineValue(item), 0)
  const rate = Number(draft.taxRate)
  const tax = Number.isFinite(rate) ? Math.floor(exTax * rate / 100) : 0
  return { exTax, tax, total: exTax + tax }
}

export function buildSalesContractDraft(source: EstimateContractSource, now = new Date()): SalesContractDraft {
  const filledFrom: string[] = []
  const warnings: string[] = []
  const today = todayReiwaParts(now)

  const masterAddress = cleanText(source.address1)
  const masterAddress2 = cleanText(source.address2)
  const address1 = masterAddress || masterAddress2
  const address2 = masterAddress ? masterAddress2 : ''
  const buyerName = cleanText(source.customerName)
  const postal = cleanText(source.postalCode).replace(/[^\d]/g, '').slice(0, 7)
  if (buyerName) filledFrom.push('買主氏名')
  if (postal) filledFrom.push('買主郵便番号')
  if (address1) filledFrom.push('買主住所')
  if (address2) filledFrom.push('買主住所2')
  if (cleanText(source.representative)) filledFrom.push('買主氏名2')

  const items: ContractItem[] = []
  for (const detail of source.details) {
    if (detail.excludeFromTotal) continue
    const name = cleanText(detail.name)
    const spec = cleanText(detail.spec)
    const model = [name, spec].filter(Boolean).join(' ')
    const quantity = Number(detail.quantity || 0)
    const unitPrice = Number(detail.unitPrice || 0)
    const amount = Number(detail.amount || 0)
    if (!model && !amount) continue
    const price = linePrice(quantity, unitPrice, amount)
    items.push({
      model,
      qty: price.qty,
      unitPrice: price.unitPrice,
      remark: cleanText(detail.remarks),
    })
  }
  if (source.specialDiscount) {
    items.push({
      model: '特別値引',
      qty: '1',
      unitPrice: String(-Math.abs(source.specialDiscount)),
      remark: '見積の値引',
    })
  }
  if (items.length) filledFrom.push('型式・数量・単価')
  if (items.length > ITEM_COUNT) {
    const rest = items.slice(ITEM_COUNT - 1)
    const kept = items.slice(0, ITEM_COUNT - 1)
    const sum = rest.reduce((total, item) => total + lineValue(item), 0)
    kept.push({
      model: `その他 ${rest.length}件`,
      qty: '1',
      unitPrice: String(sum),
      remark: rest.map((item) => item.model).filter(Boolean).join('、').slice(0, 80),
    })
    items.splice(0, items.length, ...kept)
    warnings.push('明細が9行を超えたため、9行目にその他としてまとめています。')
  }
  while (items.length < ITEM_COUNT) items.push(blankItem())

  const delivery = parseLooseDate(source.deliveryDeadline)
  const deliveryParts = delivery ? toReiwaParts(delivery.year, delivery.month, delivery.day) : { year: '', month: '', day: '' }
  if (delivery) filledFrom.push('納品期日')
  else if (cleanText(source.deliveryDeadline)) {
    warnings.push('納品期日は日付ではないため、引渡場所のうしろに残しています。')
  }

  const placeParts: string[] = []
  const seenPlaces = new Set<string>()
  for (const part of [source.deliveryPlace, source.deliveryTerms, delivery ? '' : source.deliveryDeadline]) {
    const text = cleanText(part)
    if (!text || seenPlaces.has(text)) continue
    seenPlaces.add(text)
    placeParts.push(text)
  }
  const deliveryPlace = placeParts.join(' ')
  if (cleanText(source.deliveryPlace) || cleanText(source.deliveryTerms)) filledFrom.push('引渡場所')

  const payments = blankPayments()
  const paymentTerms = cleanText(source.paymentTerms)
  if (paymentTerms) {
    warnings.push('支払の回数と金額は見積にないため、空欄です。')
  }

  if (cleanText(source.staffName)) filledFrom.push('売主担当者')
  filledFrom.push('売主社名', '売主住所')

  return {
    caseId: source.caseId,
    caseNo: source.caseNo,
    subject: cleanText(source.subject),
    contractYear: today.year,
    contractMonth: today.month,
    contractDay: today.day,
    buyerPostal: postal,
    buyerAddress: address1,
    buyerName,
    buyerAddress2: address2,
    buyerName2: cleanText(source.representative),
    sellerAddress: SELLER_ADDRESS,
    sellerCompany: SELLER_COMPANY,
    sellerStaff: cleanText(source.staffName),
    items,
    taxRate: '10',
    deliveryYear: deliveryParts.year,
    deliveryMonth: deliveryParts.month,
    deliveryDay: deliveryParts.day,
    deliveryPlace,
    payments,
    paymentTermsNote: paymentTerms,
    filledFrom,
    warnings,
  }
}

function postalCells(postal: string): string[] {
  const digits = postal.replace(/\D/g, '').slice(0, 7)
  return Array.from({ length: 7 }, (_, index) => digits[index] || '')
}

function numericOrSkip(value: string): number | undefined {
  const text = String(value || '').trim().replace(/,/g, '')
  if (!text) return undefined
  const number = Number(text)
  return Number.isFinite(number) ? number : undefined
}

export function contractCellValues(draft: SalesContractDraft): Record<string, string | number> {
  const cells: Record<string, string | number> = {}
  const put = (address: string, value: string | number | undefined) => {
    if (value === undefined || value === '') return
    cells[address] = value
  }

  put('AF3', numericOrSkip(draft.contractYear))
  put('AI3', numericOrSkip(draft.contractMonth))
  put('AL3', numericOrSkip(draft.contractDay))

  const postal = postalCells(draft.buyerPostal)
  ;['G4', 'H4', 'I4', 'K4', 'L4', 'M4', 'N4'].forEach((address, index) => put(address, postal[index]))

  put('D6', draft.buyerAddress)
  put('D7', draft.buyerName)
  put('D8', draft.buyerAddress2)
  put('D9', draft.buyerName2)
  put('Y6', draft.sellerAddress)
  put('Y7', draft.sellerCompany)
  put('Y8', draft.sellerStaff)

  draft.items.slice(0, ITEM_COUNT).forEach((item, index) => {
    const row = 17 + index
    put(`D${row}`, item.model)
    put(`S${row}`, numericOrSkip(item.qty))
    put(`V${row}`, numericOrSkip(item.unitPrice))
    put(`AH${row}`, item.remark)
  })
  put('S26', numericOrSkip(draft.taxRate))

  put('K31', numericOrSkip(draft.deliveryYear))
  put('N31', numericOrSkip(draft.deliveryMonth))
  put('Q31', numericOrSkip(draft.deliveryDay))
  put('Z31', draft.deliveryPlace)

  draft.payments.slice(0, PAYMENT_COUNT).forEach((payment, index) => {
    const row = 36 + index
    if (index >= 4) put(`B${row}`, payment.label)
    put(`G${row}`, numericOrSkip(payment.year))
    put(`J${row}`, numericOrSkip(payment.month))
    put(`M${row}`, numericOrSkip(payment.day))
    put(`Q${row}`, numericOrSkip(payment.amount))
    const methods = PAYMENT_METHODS.filter((method) => (payment.methods || []).includes(method))
    if (methods.length) put(`X${row}`, methods.join('、'))
    put(`AH${row}`, payment.remark)
  })

  return cells
}
