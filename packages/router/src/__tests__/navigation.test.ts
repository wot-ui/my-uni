import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createRouter, isNavigationFailure } from '../index'

const routes = [{ path: '/detail', aliasPath: '/d', name: 'detail' }, { path: '/home', name: 'home' }]

beforeEach(() => globalThis.resetMocks())

describe('navigation policy', () => {
  it.each(['allow', 'latest', 'queue', 'ignore'] as const)('handles delayed guards with %s', async (concurrency) => {
    const router = createRouter({ routes, navigation: { concurrency } })
    let release!: () => void
    const wait = new Promise<void>((done) => {
      release = done
    })
    router.beforeEach(async (to) => {
      if (to.name === 'detail')
        await wait
    })
    const first = router.push('/detail').catch(error => error)
    const second = router.push('/home').catch(error => error)
    if (concurrency !== 'queue')
      await second
    release()
    const result = await Promise.all([first, second])
    await new Promise(done => setTimeout(done, 0))
    const expected = { allow: ['/home', '/detail'], latest: ['/home'], queue: ['/detail', '/home'], ignore: ['/detail'] }
    expect(vi.mocked(uni.navigateTo).mock.calls.map(([options]) => options.url)).toEqual(expected[concurrency])
    expect(isNavigationFailure(result[0], 'cancelled')).toBe(concurrency === 'latest')
    expect(isNavigationFailure(result[1], 'cancelled')).toBe(concurrency === 'ignore')
  })

  it('reports duplicates and platform failures and removes listeners', async () => {
    const router = createRouter({ routes, navigation: { preventDuplicate: true } })
    const listener = vi.fn()
    const remove = router.onError(listener)
    const first = router.push('/home')
    await expect(router.push({ name: 'home' })).rejects.toMatchObject({ type: 'duplicated' })
    await first
    vi.mocked(uni.navigateTo).mockImplementationOnce(options => options.fail({ errMsg: 'failed' }))
    await expect(router.push('/detail')).rejects.toMatchObject({ type: 'platformError' })
    remove()
    await expect(router.push('/missing')).rejects.toMatchObject({ type: 'notFound' })
    expect(listener).toHaveBeenCalledTimes(2)
  })
})

describe('resolve', () => {
  it('fills required and optional template segments in structured mode', () => {
    const router = createRouter({ routes: [{ name: 'book', path: '/book/:id/:section?' }], urlMode: 'structured' })
    expect(router.resolve({ name: 'book', params: { id: 'a/b' } }).fullPath).toBe('/book/a%2Fb?id=a%2Fb')
    expect(router.resolve({ path: '/book/:id/:section?', params: { id: '1', section: '2' }, query: { view: 'full' } }).fullPath).toBe('/book/1/2?view=full')
    expect(() => router.resolve({ name: 'book' })).toThrow('Invalid route parameter: id')
  })

  it('stops a redirect cycle before it reaches the platform', async () => {
    const router = createRouter({ routes })
    router.beforeEach(() => '/home')
    await expect(router.push('/home')).rejects.toMatchObject({ type: 'redirectLoop' })
    expect(uni.navigateTo).not.toHaveBeenCalled()
  })

  it('preserves equals signs and legacy URL defaults without navigating', () => {
    const router = createRouter({ routes })
    expect(router.hasRoute('detail')).toBe(true)
    expect(router.resolve('/d?data=a=b&tag=a&tag=b').query).toEqual({ data: 'a=b', tag: 'b' })
    expect(router.resolve({ path: '/d', hash: '#section', query: { tag: ['a', 'b'] } }).fullPath).toBe('/d?tag=a%2Cb')
    expect(uni.navigateTo).not.toHaveBeenCalled()
  })

  it('round trips repeated keys, aliases, fragments and merged named queries on opt-in', async () => {
    const router = createRouter({ routes, urlMode: 'structured' })
    const target = router.resolve('/d?tag=a&tag=b%2Cc#section')
    expect(target.query.tag).toEqual(['a', 'b,c'])
    expect(target.fullPath).toBe('/detail?tag=a&tag=b%2Cc#section')
    await router.push({ name: 'detail', params: { id: '5' }, query: { tag: ['a', null, 'b,c'] }, hash: 'section' })
    expect(uni.navigateTo).toHaveBeenCalledWith(expect.objectContaining({ url: '/detail?id=5&tag=a&tag=b%2Cc#section' }))
  })
})
