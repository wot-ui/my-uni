import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import process from 'node:process'
import { setTimeout as wait } from 'node:timers/promises'

const automator = createRequire(import.meta.url)('miniprogram-automator')
const home = '/pages/home/index'
const detail = '/pages/detail/index'
const report = { steps: {}, exceptions: [] }

async function snapshot(program) {
  return JSON.parse(await program.evaluate(() => {
    const probe = globalThis.__routerXProbe
    return JSON.stringify({ route: probe.currentRoute.fullPath, pages: probe.pages, ...probe.state })
  }))
}

async function capture(program, label, route, depth, result) {
  const deadline = Date.now() + 12000
  let value
  do {
    await wait(250)
    value = await snapshot(program)
    if (value.route === route && value.pages.length === depth && (!result || result.test(value.result)))
      break
  } while (Date.now() < deadline)
  report.steps[label] = value
  console.log(label, value.route, value.pages.length, value.result)
  assert.equal(value.route, route)
  assert.equal(value.pages.length, depth)
  assert.equal(`/${value.pages.at(-1).route}`, route.split('?')[0])
  if (result)
    assert.match(value.result, result)
  return value
}

async function verify(program) {
  program.on('exception', error => report.exceptions.push(error))
  report.tool = await program.send('Tool.getInfo')
  await program.reLaunch(home)
  const initial = await capture(program, 'home', home, 1)
  const page = await program.currentPage()
  const navigator = await page.$('#navigator')
  assert.equal(navigator.tagName, 'navigator')
  await navigator.tap()
  const target = await capture(program, 'navigator', '/sub/target?from=navigator', 2)
  assert.equal(target.counts.after, initial.counts.after + 1)
  await program.navigateBack()
  await capture(program, 'return', home, 1)
  await program.switchTab('/pages/tab/index')
  await capture(program, 'tab', '/pages/tab/index', 1)
  await program.switchTab(home)
  const returned = await capture(program, 'homeTab', home, 1)
  assert.deepEqual(returned.counts, { ...initial.counts, after: initial.counts.after + 4 })
  for (let index = 1; index <= 9; index++) {
    const path = `${detail}?id=stack${index}`
    await program.navigateTo(path)
    await capture(program, `stack${index}`, path, index + 1)
  }
  const full = report.steps.stack9
  assert.equal(new Set(full.pages.map(entry => entry.pageId)).size, 10)
  await program.evaluate(() => globalThis.__routerXProbe.actions.repeat())
  const rejected = await capture(program, 'limit', full.route, 10, /Navigation failed: navigateTo:fail webview count limit exceed/)
  assert.deepEqual(rejected.pages, full.pages)
  assert.equal(rejected.counts.after, full.counts.after)
  await program.navigateBack()
  const back = await capture(program, 'back', `${detail}?id=stack8`, 9)
  assert.deepEqual(back.pages, full.pages.slice(0, -1))
  await program.evaluate(() => globalThis.__routerXProbe.actions.relaunch())
  const final = await capture(program, 'replaceAll', home, 1, /^success$/)
  assert.equal(final.trace.slice(full.trace.length).filter(entry => entry.startsWith('detail-unload:')).length, 9)
  assert.deepEqual(report.exceptions, [])
  console.log('WeChat navigation checks passed')
}

async function main() {
  const program = await automator.connect({ wsEndpoint: process.env.MP_WEIXIN_WS || 'ws://127.0.0.1:9420' })
  try {
    await verify(program)
  }
  finally {
    program.disconnect()
    writeFileSync('weixin-navigation.json', JSON.stringify(report, null, 2))
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
