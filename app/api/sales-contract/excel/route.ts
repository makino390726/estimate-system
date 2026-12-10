import { NextResponse } from 'next/server'
import path from 'path'
import ExcelJS from 'exceljs'
import { contractCellValues, type SalesContractDraft } from '@/lib/salesContract'

export const runtime = 'nodejs'

function isDraft(value: unknown): value is SalesContractDraft {
  if (!value || typeof value !== 'object') return false
  const draft = value as SalesContractDraft
  return typeof draft.caseId === 'string' && Array.isArray(draft.items) && Array.isArray(draft.payments)
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  if (!isDraft(body?.draft)) {
    return NextResponse.json({ error: '契約データがありません' }, { status: 400 })
  }

  const draft = body.draft
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.readFile(path.join(process.cwd(), 'public', 'templates', 'sales-contract-pc2020.xlsx'))
  const sheet = workbook.getWorksheet('控え')
  const original = workbook.getWorksheet('本紙')
  if (!sheet || !original) {
    return NextResponse.json({ error: '売買契約書の様式シートがありません' }, { status: 500 })
  }

  for (const [address, value] of Object.entries(contractCellValues(draft))) {
    sheet.getCell(address).value = value
  }
  for (let row = 17; row <= 25; row += 1) {
    original.getCell(`AH${row}`).value = { formula: `控え!AH${row}` }
  }
  workbook.calcProperties.fullCalcOnLoad = true

  const buffer = await workbook.xlsx.writeBuffer()
  const fileName = `売買契約書_${draft.caseNo || draft.caseId}.xlsx`
  return new NextResponse(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    },
  })
}
