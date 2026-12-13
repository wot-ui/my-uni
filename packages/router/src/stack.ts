import type { LocationQuery, RouteLocationNormalized, RouteLocationRaw, Router, RouterOptions } from './types'
import { shallowReactive } from 'vue'
import { NavigationFailure } from './navigation'
import { getUrlParams, stringifyQuery } from './utils'

interface Page {
  route?: string
  options?: LocationQuery
}

export type PageUrlReader = (page: Page) => string | undefined

export interface ResultOptions {
  timeout?: number
}

export interface RouterStack {
  getStack: () => RouteLocationNormalized[]
  canGoBack: () => boolean
  backTo: (target: RouteLocationRaw, options?: { fallback?: boolean }) => Promise<void>
  backOrHome: (home?: RouteLocationRaw) => Promise<void>
  pushOrBack: (target: RouteLocationRaw) => Promise<void>
  pushForResult: <Result = unknown>(target: RouteLocationRaw, options?: ResultOptions) => Promise<Result>
  backWithResult: (result?: unknown) => Promise<void>
}

interface PendingResult {
  child?: Page
  returning?: boolean
  finish: (value: unknown) => void
  fail: (error: unknown) => void
}

function pages(): Page[] {
  return typeof getCurrentPages === 'function' ? getCurrentPages() as unknown as Page[] : []
}

export function createPageState(getRouter: () => Router, options: RouterOptions, pageUrl?: PageUrlReader) {
  const snapshots = new WeakMap<Page, RouteLocationNormalized>()
  const pending = new Map<Page, PendingResult>()
  const structured = options.urlMode === 'structured'

  function read(page: Page): RouteLocationNormalized {
    const cached = snapshots.get(page)
    if (cached)
      return cached
    const path = `/${(page.route || '').replace(/^\/+/, '')}`
    const url = pageUrl?.(page)
    const query = url ? getUrlParams(structured ? url.split('#')[0] : url, structured) : page.options || {}
    const hash = structured && url?.includes('#') ? url.slice(url.indexOf('#')) : ''
    const record = options.routes.find(route => route.path === path || route.aliasPath === path)
    return { ...record, path, query, hash, params: {}, meta: record?.meta || {}, fullPath: stringifyQuery(path, query, structured) + hash }
  }

  function pageRoute() {
    const stack = pages()
    const page = stack[stack.length - 1]
    if (!page)
      throw new NavigationFailure('notFound', 'No current page')
    if (!snapshots.has(page))
      snapshots.set(page, shallowReactive(read(page)))
    return snapshots.get(page)!
  }

  function sync(route: RouteLocationNormalized) {
    const stack = pages()
    const page = stack[stack.length - 1]
    if (page && `/${page.route?.replace(/^\/+/, '')}` === route.path) {
      const snapshot = snapshots.get(page)
      if (snapshot)
        Object.assign(snapshot, route)
      else
        snapshots.set(page, shallowReactive({ ...route }))
    }
    refresh(stack)
  }

  function refresh(current?: Page[]) {
    if (!pending.size)
      return
    const stack = current ?? pages()
    for (const [parent, request] of pending) {
      if (request.returning)
        continue
      const index = stack.indexOf(parent)
      if (index < 0 || (request.child && stack[index + 1] !== request.child))
        request.fail(new NavigationFailure('cancelled', 'NavigationResultDismissed'))
      else if (!request.child)
        request.child = stack[index + 1]
    }
  }

  function dispose() {
    for (const request of pending.values())
      request.fail(new NavigationFailure('cancelled', 'NavigationResultDisposed'))
  }

  function goBack(delta: number) {
    return new Promise<void>((resolve, reject) => {
      uni.navigateBack({
        delta,
        success: () => {
          refresh()
          resolve()
        },
        fail: error => reject(new NavigationFailure('platformError', error.errMsg)),
      })
    })
  }

  const methods: RouterStack = {
    getStack: () => pages().map(page => ({ ...read(page) })),
    canGoBack: () => pages().length > 1,
    async backTo(target, back = {}) {
      const resolved = getRouter().resolve(target)
      const stack = pages()
      for (let index = stack.length - 1; index >= 0; index--) {
        const route = read(stack[index])
        if (resolved.fullPath === route.fullPath || (resolved.fullPath === resolved.path && resolved.path === route.path)) {
          const delta = stack.length - 1 - index
          if (delta)
            await goBack(delta)
          return
        }
      }
      if (back.fallback)
        return getRouter().open(target)
      throw new NavigationFailure('notFound', 'Navigation target is not in the page stack')
    },
    async backOrHome(home = options.routes[0]?.path || '/') {
      if (methods.canGoBack())
        return goBack(1)
      await getRouter().replaceAll(home)
    },
    pushOrBack: target => methods.backTo(target, { fallback: true }),
    async pushForResult<Result>(target: RouteLocationRaw, result: ResultOptions = {}) {
      const stack = pages()
      const parent = stack[stack.length - 1]
      if (!parent || getRouter().resolve(target).isTabBar || (typeof target === 'object' && (target.replace || (target.navType && target.navType !== 'push'))))
        throw new NavigationFailure('aborted', 'NavigationResultRequiresPush')
      if (pending.has(parent))
        throw new NavigationFailure('duplicated', 'NavigationResultPending')
      return new Promise<Result>((resolve, reject) => {
        let timer: ReturnType<typeof setTimeout> | undefined
        const request: PendingResult = {
          finish(value) {
            clear()
            resolve(value as Result)
          },
          fail(error) {
            clear()
            reject(error)
          },
        }
        function clear() {
          clearTimeout(timer)
          if (pending.get(parent) === request)
            pending.delete(parent)
        }
        pending.set(parent, request)
        const timeout = result.timeout ?? options.stack?.timeout ?? 30000
        if (timeout > 0)
          timer = setTimeout(() => request.fail(new NavigationFailure('cancelled', 'NavigationResultTimeout')), timeout)
        getRouter().push(target).then(() => {
          const current = pages()
          const index = current.indexOf(parent)
          if (index >= 0)
            request.child ??= current[index + 1]
        }, request.fail)
      })
    },
    async backWithResult(result) {
      const stack = pages()
      const request = pending.get(stack[stack.length - 2])
      if (!request || (request.child && request.child !== stack[stack.length - 1]))
        return methods.backOrHome()
      if (request.returning)
        throw new NavigationFailure('duplicated', 'NavigationResultReturning')
      request.returning = true
      try {
        await goBack(1)
        request.finish(result)
      }
      catch (error) {
        request.fail(error)
        throw error
      }
    },
  }
  return { methods, pageRoute, sync, refresh, dispose }
}
