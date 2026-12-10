import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import puppeteer from 'puppeteer'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.join(__dirname, '..', 'docs', 'manual', 'sales-support')
const BASE = 'https://estimate-system-ten.vercel.app'
const CASE_ID = '1a25321e81f1e45b'
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function pin(page, selector) {
  const ok = await page.evaluate((sel) => {
    const el = document.querySelector(sel)
    if (!el) return false
    el.style.position = 'fixed'
    el.style.left = '0px'
    el.style.top = '0px'
    el.style.zIndex = '100000'
    el.style.background = '#fff'
    el.style.margin = '0'
    el.setAttribute('data-manual-print', '1')
    return true
  }, selector)
  if (!ok) throw new Error(`見つかりません: ${selector}`)
  await sleep(300)
}

async function shot(page, file, maxHeight) {
  const box = await page.evaluate(() => {
    const el = document.querySelector('[data-manual-print="1"]')
    const rect = el.getBoundingClientRect()
    return { x: Math.max(0, rect.x), y: Math.max(0, rect.y), width: rect.width, height: rect.height }
  })
  const viewport = page.viewport()
  await page.screenshot({
    path: path.join(OUT, file),
    clip: {
      x: box.x,
      y: box.y,
      width: Math.min(box.width, viewport.width - box.x),
      height: Math.min(box.height, maxHeight, viewport.height - box.y),
    },
  })
  console.log('OK', file, Math.round(box.width), Math.round(box.height))
}

const browser = await puppeteer.launch({
  headless: true,
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  protocolTimeout: 180000,
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 1500, deviceScaleFactor: 1 })

await page.goto(`${BASE}/cases/sales-contract?caseId=${CASE_ID}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
await sleep(4000)
await pin(page, '.contract-face')
await shot(page, '02-contract-print.png', 1280)

await page.goto(`${BASE}/cases/sales-contract?caseId=${CASE_ID}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
await sleep(4000)
await pin(page, '.contract-back')
await shot(page, '02-contract-terms.png', 1400)

await page.goto(`${BASE}/cases/list`, { waitUntil: 'domcontentloaded', timeout: 60000 })
await sleep(3000)
await page.evaluate(() => {
  window.print = () => {}
  const button = [...document.querySelectorAll('button')].find((el) => el.textContent.includes('今月'))
  button?.click()
})
await sleep(500)
await page.evaluate(() => {
  const button = [...document.querySelectorAll('button')].find((el) => el.textContent.includes('案件明細表') && el.textContent.includes('PDF'))
  button?.click()
})
const started = Date.now()
let ready = false
while (Date.now() - started < 25000) {
  ready = await page.evaluate(() => [...document.querySelectorAll('h1')].some((el) => el.textContent.includes('案件明細表')))
  if (ready) break
  await sleep(500)
}
if (!ready) throw new Error('案件明細表が描画されません')
const pinned = await page.evaluate(() => {
  const heading = [...document.querySelectorAll('h1')].find((el) => el.textContent.includes('案件明細表'))
  let node = heading
  while (node && !node.querySelector('table')) node = node.parentElement
  if (!node) return false
  node.style.position = 'fixed'
  node.style.left = '0px'
  node.style.top = '0px'
  node.style.zIndex = '100000'
  node.style.background = '#fff'
  node.style.width = '1200px'
  node.setAttribute('data-manual-print', '1')
  return true
})
if (!pinned) throw new Error('案件明細表の表がありません')
await sleep(300)
await shot(page, '03-cases-print.png', 900)
await browser.close()
