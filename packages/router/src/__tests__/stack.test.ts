import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { usePageRoute } from '../hooks'
import { createRouter } from '../index'
import { createRouter as createRouterX } from '../x'

const routes = [
  { path: '/home', name: 'home' },
  { path: '/detail', name: 'detail' },
  { path: '/select', name: 'select' },
  { path: '/tabs', name: 'tabs', isTabBar: true },
]

beforeEach(() => globalThis.resetMocks())

describe('page stack', () => {
  it('inspects stack entries and supports exact, fallback and home navigation', async () => {
    const router = createRouter({ routes })
    await router.push('/home')
    await router.push('/detail?id=1')
    await router.push('/select')
    expect(router.canGoBack()).toBe(true)
    expect(router.getStack().map(route => route.fullPath)).toEqual(['/home', '/detail?id=1', '/select'])
    expect(router.getStack()[1].query).toEqual({ id: '1' })

    await router.backTo('/detail?id=1')
    expect(uni.navigateBack).toHaveBeenLastCalledWith(expect.objectContaining({ delta: 1 }))
    await expect(router.backTo('/select')).rejects.toMatchObject({ type: 'notFound' })
    await router.backTo('/select', { fallback: true })
    expect(uni.navigateTo).toHaveBeenLastCalledWith(expect.objectContaining({ url: '/select' }))
    await expect(router.backTo('/missing')).rejects.toMatchObject({ type: 'notFound' })
  })

  it('returns typed results from an isolated page instance', async () => {
    const router = createRouter({ routes, stack: { timeout: 1000 } })
    await router.push('/home')
    const result = router.pushForResult<{ id: number }>('/select')
    await vi.waitFor(() => expect(router.getStack()).toHaveLength(2))
    const parent = router.getStack()[0]
    await router.backWithResult({ id: 7 })
    await expect(result).resolves.toEqual({ id: 7 })
    expect(parent.fullPath).toBe('/home')
    expect(router.getStack()).toHaveLength(1)
  })

  it('rejects timeout, native failures, replacement navigation and pending duplicates', async () => {
    const router = createRouter({ routes })
    await router.push('/home')
    const timeout = router.pushForResult('/select', { timeout: 5 })
    await expect(timeout).rejects.toMatchObject({ type: 'cancelled', message: 'NavigationResultTimeout' })

    vi.mocked(uni.navigateTo).mockImplementationOnce(options => options.fail({ errMsg: 'failed' }))
    await expect(router.pushForResult('/select')).rejects.toMatchObject({ type: 'platformError' })

    await expect(router.pushForResult({ path: '/select', replace: true })).rejects.toMatchObject({ type: 'aborted' })

    const pending = router.pushForResult('/select', { timeout: 100 })
    await vi.waitFor(() => expect(router.getStack()).toHaveLength(2))
    await expect(router.pushForResult('/detail')).rejects.toMatchObject({ type: 'duplicated' })
    await router.backWithResult('result')
    await expect(pending).resolves.toBe('result')
  })

  it('closes pending results when the child page is dismissed', async () => {
    const router = createRouter({ routes })
    await router.push('/home')
    const pending = router.pushForResult('/select', { timeout: 100 })
    await vi.waitFor(() => expect(router.getStack()).toHaveLength(2))
    router.back()
    await expect(pending).rejects.toMatchObject({ type: 'cancelled', message: 'NavigationResultDismissed' })
  })

  it('opens tab bars without leaking query or using navigateTo', async () => {
    const router = createRouter({ routes })
    await router.push('/home')
    vi.mocked(uni.navigateTo).mockClear()
    await router.open('/tabs')
    expect(uni.switchTab).toHaveBeenCalledWith(expect.objectContaining({ url: '/tabs' }))
    expect(uni.navigateTo).not.toHaveBeenCalled()
    await expect(router.open('/tabs?id=1')).rejects.toMatchObject({ type: 'aborted' })
    await expect(router.open({ name: 'tabs', query: { id: 1 } })).rejects.toMatchObject({ type: 'aborted' })
    await expect(router.open({ path: '/tabs', hash: 'section' })).rejects.toMatchObject({ type: 'aborted' })
  })

  it('resolves unnamed tab aliases to the matching canonical page', async () => {
    const router = createRouter({ routes: [{ path: '/first' }, { path: '/second', aliasPath: '/alias', isTabBar: true }] })
    await router.open('/alias')
    expect(uni.switchTab).toHaveBeenCalledWith(expect.objectContaining({ url: '/second' }))
  })

  it('cancels waiting parents after a stack reset or disposal', async () => {
    const router = createRouterX({ routes, stack: { timeout: 0 } })
    await router.push('/home')
    const result = router.pushForResult('/select')
    await vi.waitFor(() => expect(router.getStack()).toHaveLength(2))
    await router.replaceAll('/home')
    await expect(result).rejects.toMatchObject({ message: 'NavigationResultDismissed' })
    const waiting = router.pushForResult('/select')
    await vi.waitFor(() => expect(router.getStack()).toHaveLength(2))
    router.dispose()
    await expect(waiting).rejects.toMatchObject({ message: 'NavigationResultDisposed' })
  })

  it('keeps same-path page instances isolated', async () => {
    const router = createRouter({ routes })
    await router.push('/detail?id=1')
    let first!: ReturnType<typeof usePageRoute>
    const firstPage = mount(defineComponent({
      setup() {
        first = usePageRoute()
        return () => h('div')
      },
    }), { global: { plugins: [router] } })
    await router.push('/detail?id=2')
    let second!: ReturnType<typeof usePageRoute>
    const secondPage = mount(defineComponent({
      setup() {
        second = usePageRoute()
        return () => h('div')
      },
    }), { global: { plugins: [router] } })

    expect(first).not.toBe(second)
    expect(first.fullPath).toBe('/detail?id=1')
    expect(second.fullPath).toBe('/detail?id=2')
    firstPage.unmount()
    secondPage.unmount()
  })
})
