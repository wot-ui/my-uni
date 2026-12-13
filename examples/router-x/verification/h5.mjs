import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import process from 'node:process'
import { setTimeout as wait } from 'node:timers/promises'

const puppeteer = createRequire(import.meta.url)('puppeteer-core')
const home = '/pages/home/index'
const detail = '/pages/detail/index'
const target = '/sub/target'
const tab = '/pages/tab/index'
const params = { id: '1', text: '中文%&', wait: '1' }
const full = `${detail}?id=1&text=${encodeURIComponent(params.text)}&wait=1`
const probes = process.argv.includes('--probes')
const report = { steps: {}, errors: [], exceptions: [], noise: [], probes: [] }
let browser
let page

async function open(path = '/') {
  await page?.close()
  page = await browser.newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror', error => report.exceptions.push(String(error)))
  page.on('console', (message) => {
    const text = message.text()
    if (message.type() === 'error') {
      const favicon = message.location().url?.endsWith('/favicon.ico') && text.includes('404')
      report[favicon ? 'noise' : 'errors'].push({ text, url: message.location().url })
    }
    if (/\[router-x\] (?:Failures|Lifecycle) Passed/.test(text))
      report.probes.push(text)
  })
  await page.goto(`http://127.0.0.1:${probes ? 4174 : 4173}/#${path}`)
  await page.waitForFunction(() => globalThis.__routerXProbe?.state.trace.some(entry => entry.includes('-ready:')))
}

async function capture(label, route, stack, counts) {
  await page.waitForFunction(expected => globalThis.__routerXProbe?.currentRoute.fullPath === expected, {}, route)
  await wait(500)
  const value = JSON.parse(await page.evaluate(() => {
    const { currentRoute, pages, state } = globalThis.__routerXProbe
    const current = Array.from(document.querySelectorAll('#current')).find(element => element.checkVisibility())
    return JSON.stringify({ url: location.href, route: currentRoute.fullPath, query: currentRoute.query, pages, ...state, dom: document.body.textContent, current: current?.textContent })
  }))
  report.steps[label] = value
  await page.screenshot({ path: `${label}.png` })
  console.log(label, value.route, value.pages.map(item => item.route), value.counts)
  assert.equal(value.route, route)
  assert.equal(value.current, route)
  assert.deepEqual(value.pages.map(item => `/${item.route}`), stack)
  const { before, enter, resolve, after } = value.counts
  assert.deepEqual([before, enter, resolve, after], counts)
  assert.equal(value.trace.filter(entry => entry.startsWith('after:')).length, after)
  return value
}

function stages(value) {
  return value.trace.map(entry => entry.split(':')[0])
}

function checkQuery(value, query) {
  assert.deepEqual(value.query, query)
  assert.equal(value.onLoadRoute, value.route)
  assert.equal(value.afterSyncRoute, value.route)
  for (const stage of ['before', 'before-enter', 'before-resolve'])
    assert.ok(value.trace.includes(`${stage}:${value.route}:/`) || value.trace.includes(`${stage}:${value.route}:${home}`))
}

async function smoke() {
  await open()
  const initial = await capture('r01', home, [home], [1, 0, 1, 1])
  assert.deepEqual(stages(initial), ['launch', 'before', 'before-resolve', 'after', 'home-load', 'home-show', 'home-ready'])
  await page.click('#push')
  const pushed = await capture('r02', full, [home, detail], [2, 1, 2, 2])
  checkQuery(pushed, params)
  assert.deepEqual(stages(pushed).slice(initial.trace.length), [
    'before',
    'before-enter',
    'before-resolve',
    'after',
    'detail-load-before-sync',
    'detail-load-after-sync',
    'detail-show',
    'detail-ready',
  ])
  const session = await page.createCDPSession()
  await page.evaluate(() => {
    globalThis.lifecycle = []
    document.addEventListener('visibilitychange', () => globalThis.lifecycle.push(document.visibilityState))
    for (const event of ['freeze', 'resume'])
      document.addEventListener(event, () => globalThis.lifecycle.push(event))
  })
  const other = await browser.newPage()
  await other.bringToFront()
  await session.send('Page.setWebLifecycleState', { state: 'frozen' })
  await session.send('Page.setWebLifecycleState', { state: 'active' })
  await page.bringToFront()
  await other.close()
  const resumed = await capture('r12-resume', full, [home, detail], [2, 1, 2, 2])
  resumed.lifecycle = await page.evaluate(() => globalThis.lifecycle)
  assert.deepEqual(resumed.lifecycle, ['hidden', 'freeze', 'resume', 'visible'])
  assert.deepEqual(resumed.query, params)
  assert.equal(stages(resumed).filter(stage => stage === 'detail-ready').length, 1)
  await page.goBack()
  const back = await capture('r10-back', home, [home], [3, 1, 3, 3])
  assert.ok(back.trace.some(entry => entry.startsWith('detail-unload:') && entry.endsWith(':detail-2')))
  await page.goForward()
  checkQuery(await capture('r10-forward', full, [home, detail], [4, 2, 4, 4]), params)
  await page.reload()
  checkQuery(await capture('r13-reload', full, [detail], [1, 1, 1, 1]), params)

  await open()
  await page.click('#cancel')
  const cancelled = await capture('r03', home, [home], [2, 0, 1, 1])
  assert.equal(cancelled.result, 'NavigationCancelled')
  await page.click('#redirect')
  const redirected = await capture('r04', `${target}?from=guard`, [home, target], [4, 0, 2, 2])
  assert.equal(redirected.result, 'success')

  await open()
  await page.click('#push')
  await page.locator('#repeat').click()
  const repeated = await capture('r05', `${detail}?id=2`, [home, detail, detail], [3, 1, 3, 3])
  assert.deepEqual(repeated.trace.filter(entry => entry.startsWith('detail-ready:')).map(entry => entry.split(':').at(-1)), ['detail-2', 'detail-3'])
  await page.locator('uni-page:last-of-type #replace').click()
  const replaced = await capture('r06-replace', `${target}?from=replace`, [home, detail, target], [4, 1, 4, 4])
  assert.ok(replaced.trace.some(entry => entry.startsWith('detail-unload:') && entry.endsWith(':detail-3')))
  await page.goBack()
  await capture('r06-back', full, [home, detail], [5, 2, 5, 5])
  await page.click('#relaunch')
  const relaunched = await capture('r06-relaunch', home, [home], [6, 2, 6, 6])
  assert.ok(relaunched.trace.some(entry => entry.startsWith('detail-unload:') && entry.endsWith(':detail-2')))

  await open()
  await page.click('#native')
  await capture('r07', `${detail}?id=native`, [home, detail], [2, 1, 2, 2])
  await page.goBack()
  await page.locator('#navigator').click()
  await capture('r08', `${target}?from=navigator`, [home, target], [4, 1, 4, 4])
  await page.goBack()
  await capture('r08-back', home, [home], [5, 1, 5, 5])
  await page.click('#tab')
  await capture('r09-tab', tab, [tab], [6, 1, 6, 6])
  await page.click('.uni-tabbar__item')
  await capture('r09-home', home, [home], [7, 1, 7, 7])

  for (const text of ['中文%&', '%41']) {
    const path = `${detail}?id=a%3Db&text=${encodeURIComponent(text)}`
    const label = text === '%41' ? 'literal' : 'direct'
    await open(path)
    checkQuery(await capture(`r13-${label}`, path, [detail], [1, 1, 1, 1]), { id: 'a=b', text })
    await page.reload()
    checkQuery(await capture(`r13-${label}-reload`, path, [detail], [1, 1, 1, 1]), { id: 'a=b', text })
  }
}

async function verifyProbes() {
  await open()
  await page.waitForFunction(() => globalThis.__routerXProbe.state.result === 'Lifecycle Passed')
  const result = await capture('r12-probes', home, [home], [6, 1, 5, 5])
  assert.ok(result.trace.includes('Failures Passed'))
  assert.equal(report.probes.length, 2)
  assert.match(report.probes[0], /onError:aborted:.*catch:aborted:/)
  assert.match(report.probes[1], /first:\/pages\/detail\/index.*second:\/pages\/home\/index.*first:\/pages\/home\/index/)
}

async function run() {
  browser = await puppeteer.launch({ channel: 'chrome', defaultViewport: { width: 412, height: 915 } })
  try {
    report.chrome = await browser.version()
    await (probes ? verifyProbes() : smoke())
    assert.deepEqual(report.exceptions, [])
    assert.deepEqual(report.errors, [])
    console.log('Passed', Object.keys(report.steps).length, 'screens, favicon noise:', report.noise.length)
  }
  finally {
    writeFileSync(probes ? 'h5-probe.json' : 'h5-smoke.json', JSON.stringify(report, null, 2))
    await browser.close()
  }
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
