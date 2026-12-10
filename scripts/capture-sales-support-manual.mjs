/**
 * sanshu sales support 説明書用の画面と印刷イメージ
 * 用法: node scripts/capture-sales-support-manual.mjs
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import puppeteer from 'puppeteer'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..')
const OUT_DIR = path.join(ROOT, 'docs', 'manual', 'sales-support')
const BASE = (process.env.MANUAL_BASE_URL || 'https://estimate-system-ten.vercel.app').replace(/\/$/, '')
const CASE_ID = process.env.MANUAL_CASE_ID || '1a25321e81f1e45b'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const SCREENS = [
  { file: '00-menu', path: '/selectors', title: 'メインメニュー' },
  { file: '01-estimate', path: '/cases/new', title: '見積書作成' },
  { file: '02-contract', path: `/cases/sales-contract?caseId=${CASE_ID}`, title: '売買契約書', waitText: '印刷' },
  { file: '03-cases', path: '/cases/list', title: '案件一覧', waitText: '案件' },
  { file: '04-deal-rank', path: '/cases/deal-rank', title: '営業活動', waitText: '商談中' },
  { file: '05-service-repair', path: '/service-repair-reports', title: '出張修理管理表' },
  { file: '06-weak-points', path: '/service-repair-reports/weak-points', title: '修理ダッシュボード' },
  { file: '07-repair-requests', path: '/repair-requests', title: '修理案件管理' },
  { file: '08-repair-sales', path: '/repair-sales-processing', title: '部品等売上処理' },
  { file: '09-machine-cards', path: '/machine-cards', title: '機械カルテ' },
  { file: '10-repair-dashboard', path: '/repair-dashboard', title: '故障分析' },
  { file: '11-lineworks', path: '/lineworks-staff-notify', title: 'LINE WORKS連携' },
  { file: '12-order-new', path: '/cases/new/order', title: '注文書作成' },
  { file: '13-orders', path: '/cases/orders', title: '注文受付確認' },
  { file: '14-products', path: '/products', title: '商品検索' },
  { file: '15-products-import', path: '/products/price_import', title: '商品マスタ取込' },
  { file: '16-customer-karte', path: '/customer-register', title: '顧客カルテ' },
  { file: '17-customers', path: '/customers/select', title: '顧客マスタ' },
  { file: '18-staffs', path: '/staffs', title: '担当者マスタ' },
  { file: '19-warehouses', path: '/wfrehouses', title: '倉庫登録' },
  { file: '20-stock', path: '/warehouses/stock', title: '在庫一覧' },
  { file: '21-performance', path: '/plan/staff_performance', title: '担当者別実績表', waitText: '実績' },
  { file: '22-plan', path: '/plan', title: '製造計画一覧' },
  { file: '23-annual-sheet', path: '/plan/annual/sheet', title: '年度計画シート' },
  { file: '24-annual', path: '/plan/annual', title: '年度計画進捗' },
  { file: '25-quota', path: '/plan/annual/quota', title: '営業所ノルマ' },
  { file: '26-sales-analysis', path: '/plan/sales-analysis', title: '売上分析' },
  { file: '27-approval', path: `/cases/approval/${CASE_ID}`, title: '案件詳細', waitText: '印刷' },
]

async function openPage(page, route, waitText) {
  await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await sleep(2500)
  if (!waitText) return
  const started = Date.now()
  while (Date.now() - started < 15000) {
    const hit = await page.evaluate((text) => document.body.innerText.includes(text), waitText)
    if (hit) return
    await sleep(500)
  }
}

async function shotViewport(page, file) {
  await page.screenshot({ path: path.join(OUT_DIR, `${file}.png`), fullPage: false })
}

async function shotBox(page, file, maxHeight = 1280) {
  const box = await page.evaluate(() => {
    const el = document.querySelector('[data-manual-print="1"]')
    if (!el) return null
    const rect = el.getBoundingClientRect()
    return { x: Math.max(0, rect.x), y: Math.max(0, rect.y), width: rect.width, height: rect.height }
  })
  if (!box || box.width < 20 || box.height < 20) throw new Error('印刷範囲が取れません')
  const viewport = page.viewport()
  await page.screenshot({
    path: path.join(OUT_DIR, `${file}.png`),
    clip: {
      x: box.x,
      y: box.y,
      width: Math.min(box.width, viewport.width - box.x),
      height: Math.min(box.height, maxHeight, viewport.height - box.y),
    },
  })
}

async function reveal(page, finderSource) {
  const ok = await page.evaluate((source) => {
    const finder = new Function(`return (${source})`)()
    const el = finder()
    if (!el) return false
    let node = el
    while (node.parentElement && node.parentElement !== document.body) {
      const left = parseFloat(getComputedStyle(node.parentElement).left)
      if (getComputedStyle(node.parentElement).position === 'absolute' && left < -100) {
        node = node.parentElement
        break
      }
      node = node.parentElement
    }
    node.style.position = 'fixed'
    node.style.left = '0px'
    node.style.top = '0px'
    node.style.zIndex = '100000'
    node.style.background = '#fff'
    node.style.overflow = 'hidden'
    node.setAttribute('data-manual-print', '1')
    return true
  }, finderSource)
  if (!ok) throw new Error('印刷ノードがありません')
  await sleep(400)
}

async function clickButton(page, label) {
  const clicked = await page.evaluate((text) => {
    const button = [...document.querySelectorAll('button')].find((el) => el.textContent.replace(/\s/g, '').includes(text.replace(/\s/g, '')))
    if (!button) return false
    button.click()
    return true
  }, label)
  if (!clicked) throw new Error(`ボタンがありません: ${label}`)
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
  const manifest = []

  const record = async (file, title, fn) => {
    try {
      await fn()
      manifest.push({ file: `${file}.png`, title, status: 'ok' })
      console.log(`OK  ${file}.png  ${title}`)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      manifest.push({ file: `${file}.png`, title, status: 'fail', error: message })
      console.error(`NG  ${file}  ${message}`)
    }
  }

  for (const item of SCREENS) {
    await record(item.file, item.title, async () => {
      await openPage(page, item.path, item.waitText)
      await shotViewport(page, item.file)
    })
  }

  await page.setViewport({ width: 1600, height: 1400, deviceScaleFactor: 1 })

  await record('02-contract-print', '売買契約書 印刷（表面）', async () => {
    await openPage(page, `/cases/sales-contract?caseId=${CASE_ID}`, '売買契約書')
    await reveal(page, '() => document.querySelector(".contract-face")')
    await shotBox(page, '02-contract-print', 1100)
  })

  await record('02-contract-terms', '売買契約書 印刷（裏面・売買約款）', async () => {
    await openPage(page, `/cases/sales-contract?caseId=${CASE_ID}`, '売買契約書')
    await reveal(page, '() => document.querySelector(".contract-back")')
    await shotBox(page, '02-contract-terms', 1100)
  })

  await record('01-estimate-print', '見積書 印刷', async () => {
    await openPage(page, `/cases/approval/${CASE_ID}`, '印刷')
    await clickButton(page, '🖨️印刷')
    await page.waitForSelector('.estimate-print', { timeout: 15000 })
    await reveal(page, '() => document.querySelector(".estimate-print")')
    await shotBox(page, '01-estimate-print', 1200)
  })

  await record('04-deal-rank-print', '営業活動 印刷', async () => {
    await openPage(page, '/cases/deal-rank', '商談中')
    await reveal(page, '() => [...document.querySelectorAll("h1")].find((el) => el.textContent.includes("案件見込み区分一覧"))')
    await shotBox(page, '04-deal-rank-print', 1100)
  })

  await record('03-cases-print', '案件明細表 印刷', async () => {
    await openPage(page, '/cases/list', '案件明細表')
    await page.evaluate(() => {
      window.print = () => {}
    })
    await clickButton(page, '案件明細表PDF印刷')
    const started = Date.now()
    let ready = false
    while (Date.now() - started < 20000) {
      ready = await page.evaluate(() => [...document.querySelectorAll('h1')].some((el) => el.textContent.includes('案件明細表')))
      if (ready) break
      await sleep(400)
    }
    if (!ready) throw new Error('案件明細表が描画されません')
    await reveal(page, '() => [...document.querySelectorAll("h1")].find((el) => el.textContent.includes("案件明細表"))')
    await shotBox(page, '03-cases-print', 900)
  })

  await record('03-contract-report-print', '受注・完了 印刷', async () => {
    await openPage(page, '/cases/list', '受注・完了')
    await page.evaluate(() => {
      window.print = () => {}
    })
    await clickButton(page, '受注・完了PDF印刷')
    const started = Date.now()
    let ready = false
    while (Date.now() - started < 20000) {
      ready = await page.evaluate(() => document.body.innerText.includes('受注・完了一覧'))
      if (ready) break
      await sleep(400)
    }
    if (!ready) throw new Error('受注・完了一覧が描画されません')
    await reveal(page, '() => [...document.querySelectorAll("h1")].find((el) => el.textContent.includes("受注・完了一覧"))')
    await shotBox(page, '03-contract-report-print', 900)
  })

  await record('13-orders-print', '注文書 印刷', async () => {
    await openPage(page, '/cases/orders', '注文')
    await clickButton(page, '表示')
    await sleep(800)
    await clickButton(page, 'PDF印刷')
    await sleep(1200)
    await reveal(page, '() => document.querySelector("h2") && [...document.querySelectorAll("h2")].some((el) => /注文書|倉庫移動/.test(el.textContent)) ? document.querySelector("[data-manual-print], .estimate-print") || [...document.querySelectorAll("div")].find((el) => el.textContent.includes("注文書") && el.querySelector("table")) : null')
    await shotBox(page, '13-orders-print', 1100)
  })

  await record('21-performance-print', '担当者別実績 印刷', async () => {
    await openPage(page, '/plan/staff_performance', '担当者')
    await sleep(2000)
    await reveal(page, '() => document.querySelector("table")?.closest("div")')
    await shotBox(page, '21-performance-print', 900)
  })

  await record('22-plan-print', '製造計画 印刷', async () => {
    await openPage(page, '/plan', '製造')
    await clickButton(page, '検索')
    await sleep(2500)
    await shotViewport(page, '22-plan')
    await reveal(page, '() => document.querySelector("table")?.parentElement')
    await shotBox(page, '22-plan-print', 900)
  })

  await record('24-annual-print', '年度計画進捗 印刷', async () => {
    await openPage(page, '/plan/annual', '年度')
    await page.emulateMediaType('print')
    await sleep(600)
    await reveal(page, '() => document.querySelector(".annual-progress-print")')
    await shotBox(page, '24-annual-print', 1000)
    await page.emulateMediaType('screen')
  })

  await browser.close()
  fs.writeFileSync(
    path.join(OUT_DIR, 'manifest.json'),
    JSON.stringify({ capturedAt: new Date().toISOString(), baseUrl: BASE, pages: manifest }, null, 2),
    'utf8',
  )
  const failed = manifest.filter((item) => item.status === 'fail').length
  console.log(`\n完了: 成功 ${manifest.length - failed} / 失敗 ${failed} → ${OUT_DIR}`)
  if (failed) process.exitCode = 1
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
