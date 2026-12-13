import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAutoRouter, createRouter, diagnosePages, flattenPages, isNavigationFailure } from '../index'
import { createRouterInspector } from '../inspector'

const pagesConfig = {
  pages: [
    { path: 'pages/home/index', name: 'home', aliasPath: '/home' },
    { path: 'pages/detail/index', name: 'detail' },
  ],
  subPackages: [{ root: 'shop', pages: [{ path: 'detail/index', name: 'shop-detail' }] }],
  tabBar: { list: [{ pagePath: 'pages/home/index', text: '首页' }] },
}

beforeEach(() => globalThis.resetMocks())

describe('automatic routes and diagnostics', () => {
  it('flattens main, subpackage and tabBar metadata without duplicating routes', () => {
    expect(flattenPages(pagesConfig)).toEqual([
      expect.objectContaining({ path: '/pages/home/index', name: 'home', isTabBar: true }),
      expect.objectContaining({ path: '/pages/detail/index', name: 'detail' }),
      expect.objectContaining({ path: '/shop/detail/index', name: 'shop-detail', packageRoot: 'shop' }),
    ])
  })

  it('creates a router and opens tab pages without query or hash', async () => {
    const router = createAutoRouter(pagesConfig)
    await router.push({ name: 'detail' })
    await router.open('/home')
    expect(uni.switchTab).toHaveBeenCalledWith(expect.objectContaining({ url: '/pages/home/index' }))
    await expect(router.open('/home?id=1')).rejects.toSatisfy(error => isNavigationFailure(error, 'aborted'))
  })

  it('reports path, alias, name and TabBar conflicts', () => {
    const diagnostics = diagnosePages({
      pages: [
        { path: '/home', name: 'home', aliasPath: '/home' },
        { path: 'home', name: 'home' },
        { path: 'pages/detail', aliasPath: '/detail' },
        { path: 'pages/other', aliasPath: '/detail' },
      ],
      tabBar: { list: [{ pagePath: 'pages/missing' }, { pagePath: 'pages/detail?id=1' }, { pagePath: 'pages/detail' }] },
    })
    expect(diagnostics.map(item => item.code)).toEqual(expect.arrayContaining([
      'duplicate-path',
      'duplicate-name',
      'duplicate-alias',
      'alias-conflict',
      'tabbar-missing',
      'tabbar-invalid',
    ]))
  })

  it('isolates broken subscribers and bounds history across replacements', async () => {
    const router = createAutoRouter(pagesConfig)
    const push = router.push
    const first = createRouterInspector(router)
    const second = createRouterInspector(router, { limit: 1 })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    second.subscribe(() => {
      throw new Error('subscriber')
    })
    try {
      await router.push({ name: 'detail' })
      expect(log).toHaveBeenCalledTimes(2)
      expect(first.snapshot().events).toEqual([])
      expect(second.snapshot().events.map(event => event.type)).toEqual(['success'])
    }
    finally {
      log.mockRestore()
      first.dispose()
      second.dispose()
    }
    expect(router.push).toBe(push)
  })

  it('records navigation without changing errors and restores patched methods', async () => {
    const router = createRouter({ routes: [{ path: '/home' }, { path: '/detail' }] })
    const originalPush = router.push
    const inspector = createRouterInspector(router, { limit: 10 })
    const events = vi.fn()
    inspector.subscribe(events)

    await router.push('/home')
    await expect(router.push('/missing')).rejects.toMatchObject({ type: 'notFound' })
    const snapshot = inspector.snapshot()
    expect(snapshot.events.map(event => event.type)).toEqual(['start', 'success', 'start', 'error'])
    expect(snapshot.stack[0].path).toBe('/home')
    expect(events).toHaveBeenCalledTimes(4)

    inspector.dispose()
    expect(router.push).toBe(originalPush)
    await router.push('/detail')
    expect(events).toHaveBeenCalledTimes(4)
  })
})
