import { createRouter } from '@wot-ui/router/x'
import { createSSRApp } from 'vue'
import { router, state } from '../router'

function readSchemeQuery() {
  const prefix = 'routerxcheck://pages/detail/index?'
  const scheme = JSON.parse(state.launch).appScheme
  if (typeof scheme !== 'string' || !scheme.startsWith(prefix))
    throw new Error(`Unexpected scheme ${scheme}`)
  return router.resolve(`/pages/detail/index?${scheme.slice(prefix.length)}`).query
}

export async function verifyLifecycle(source: 'scheme' | 'fixture' = 'scheme') {
  await router.isReady()
  const app = createSSRApp({})
  const unmount = app.unmount
  const globals = app.config.globalProperties
  const first = createRouter({ routes: router.routes })
  const second = createRouter({ routes: router.routes })
  const events: string[] = []
  first.afterEach(to => events.push(`first:${to.path}`))
  second.afterEach(to => events.push(`second:${to.path}`))
  const wait = (delay: number) => new Promise(resolve => setTimeout(resolve, delay))
  async function expectRoute(path: string, expected: string[]) {
    const deadline = Date.now() + 30000
    while (Date.now() < deadline && (router.currentRoute.value.path !== path || events.length < expected.length))
      await wait(100)
    await wait(800)
    if (router.currentRoute.value.path !== path || JSON.stringify(events) !== JSON.stringify(expected))
      throw new Error(`${router.currentRoute.value.fullPath} ${JSON.stringify(events)}`)
  }
  const home = '/pages/home/index'
  const detail = '/pages/detail/index'
  const target = '/sub/target'
  const query = source === 'scheme' ? readSchemeQuery() : { id: 'direct', text: '中文%&' }
  if (query.id !== 'direct' || query.text !== '中文%&')
    throw new Error(JSON.stringify(query))
  try {
    first.install(app)
    first.install(app)
    await router.push({ path: detail, query: { id: query.id, text: query.text } })
    const expected = [`first:${detail}`]
    await expectRoute(detail, expected)
    if (first.currentRoute.value.query.text !== query.text || router.currentRoute.value.query.id !== query.id)
      throw new Error('Detail parameters lost')
    second.install(app)
    router.back()
    expected.push(`second:${home}`)
    await expectRoute(home, expected)
    second.dispose()
    second.dispose()
    if (app.unmount !== unmount || '$Route' in globals || '$Router' in globals)
      throw new Error('Plugin properties retained')
    await router.push(`${target}?from=disposed`)
    await expectRoute(target, expected)
    first.install(app)
    router.back()
    expected.push(`first:${home}`)
    await expectRoute(home, expected)
    state.result = 'Lifecycle Passed'
    console.log('[router-x]', state.result, JSON.stringify({ events, query }))
  }
  finally {
    first.dispose()
    second.dispose()
  }
}
