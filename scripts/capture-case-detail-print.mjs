import path from 'path'
import { fileURLToPath } from 'url'
import puppeteer from 'puppeteer'

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'manual', 'sales-support', '03-cases-print.png')
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const browser = await puppeteer.launch({
  headless: true,
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  protocolTimeout: 180000,
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
})
const page = await browser.newPage()
page.on('dialog', (dialog) => {
  console.log('dialog:', dialog.message())
  dialog.accept()
})
await page.setViewport({ width: 1400, height: 1000, deviceScaleFactor: 1 })
await page.goto('https://estimate-system-ten.vercel.app/cases/list', { waitUntil: 'domcontentloaded', timeout: 60000 })
await sleep(5000)
await page.evaluate(() => {
  window.print = () => {}
  const setValue = (el, value) => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }
  const dates = [...document.querySelectorAll('input[type="date"]')]
  setValue(dates[0], '2026-10-01')
  setValue(dates[1], '2026-10-31')
})
await sleep(800)
await page.evaluate(() => {
  const button = [...document.querySelectorAll('button')].find((el) => el.textContent.includes('案件明細表') && el.textContent.includes('PDF'))
  button.click()
})
const started = Date.now()
let count = ''
while (Date.now() - started < 20000) {
  count = await page.evaluate(() => {
    const text = document.body.innerText
    const match = text.match(/件数:\s*(\d+)\s*件/)
    return match ? match[1] : ''
  })
  if (count && count !== '0') break
  await sleep(500)
}
console.log('count', count || 'none')
if (!count || count === '0') throw new Error('明細が0件です')
await page.evaluate(() => {
  const heading = [...document.querySelectorAll('h1')].find((el) => el.textContent.includes('案件明細表'))
  let node = heading
  while (node && !node.querySelector('table')) node = node.parentElement
  node.style.position = 'fixed'
  node.style.left = '0px'
  node.style.top = '0px'
  node.style.zIndex = '100000'
  node.style.background = '#fff'
  node.style.width = '1280px'
  node.setAttribute('data-manual-print', '1')
})
await sleep(400)
const box = await page.evaluate(() => {
  const rect = document.querySelector('[data-manual-print="1"]').getBoundingClientRect()
  return { width: rect.width, height: rect.height }
})
await page.screenshot({
  path: OUT,
  clip: { x: 0, y: 0, width: Math.min(box.width, 1400), height: Math.min(box.height, 780) },
})
console.log('saved', Math.round(box.width), Math.round(box.height))
await browser.close()
