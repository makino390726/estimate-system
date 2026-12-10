import { forwardRef, type CSSProperties } from 'react'
import { contractTotals, formatReiwaDate, PAYMENT_METHODS, type SalesContractDraft } from '@/lib/salesContract'

const PAGE_W = 190
const thin = '0.6px solid #000'
const thick = '1.3px solid #000'
const font = '"Yu Gothic", "YuGothic", Meiryo, sans-serif'

const TERMS: { article: string; lines: string[] }[] = [
  { article: '第１条', lines: ['表記購入製品の所有権を取得するのは、価格全額の決済を完了した時であることを条件として契約します。'] },
  {
    article: '第２条',
    lines: [
      '表記製品の所有権は売主にあるので、代金決済まで、買主は納入場所に於て製品を保管し、製品の用法に従って使用します。',
      '買主は所有権を取得するまでは、物品を譲渡し、また担保権の目的とし、または、第三者の権利の目的とすることは出来ません。',
    ],
  },
  { article: '第３条', lines: ['買主は、表記手形の呈示を受けることなく、手形所持人以外に支払い、それがため事故発生したる場合には、支払の義務を免れることが出来ません。'] },
  { article: '第４条', lines: ['製品に万一故障を生じた場合には、売主側の製作上の責任により１ヶ年の補償故障は無償にて修理し、それ以外は有償とします。'] },
  { article: '第５条', lines: ['買主は、製品の所有権を取得するまでに、売主の責に帰さない事由によって製品が滅失または毀損した場合の危険を負担し、かつ支払の義務を有するものとします。'] },
  { article: '第６条', lines: ['買主が差押え、破産、税金滞納などにより処分を受けた場合、また経済的事情著しく悪化し、将来における支払不能が明瞭に予測される際には期限の利益を失い、売主の要求に応じ、表記手形と引換に手形額面金額の支払をせねばなりません。'] },
  { article: '第７条', lines: ['上記契約不履行の際には、売主は法定の手続によらずして、表記製品を引戻し得る。社会通念において、相当とせられる引戻しの手段および方法については、買主は何らかの異議を申立てません。引戻し行為について、民事、刑事の責任は生じないことに合意します。'] },
  { article: '第８条', lines: ['買主は支払の遅延したる時は、遅怠日数に応じ、日歩３銭の遅延損害金を売主に支払うことに合意します。'] },
  { article: '第９条', lines: ['契約不履行により本契約が失効する際には、本製品の使用料、損耗料、違約損害金の支払をせねばなりません。但し、本製品の評価額に応じて返金する場合もあります。'] },
  { article: '第１０条', lines: ['本契約に基づく争訟は、売主の住所最寄りの裁判所その管轄権を有することに合意します。'] },
  { article: '第１１条', lines: ['本契約書は２通作成し、各々１通所有致します。'] },
]

function yen(value: number) {
  if (!Number.isFinite(value)) return ''
  return Math.round(value).toLocaleString('ja-JP')
}

function postalText(postal: string) {
  const digits = postal.replace(/\D/g, '')
  if (digits.length === 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`
  return digits
}

function lineAmount(qty: string, unitPrice: string) {
  if (qty === '' && unitPrice === '') return null
  const quantity = Number(String(qty).replace(/,/g, ''))
  const price = Number(String(unitPrice).replace(/,/g, ''))
  if (!Number.isFinite(quantity) || !Number.isFinite(price)) return null
  return quantity * price
}

function reiwaOrBlank(parts: { year: string; month: string; day: string }) {
  return formatReiwaDate(parts) || '令和　　年　　月　　日'
}

const cell: CSSProperties = {
  border: thin,
  padding: '0.4mm 1mm',
  verticalAlign: 'middle',
  whiteSpace: 'normal',
  overflowWrap: 'anywhere',
  lineHeight: 1.2,
  fontSize: '8.5pt',
}

const headCell: CSSProperties = {
  ...cell,
  borderTop: thick,
  textAlign: 'center',
  fontSize: '8.5pt',
  letterSpacing: '0.15em',
}

function MethodMarks({ selected }: { selected: string[] }) {
  return (
    <span style={{ display: 'flex', justifyContent: 'space-between', gap: '1.5mm', whiteSpace: 'nowrap', fontSize: '8pt', lineHeight: 1 }}>
      {PAYMENT_METHODS.map((method) => {
        const on = selected.includes(method)
        return (
          <span key={method}>
            <span style={{ display: 'inline-block', width: '3.2mm', textAlign: 'center' }}>{on ? '■' : '□'}</span>
            {method}
          </span>
        )
      })}
    </span>
  )
}

const SalesContractPrint = forwardRef<HTMLDivElement, { draft: SalesContractDraft }>(function SalesContractPrint({ draft }, ref) {
  const totals = contractTotals(draft)
  const items = Array.from({ length: 9 }, (_, index) => draft.items[index] || { model: '', qty: '', unitPrice: '', remark: '' })
  const payments = Array.from({ length: 10 }, (_, index) => draft.payments[index] || { label: '', year: '', month: '', day: '', amount: '', methods: [], remark: '' })
  const paymentSum = payments.reduce((sum, payment) => sum + (Number(String(payment.amount).replace(/,/g, '')) || 0), 0)
  const labelCell: CSSProperties = { width: '14mm', textAlign: 'center', padding: '0.6mm 0', verticalAlign: 'bottom', whiteSpace: 'nowrap' }
  const valueCell: CSSProperties = { borderBottom: thin, padding: '0.6mm 1.2mm', verticalAlign: 'bottom', whiteSpace: 'normal', overflowWrap: 'anywhere' }

  return (
    <div ref={ref} className="sales-contract-print" style={{ width: `${PAGE_W}mm`, color: '#000', background: '#fff', fontFamily: font }}>
      <section className="contract-face" style={{ width: `${PAGE_W}mm`, fontSize: '9.5pt', lineHeight: 1.25 }}>
        <div style={{ textAlign: 'center', fontSize: '16pt', fontWeight: 700, letterSpacing: '0.55em', margin: '0 0 1mm' }}>売買契約書</div>
        <div style={{ textAlign: 'right', marginBottom: '1.5mm' }}>{reiwaOrBlank({ year: draft.contractYear, month: draft.contractMonth, day: draft.contractDay })}</div>

        <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', marginBottom: '1mm' }}>
          <colgroup>
            <col style={{ width: '16mm' }} />
            <col />
            <col style={{ width: '16mm' }} />
            <col />
          </colgroup>
          <tbody>
            <tr>
              <td style={{ ...labelCell, fontWeight: 700, verticalAlign: 'middle' }}>〈買主〉</td>
              <td style={{ padding: '0.4mm 1.2mm' }}>{postalText(draft.buyerPostal) ? `〒${postalText(draft.buyerPostal)}` : '〒'}</td>
              <td style={{ ...labelCell, fontWeight: 700, verticalAlign: 'middle' }}>〈売主〉</td>
              <td />
            </tr>
            <tr>
              <td style={labelCell}>住所</td>
              <td style={valueCell}>{draft.buyerAddress}</td>
              <td style={labelCell}>住所</td>
              <td style={valueCell}>{draft.sellerAddress}</td>
            </tr>
            <tr>
              <td style={labelCell}>氏名</td>
              <td style={valueCell}>{draft.buyerName}</td>
              <td style={labelCell}>社名</td>
              <td style={valueCell}>{draft.sellerCompany}</td>
            </tr>
            <tr>
              <td style={labelCell}>住所</td>
              <td style={valueCell}>{draft.buyerAddress2}</td>
              <td style={labelCell}>担当者</td>
              <td style={valueCell}>{draft.sellerStaff}</td>
            </tr>
            <tr>
              <td style={labelCell}>氏名</td>
              <td style={{ ...valueCell, borderBottom: undefined }}>{draft.buyerName2}</td>
              <td />
              <td style={{ textAlign: 'right', verticalAlign: 'middle' }}>
                <span style={{ display: 'inline-block', minWidth: '48mm', borderTop: thin, borderBottom: thin, padding: '0.6mm 2mm', textAlign: 'left', fontSize: '13pt', fontWeight: 700 }}>
                  ￥ {yen(totals.total)}
                </span>
              </td>
            </tr>
          </tbody>
        </table>

        <p style={{ margin: '1.5mm 0 1.5mm', fontSize: '9pt' }}>下記の通り商品売買契約を締結いたし、裏面記載の売買約款を承認の上、本契約を履行致します。</p>

        <div style={{ fontWeight: 700, marginBottom: '0.8mm' }}>１．製品の型式数量、価格</div>
        <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', marginBottom: '2mm' }}>
          <colgroup>
            <col style={{ width: '8mm' }} />
            <col />
            <col style={{ width: '16mm' }} />
            <col style={{ width: '26mm' }} />
            <col style={{ width: '28mm' }} />
            <col style={{ width: '28mm' }} />
          </colgroup>
          <thead>
            <tr>
              <th style={{ ...headCell, borderLeft: thick }} />
              <th style={headCell}>型　式</th>
              <th style={headCell}>数量</th>
              <th style={headCell}>単　価</th>
              <th style={headCell}>金　額</th>
              <th style={{ ...headCell, borderRight: thick }}>備　考</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => {
              const amount = lineAmount(item.qty, item.unitPrice)
              const price = item.unitPrice === '' ? '' : yen(Number(String(item.unitPrice).replace(/,/g, '')))
              return (
                <tr key={index} style={{ height: '6.2mm' }}>
                  {index === 0 ? (
                    <td rowSpan={10} style={{ ...cell, borderLeft: thick, borderBottom: thick, textAlign: 'center', writingMode: 'vertical-rl', letterSpacing: '0.4em' }}>
                      購入品
                    </td>
                  ) : null}
                  <td style={cell}>{item.model}</td>
                  <td style={{ ...cell, textAlign: 'right' }}>{item.qty}</td>
                  <td style={{ ...cell, textAlign: 'right' }}>{price}</td>
                  <td style={{ ...cell, textAlign: 'right' }}>{amount == null ? '' : yen(amount)}</td>
                  <td style={{ ...cell, borderRight: thick }}>{item.remark}</td>
                </tr>
              )
            })}
            <tr style={{ height: '6.2mm' }}>
              <td style={{ ...cell, textAlign: 'center' }} colSpan={2}>
                消費税（{draft.taxRate || '10'}％）
              </td>
              <td style={cell} />
              <td style={{ ...cell, textAlign: 'right' }}>{yen(totals.tax)}</td>
              <td style={{ ...cell, borderRight: thick }} />
            </tr>
            <tr style={{ height: '6.4mm' }}>
              <td style={{ ...cell, borderLeft: thick, borderBottom: thick, borderTop: thick, textAlign: 'center', fontWeight: 700 }} colSpan={4}>
                合　計
              </td>
              <td style={{ ...cell, borderBottom: thick, borderTop: thick, textAlign: 'right', fontWeight: 700 }}>{yen(totals.total)}</td>
              <td style={{ ...cell, borderRight: thick, borderBottom: thick, borderTop: thick }} />
            </tr>
          </tbody>
        </table>

        <div style={{ fontWeight: 700, marginBottom: '0.8mm' }}>２．納品期日・引渡場所</div>
        <div style={{ display: 'flex', gap: '4mm', marginBottom: '2mm', fontSize: '9pt' }}>
          <span style={{ whiteSpace: 'nowrap' }}>納品期日：{reiwaOrBlank({ year: draft.deliveryYear, month: draft.deliveryMonth, day: draft.deliveryDay })}</span>
          <span style={{ flex: 1, borderBottom: thin, paddingBottom: '0.3mm', overflowWrap: 'anywhere' }}>引渡場所：{draft.deliveryPlace}</span>
        </div>

        <div style={{ fontWeight: 700, marginBottom: '0.8mm' }}>３．代金決済</div>
        <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', marginBottom: '2mm' }}>
          <colgroup>
            <col style={{ width: '16mm' }} />
            <col style={{ width: '38mm' }} />
            <col style={{ width: '26mm' }} />
            <col style={{ width: '62mm' }} />
            <col />
          </colgroup>
          <thead>
            <tr>
              <th style={{ ...headCell, borderLeft: thick }} />
              <th style={{ ...headCell, letterSpacing: 0, fontSize: '7.5pt' }}>御支払年月日（手形の場合は期日）</th>
              <th style={headCell}>金　額</th>
              <th style={headCell}>支払方法</th>
              <th style={{ ...headCell, borderRight: thick }}>備　考</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((payment, index) => {
              const amount = payment.amount === '' ? '' : yen(Number(String(payment.amount).replace(/,/g, '')))
              return (
                <tr key={index} style={{ height: '6mm' }}>
                  <td style={{ ...cell, borderLeft: thick, textAlign: 'center' }}>{payment.label}</td>
                  <td style={{ ...cell, textAlign: 'center', whiteSpace: 'nowrap' }}>{reiwaOrBlank({ year: payment.year, month: payment.month, day: payment.day })}</td>
                  <td style={{ ...cell, textAlign: 'right' }}>{amount}</td>
                  <td style={cell}>
                    <MethodMarks selected={payment.methods || []} />
                  </td>
                  <td style={{ ...cell, borderRight: thick }}>{payment.remark}</td>
                </tr>
              )
            })}
            <tr style={{ height: '6.2mm' }}>
              <td style={{ ...cell, borderLeft: thick, borderBottom: thick, borderTop: thick, textAlign: 'center', fontWeight: 700 }} colSpan={2}>
                合　計
              </td>
              <td style={{ ...cell, borderBottom: thick, borderTop: thick, textAlign: 'right', fontWeight: 700 }}>{yen(paymentSum)}</td>
              <td style={{ ...cell, borderBottom: thick, borderTop: thick }} />
              <td style={{ ...cell, borderRight: thick, borderBottom: thick, borderTop: thick }} />
            </tr>
          </tbody>
        </table>

        <p style={{ margin: '1mm 0 0.4mm', fontSize: '8pt' }}>毎度格別のお引立を賜り厚く御礼申しあげます。この度も三州の製品をお買上げいただき誠にありがとうございます。</p>
        <p style={{ margin: '0.4mm 0', fontSize: '8pt' }}>本契約に関する約款を裏面に記載してありますので、必ずお読み下さる様お願いします。</p>
        <p style={{ margin: '0.4mm 0 0', fontSize: '8pt' }}>尚、本契約書は大切に保存して下さい。万一、本契約書紛失の場合は、すみやかに弊社にお届け下さい。</p>
      </section>

      <section className="contract-back" style={{ width: `${PAGE_W}mm`, paddingTop: '4mm' }}>
        <h1 style={{ margin: '0 0 4mm', textAlign: 'center', fontSize: '14pt', letterSpacing: '0.6em', fontWeight: 700 }}>売買約款</h1>
        {TERMS.map((term) => (
          <div key={term.article} style={{ display: 'flex', gap: '3mm', marginBottom: '2.4mm', fontSize: '9pt', lineHeight: 1.45 }}>
            <div style={{ width: '16mm', flex: '0 0 16mm', fontWeight: 700 }}>{term.article}</div>
            <div style={{ flex: 1 }}>
              {term.lines.map((line) => (
                <div key={line}>{line}</div>
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  )
})

export default SalesContractPrint
