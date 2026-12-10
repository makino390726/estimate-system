'use client'

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { FiCalendar } from 'react-icons/fi'
import { useReactToPrint } from 'react-to-print'
import SalesContractPrint from '@/components/SalesContractPrint'
import { supabase } from '@/lib/supabaseClient'
import {
  buildSalesContractDraft,
  contractDateIso,
  contractTotals,
  formatReiwaDate,
  PAYMENT_METHODS,
  reiwaDateIso,
  reiwaPartsFromIso,
  type ContractItem,
  type ContractPayment,
  type SalesContractDraft,
} from '@/lib/salesContract'

type CaseOption = {
  case_id: string
  case_no: string | number | null
  subject: string | null
  customer_name: string | null
  status: string | null
}

function caseOptionLabel(row: CaseOption) {
  const number = row.case_no == null || row.case_no === '' ? '番号なし' : String(row.case_no)
  const subject = row.subject || '件名なし'
  const customer = row.customer_name || '得意先なし'
  return `${number}　${subject}　${customer}${row.status ? `　${row.status}` : ''}`
}

const labelStyle = { display: 'block', fontSize: 12, color: '#cbd5e1', marginBottom: 4 }
const headerButtonStyle = {
  borderRadius: 8,
  padding: '8px 18px',
  fontSize: 14,
  fontWeight: 700,
  cursor: 'pointer',
  color: '#fff',
} as const
const inputStyle = {
  width: '100%',
  background: '#0f172a',
  color: '#e2e8f0',
  border: '1px solid #475569',
  borderRadius: 6,
  padding: '6px 8px',
}
const sheetFrame = {
  border: '1px solid #cbd5e1',
  borderRadius: 8,
  overflow: 'auto',
  background: '#0f172a',
}
const sheetTable = { width: '100%', borderCollapse: 'collapse' as const, minWidth: 760 }
const sheetTh = {
  fontSize: 12,
  fontWeight: 700,
  color: '#e2e8f0',
  background: '#1e293b',
  border: '1px solid #94a3b8',
  padding: '8px 6px',
}
const sheetTd = {
  border: '1px solid #94a3b8',
  padding: 6,
  verticalAlign: 'middle' as const,
}
const cellInput = {
  ...inputStyle,
  border: 'none',
  borderRadius: 4,
  background: 'transparent',
  padding: '4px 2px',
}

function yen(value: number) {
  return `${Math.round(value).toLocaleString('ja-JP')}円`
}

function clearFirstPaymentMeetingNote(draft: SalesContractDraft): SalesContractDraft {
  const first = draft.payments?.[0]
  if (!first) return draft
  const remark = String(first.remark || '')
  if (!/お打ち合わせ|お打合せ/.test(remark)) return draft
  const stripped = remark.replace(/お打ち合わせ|お打合せ/g, '').replace(/^[\s　]*の/, '').trim()
  const nextRemark = stripped === '' || stripped === '通り' ? '' : stripped
  return {
    ...draft,
    payments: draft.payments.map((payment, index) => (index === 0 ? { ...payment, remark: nextRemark } : payment)),
  }
}

function WarekiDateField(props: {
  year: string
  month: string
  day: string
  ariaLabel: string
  compact?: boolean
  onChange: (parts: { year: string; month: string; day: string }) => void
}) {
  const parts = { year: props.year, month: props.month, day: props.day }
  return (
    <span style={{ position: 'relative', display: 'block' }}>
      <input
        readOnly
        tabIndex={-1}
        value={formatReiwaDate(parts)}
        placeholder={props.compact ? '選択' : 'カレンダーから選択'}
        aria-label={props.ariaLabel}
        style={{
          ...inputStyle,
          padding: props.compact ? '4px 24px 4px 6px' : '6px 36px 6px 8px',
          fontSize: props.compact ? 12 : undefined,
        }}
      />
      <FiCalendar
        aria-hidden
        color="#ffffff"
        size={props.compact ? 14 : 18}
        style={{
          position: 'absolute',
          right: props.compact ? 6 : 10,
          top: '50%',
          transform: 'translateY(-50%)',
          color: '#ffffff',
          pointerEvents: 'none',
        }}
      />
      <input
        type="date"
        aria-label={`${props.ariaLabel}をカレンダーで選択`}
        value={reiwaDateIso(parts) || ''}
        onChange={(event) => props.onChange(reiwaPartsFromIso(event.target.value))}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }}
      />
    </span>
  )
}

function SalesContractEditor() {
  const searchParams = useSearchParams()
  const initialCaseId = searchParams.get('caseId') || ''
  const [caseOptions, setCaseOptions] = useState<CaseOption[]>([])
  const [selectedCaseId, setSelectedCaseId] = useState(initialCaseId)
  const [loadingOptions, setLoadingOptions] = useState(false)
  const [draft, setDraft] = useState<SalesContractDraft | null>(null)
  const [saved, setSaved] = useState(false)
  const [loadingCase, setLoadingCase] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const printRef = useRef<HTMLDivElement>(null)
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: draft ? `売買契約書_${draft.caseNo || draft.buyerName || '無題'}` : '売買契約書',
    pageStyle: `
      @page { size: A4 portrait; margin: 8mm 10mm 8mm 10mm; }
      html, body { margin: 0; padding: 0; background: #fff; }
      .sales-contract-print, .sales-contract-print * { color: #000 !important; }
      .sales-contract-print { background: #fff !important; }
      .contract-face { break-after: page; page-break-after: always; }
    `,
  })

  useEffect(() => {
    void loadCaseOptions()
  }, [])

  useEffect(() => {
    setSelectedCaseId(initialCaseId)
    if (initialCaseId) void loadCase(initialCaseId, false)
    // 案件詳細や一覧から開いたときだけ、その案件を選ぶ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCaseId])

  const totals = useMemo(() => (draft ? contractTotals(draft) : null), [draft])

  async function loadCaseOptions() {
    setLoadingOptions(true)
    const rows: CaseOption[] = []
    for (let from = 0; ; from += 1000) {
      const { data, error: queryError } = await supabase
        .from('cases_with_names')
        .select('case_id, case_no, subject, customer_name, status')
        .order('created_date', { ascending: false })
        .range(from, from + 999)
      if (queryError) {
        setLoadingOptions(false)
        setError(queryError.message)
        return
      }
      rows.push(...((data || []) as CaseOption[]))
      if ((data || []).length < 1000) break
    }
    setCaseOptions(rows)
    setLoadingOptions(false)
  }

  async function loadCase(caseId: string, forceEstimate: boolean) {
    setLoadingCase(true)
    setError('')
    setMessage('')
    try {
      if (!forceEstimate) {
        const existing = await supabase.from('sales_contracts').select('payload').eq('case_id', caseId).maybeSingle()
        if (!existing.error && existing.data?.payload) {
          setDraft(clearFirstPaymentMeetingNote(existing.data.payload as SalesContractDraft))
          setSaved(true)
          setMessage('保存済みの控えを表示しています。')
          return
        }
        if (existing.error && !/schema cache|does not exist|sales_contracts/i.test(existing.error.message)) {
          throw new Error(existing.error.message)
        }
      }

      const { data: caseRow, error: caseError } = await supabase.from('cases').select('*').eq('case_id', caseId).single()
      if (caseError || !caseRow) throw new Error(caseError?.message || '案件が見つかりません')

      let customer: {
        name?: string | null
        postal_code?: string | null
        address1?: string | null
        address2?: string | null
      } | null = null
      if (caseRow.customer_id) {
        const customerColumns = 'name, postal_code, address1, address2'
        const byName = await supabase
          .from('customers')
          .select(customerColumns)
          .eq('name', caseRow.customer_id)
          .maybeSingle()
        customer = byName.data
        if (!customer) {
          const byId = await supabase
            .from('customers')
            .select(customerColumns)
            .eq('id', caseRow.customer_id)
            .maybeSingle()
          customer = byId.error ? null : byId.data
        }
      }

      let staffName = ''
      if (caseRow.staff_id) {
        const { data: staff } = await supabase.from('staffs').select('name').eq('id', caseRow.staff_id).maybeSingle()
        staffName = staff?.name || ''
      }

      const { data: details, error: detailError } = await supabase
        .from('case_details')
        .select('*')
        .eq('case_id', caseId)
        .order('display_order', { ascending: true })
        .order('id', { ascending: true })
      if (detailError) throw new Error(detailError.message)

      const productIds = [...new Set((details || []).map((row) => String(row.product_id || '')).filter(Boolean))]
      const names: Record<string, string> = {}
      if (productIds.length) {
        const { data: products } = await supabase.from('products').select('id, name').in('id', productIds)
        for (const product of products || []) names[String(product.id)] = product.name || ''
      }

      const next = buildSalesContractDraft({
        caseId,
        caseNo: caseRow.case_no != null ? String(caseRow.case_no) : '',
        subject: caseRow.subject || '',
        deliveryPlace: caseRow.delivery_place || '',
        deliveryDeadline: caseRow.delivery_deadline || '',
        deliveryTerms: caseRow.delivery_terms || '',
        paymentTerms: caseRow.payment_terms || '',
        specialDiscount: Number(caseRow.special_discount || 0),
        staffName,
        customerName: customer?.name || caseRow.customer_id || '',
        postalCode: customer?.postal_code || '',
        address1: customer?.address1 || '',
        address2: customer?.address2 || '',
        representative: '',
        details: (details || []).map((row) => ({
          name: row.unregistered_product || names[String(row.product_id || '')] || '',
          spec: row.spec || '',
          quantity: row.quantity,
          unitPrice: row.unit_price,
          amount: row.amount,
          remarks: row.remarks || '',
          excludeFromTotal: Boolean(row.exclude_from_total),
        })),
      })
      setDraft(clearFirstPaymentMeetingNote(next))
      setSaved(false)
      setMessage(forceEstimate ? '見積の内容で入れ直しました。' : '見積から分かる項目を入れました。')
    } catch (e) {
      setError(e instanceof Error ? e.message : '案件を読めませんでした')
    } finally {
      setLoadingCase(false)
    }
  }

  function patch(partial: Partial<SalesContractDraft>) {
    setDraft((current) => (current ? { ...current, ...partial } : current))
    setSaved(false)
  }

  function patchItem(index: number, partial: Partial<ContractItem>) {
    setDraft((current) => {
      if (!current) return current
      const items = current.items.map((item, itemIndex) => (itemIndex === index ? { ...item, ...partial } : item))
      return { ...current, items }
    })
    setSaved(false)
  }

  function patchPayment(index: number, partial: Partial<ContractPayment>) {
    setDraft((current) => {
      if (!current) return current
      const payments = current.payments.map((payment, paymentIndex) =>
        paymentIndex === index ? { ...payment, ...partial } : payment,
      )
      return { ...current, payments }
    })
    setSaved(false)
  }

  async function saveDraft() {
    if (!draft) return
    setError('')
    const totalsNow = contractTotals(draft)
    const { error: saveError } = await supabase.from('sales_contracts').upsert(
      {
        case_id: draft.caseId,
        contract_date: contractDateIso(draft),
        total_amount: totalsNow.total,
        payload: draft,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'case_id' },
    )
    if (saveError) {
      setError(
        /schema cache|does not exist|sales_contracts/i.test(saveError.message)
          ? '売買契約書のテーブルがありません。Supabase で create_sales_contracts.sql を実行してください。'
          : saveError.message,
      )
      return
    }
    setSaved(true)
    setMessage('売買契約書を保存しました。案件から開き直せます。')
  }

  async function downloadExcel() {
    if (!draft) return
    setError('')
    const response = await fetch('/api/sales-contract/excel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ draft }),
    })
    if (!response.ok) {
      const json = await response.json().catch(() => null)
      setError(json?.error || 'Excelの作成に失敗しました')
      return
    }
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `売買契約書_${draft.caseNo || draft.caseId}.xlsx`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div style={{ padding: 24, maxWidth: 1180, margin: '0 auto', color: '#e2e8f0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
        <h1 style={{ margin: 0, fontSize: 22 }}>売買契約書</h1>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Link href="/selectors" style={{ color: '#93c5fd', marginRight: 8 }}>メニューへ戻る</Link>
          <button
            type="button"
            disabled={!draft}
            onClick={() => void saveDraft()}
            style={{
              ...headerButtonStyle,
              background: '#166534',
              border: '1px solid #4ade80',
              opacity: draft ? 1 : 0.45,
              cursor: draft ? 'pointer' : 'not-allowed',
            }}
          >
            保存
          </button>
          <button
            type="button"
            disabled={!draft}
            onClick={() => handlePrint()}
            style={{
              ...headerButtonStyle,
              background: '#1d4ed8',
              border: '1px solid #93c5fd',
              opacity: draft ? 1 : 0.45,
              cursor: draft ? 'pointer' : 'not-allowed',
            }}
          >
            印刷
          </button>
        </div>
      </div>
      <p style={{ color: '#cbd5e1', fontSize: 13 }}>
        見積案件を一覧から選びます。顧客、明細、納品、担当者、支払条件の文章は見積から入ります。契約日、納品期日、支払日はカレンダーで選び和暦で表示します。支払の回数と金額は手入力です。
      </p>

      <label style={{ ...labelStyle, maxWidth: 720, marginBottom: 16 }}>
        見積案件
        <select
          value={selectedCaseId}
          disabled={loadingOptions}
          onChange={(event) => {
            const caseId = event.target.value
            setSelectedCaseId(caseId)
            if (!caseId) {
              setDraft(null)
              setMessage('')
              setSaved(false)
              return
            }
            void loadCase(caseId, false)
          }}
          style={inputStyle}
        >
          <option value="">{loadingOptions ? '案件を読み込み中…' : '選択してください'}</option>
          {caseOptions.map((row) => (
            <option key={row.case_id} value={row.case_id}>
              {caseOptionLabel(row)}
            </option>
          ))}
        </select>
      </label>

      {loadingCase && <p>読み込み中…</p>}
      {message && <p style={{ color: '#86efac' }}>{message}</p>}
      {error && <p style={{ color: '#fca5a5' }}>{error}</p>}

      {draft && (
        <>
          <p style={{ fontSize: 13, color: '#fde68a' }}>
            見積から入った項目: {draft.filledFrom.join('、') || 'なし'}
          </p>
          {draft.warnings.map((warning) => (
            <p key={warning} style={{ fontSize: 13, color: '#fdba74', margin: '4px 0' }}>{warning}</p>
          ))}
          <p style={{ fontSize: 13 }}>
            案件 {draft.caseNo || draft.caseId} {draft.subject}　
            税抜 {totals ? yen(totals.exTax) : ''}　消費税 {totals ? yen(totals.tax) : ''}　合計 {totals ? yen(totals.total) : ''}
            {saved ? '　保存済み' : ''}
          </p>

          <section style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12 }}>
            <label style={{ ...labelStyle, gridColumn: 'span 2' }}>契約日
              <WarekiDateField
                ariaLabel="契約日"
                year={draft.contractYear}
                month={draft.contractMonth}
                day={draft.contractDay}
                onChange={(parts) => patch({ contractYear: parts.year, contractMonth: parts.month, contractDay: parts.day })}
              />
            </label>
            <label style={labelStyle}>買主郵便番号
              <input style={inputStyle} value={draft.buyerPostal} onChange={(event) => patch({ buyerPostal: event.target.value })} />
            </label>
            <label style={{ ...labelStyle, gridColumn: 'span 2' }}>買主 住所
              <input style={inputStyle} value={draft.buyerAddress} onChange={(event) => patch({ buyerAddress: event.target.value })} />
            </label>
            <label style={{ ...labelStyle, gridColumn: 'span 2' }}>買主 氏名
              <input style={inputStyle} value={draft.buyerName} onChange={(event) => patch({ buyerName: event.target.value })} />
            </label>
            <label style={{ ...labelStyle, gridColumn: 'span 2' }}>買主 住所2
              <input style={inputStyle} value={draft.buyerAddress2} onChange={(event) => patch({ buyerAddress2: event.target.value })} />
            </label>
            <label style={{ ...labelStyle, gridColumn: 'span 2' }}>買主 氏名2
              <input style={inputStyle} value={draft.buyerName2} onChange={(event) => patch({ buyerName2: event.target.value })} />
            </label>
            <label style={{ ...labelStyle, gridColumn: 'span 2' }}>売主 住所
              <input style={inputStyle} value={draft.sellerAddress} onChange={(event) => patch({ sellerAddress: event.target.value })} />
            </label>
            <label style={labelStyle}>売主 社名
              <input style={inputStyle} value={draft.sellerCompany} onChange={(event) => patch({ sellerCompany: event.target.value })} />
            </label>
            <label style={labelStyle}>売主 担当者
              <input style={inputStyle} value={draft.sellerStaff} onChange={(event) => patch({ sellerStaff: event.target.value })} />
            </label>
          </section>

          <h2 style={{ fontSize: 16, marginTop: 20, marginBottom: 8 }}>型式・数量・価格</h2>
          <div style={sheetFrame}>
            <table style={sheetTable}>
              <thead>
                <tr>
                  {['型式', '数量', '単価', '金額', '備考'].map((head) => (
                    <th key={head} style={{ ...sheetTh, textAlign: head === '型式' || head === '備考' ? 'left' : 'right' }}>{head}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {draft.items.map((item, index) => {
                  const qty = Number(String(item.qty).replace(/,/g, ''))
                  const price = Number(String(item.unitPrice).replace(/,/g, ''))
                  const amount = Number.isFinite(qty) && Number.isFinite(price) && (item.qty !== '' || item.unitPrice !== '') ? qty * price : null
                  return (
                    <tr key={index}>
                      <td style={sheetTd}><input style={cellInput} value={item.model} onChange={(event) => patchItem(index, { model: event.target.value })} /></td>
                      <td style={{ ...sheetTd, width: 88 }}><input style={{ ...cellInput, textAlign: 'right' }} value={item.qty} onChange={(event) => patchItem(index, { qty: event.target.value })} /></td>
                      <td style={{ ...sheetTd, width: 120 }}><input style={{ ...cellInput, textAlign: 'right' }} value={item.unitPrice} onChange={(event) => patchItem(index, { unitPrice: event.target.value })} /></td>
                      <td style={{ ...sheetTd, width: 130, textAlign: 'right', whiteSpace: 'nowrap' }}>{amount == null ? '' : yen(amount)}</td>
                      <td style={sheetTd}><input style={cellInput} value={item.remark} onChange={(event) => patchItem(index, { remark: event.target.value })} /></td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} style={{ ...sheetTd, textAlign: 'right', background: '#111827' }}>
                    消費税（
                    <input
                      aria-label="消費税率"
                      value={draft.taxRate}
                      onChange={(event) => patch({ taxRate: event.target.value })}
                      style={{ ...inputStyle, width: 56, display: 'inline-block', margin: '0 4px', textAlign: 'right' }}
                    />
                    %）
                  </td>
                  <td style={{ ...sheetTd, textAlign: 'right', whiteSpace: 'nowrap', background: '#111827' }}>{totals ? yen(totals.tax) : ''}</td>
                  <td style={{ ...sheetTd, background: '#111827' }} />
                </tr>
                <tr>
                  <td colSpan={3} style={{ ...sheetTd, textAlign: 'right', fontWeight: 700, background: '#111827' }}>合計</td>
                  <td style={{ ...sheetTd, textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap', background: '#111827' }}>{totals ? yen(totals.total) : ''}</td>
                  <td style={{ ...sheetTd, background: '#111827' }} />
                </tr>
              </tfoot>
            </table>
          </div>

          <h2 style={{ fontSize: 16 }}>納品期日・引渡場所</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 280px) 1fr', gap: 8 }}>
            <WarekiDateField
              ariaLabel="納品期日"
              year={draft.deliveryYear}
              month={draft.deliveryMonth}
              day={draft.deliveryDay}
              onChange={(parts) => patch({ deliveryYear: parts.year, deliveryMonth: parts.month, deliveryDay: parts.day })}
            />
            <input style={inputStyle} value={draft.deliveryPlace} onChange={(event) => patch({ deliveryPlace: event.target.value })} placeholder="引渡場所" />
          </div>

          <h2 style={{ fontSize: 16, marginBottom: 8 }}>代金決済</h2>
          {draft.paymentTermsNote && (
            <p style={{ fontSize: 13, color: '#cbd5e1', marginTop: 0 }}>見積の支払条件: {draft.paymentTermsNote}</p>
          )}
          <div style={sheetFrame}>
            <table style={sheetTable}>
              <thead>
                <tr>
                  {['区分', '支払日', '金額', '支払方法', '備考'].map((head) => (
                    <th key={head} style={{ ...sheetTh, textAlign: head === '金額' ? 'right' : 'left' }}>{head}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {draft.payments.map((payment, index) => (
                  <tr key={index}>
                    <td style={{ ...sheetTd, width: 110 }}>
                      {index < 4 ? (
                        <span>{payment.label}</span>
                      ) : (
                        <input style={cellInput} value={payment.label} onChange={(event) => patchPayment(index, { label: event.target.value })} />
                      )}
                    </td>
                    <td style={{ ...sheetTd, width: 148 }}>
                      <WarekiDateField
                        compact
                        ariaLabel={`${payment.label || '支払'}の支払日`}
                        year={payment.year}
                        month={payment.month}
                        day={payment.day}
                        onChange={(parts) => patchPayment(index, parts)}
                      />
                    </td>
                    <td style={{ ...sheetTd, width: 120 }}><input style={{ ...cellInput, textAlign: 'right' }} value={payment.amount} onChange={(event) => patchPayment(index, { amount: event.target.value })} /></td>
                    <td style={sheetTd}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: 6, padding: '6px 8px', width: 'fit-content' }}>
                        {PAYMENT_METHODS.map((method) => {
                          const selected = (payment.methods || []).includes(method)
                          return (
                            <label key={method} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, whiteSpace: 'nowrap' }}>
                              <input
                                type="checkbox"
                                checked={selected}
                                aria-label={`${payment.label || '支払'}の${method}`}
                                onChange={(event) => {
                                  const current = payment.methods || []
                                  const next = event.target.checked
                                    ? [...current, method]
                                    : current.filter((item) => item !== method)
                                  patchPayment(index, {
                                    methods: PAYMENT_METHODS.filter((item) => next.includes(item)),
                                  })
                                }}
                              />
                              {method}
                            </label>
                          )
                        })}
                      </div>
                    </td>
                    <td style={sheetTd}><input style={cellInput} value={payment.remark} onChange={(event) => patchPayment(index, { remark: event.target.value })} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 16, alignItems: 'center' }}>
            <button type="button" onClick={() => void loadCase(draft.caseId, true)} style={{ ...headerButtonStyle, background: '#334155', border: '1px solid #94a3b8' }}>見積から入れ直す</button>
            <button type="button" onClick={() => void downloadExcel()} style={{ ...headerButtonStyle, background: '#334155', border: '1px solid #94a3b8' }}>Excelをダウンロード</button>
            <Link href={`/cases/approval/${draft.caseId}`} style={{ color: '#93c5fd' }}>案件詳細</Link>
          </div>
          <p style={{ fontSize: 12, color: '#cbd5e1' }}>
            印刷はA4縦です。印刷画面で両面（長辺とじ）を選ぶと、裏面が売買約款になります。
          </p>
          <div style={{ position: 'absolute', left: -99999, top: 0 }}>
            <SalesContractPrint ref={printRef} draft={draft} />
          </div>
        </>
      )}
    </div>
  )
}

export default function SalesContractPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24, color: '#e2e8f0' }}>読み込み中…</div>}>
      <SalesContractEditor />
    </Suspense>
  )
}
