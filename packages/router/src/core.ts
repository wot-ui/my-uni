import type { App } from 'vue'
import type { PageUrlReader } from './stack'
import type {
  LocationQuery,
  NavigationGuard,
  NavigationGuardNext,
  NavigationHookAfter,
  NavType,
  RouteBackRaw,
  RouteLocationNormalized,
  RouteLocationObject,
  RouteLocationRaw,
  RouteParams,
  Router,
  RouteRecordRaw,
  RouterOptions,
} from './types'
import { shallowRef, unref } from 'vue'
import { createScheduler, NavigationFailure } from './navigation'
import { createPageState } from './stack'
import { START_LOCATION_NORMALIZED } from './types'
import { getUrlParams, normalizeUrl, stringifyQuery } from './utils'

/** 内部平台边界，不从包入口导出。 */
export type SyncRoute = (path: string, query: LocationQuery, hash?: string) => void
export type InstallRouter = (app: App, router: Router, syncRoute: SyncRoute) => void
export type GuardHost = 'core' | 'external'

export interface RouterInternals {
  pageRoute: () => RouteLocationNormalized
  dispose: () => void
  resolve: (to: RouteLocationRaw) => RouteLocationNormalized
  runBeforeGuards: (to: RouteLocationNormalized, from: RouteLocationNormalized) => Promise<void>
  runAfterGuards: (to: RouteLocationNormalized, from: RouteLocationNormalized) => void
  syncRoute: (path: string, query: LocationQuery, hash?: string) => void
  setGuardHost: (host: GuardHost, getFailure?: (url: string) => Error | undefined) => void
}

const routerInternals = new WeakMap<Router, RouterInternals>()

/** 仅供平台适配器使用的内部能力，不进入公共类型声明。 */
export function getRouterInternals(router: Router): RouterInternals {
  const internals = routerInternals.get(router)
  if (!internals)
    throw new Error('[@wot-ui/router] 缺少内部路由能力，请勿手动构造 Router 对象。')
  return internals
}

export function createRouterCore(options: RouterOptions, install: InstallRouter, pageUrl?: PageUrlReader): Router {
  const currentRoute = shallowRef<RouteLocationNormalized>({
    ...START_LOCATION_NORMALIZED,
    params: {},
    query: {},
    meta: {},
    style: {},
  })
  const initialRoute = unref(currentRoute)
  let markReady!: (value: void | PromiseLike<void>) => void
  const ready = new Promise<void>((done) => {
    markReady = done
  })
  ready.catch(() => {})
  const routes = options.routes || []
  const structured = options.urlMode === 'structured'
  let router: Router
  const pageState = createPageState(() => router, options, pageUrl)

  function formatHash(hash?: string) {
    return hash && !hash.startsWith('#') ? `#${hash}` : hash || ''
  }
  const beforeGuards: NavigationGuard[] = []
  const beforeResolveGuards: NavigationGuard[] = []
  const afterGuards: NavigationHookAfter[] = []
  let guardHost: GuardHost = 'core'
  let getGuardFailure: ((url: string) => Error | undefined) | undefined

  // -------------------------
  // 核心跳转逻辑
  // -------------------------
  function resolve(to: RouteLocationRaw): RouteLocationNormalized {
    if (typeof to === 'string') {
      return resolvePath(to)
    }
    // 处理 name 匹配
    if (to.name) {
      const route = routes.find(r => r.name === to.name)
      if (!route) {
        throw new NavigationFailure('notFound', `您正在尝试访问的路由 '${to.name}' 未在路由表中定义。请检查您的路由配置。`)
      }
      // 合并 params
      const path = fillParams(route.path, to.params)
      const params: RouteParams = to.params || {}
      const finalQuery = structured ? { ...params, ...to.query } : params
      const hash = structured ? formatHash(to.hash) : to.hash || ''
      return {
        path,
        name: to.name,
        params: to.params || {},
        query: finalQuery,
        hash,
        fullPath: stringifyQuery(path, finalQuery, structured) + (structured ? hash : ''),
        meta: route.meta || {},
        style: route.style || {},
        ...Object.fromEntries(
          Object.entries(route).filter(([key]) => !['path', 'name', 'meta', 'style', 'aliasPath'].includes(key)),
        ),
      }
    }

    // 处理 path 匹配
    if (to.path) {
      return resolvePath(to.path, to.query, to.hash, to.params)
    }

    return { ...START_LOCATION_NORMALIZED }
  }

  function resolvePath(path: string, query?: LocationQuery, fragment?: string, params?: RouteParams): RouteLocationNormalized {
    const start = structured ? path.indexOf('#') : -1
    const hash = structured ? formatHash(fragment ?? (start >= 0 ? path.slice(start) : '')) : ''
    if (start >= 0)
      path = path.slice(0, start)
    const template = structured && path.includes(':') && routes.find(record => record.path === path)
    const normalizedPath = template ? template.path : normalizeUrl(path.split('?')[0])
    const route = routes.find(
      r => r.path === normalizedPath || r.aliasPath === normalizedPath,
    )

    if (!route) {
      throw new NavigationFailure('notFound', `您正在尝试访问的路由 '${normalizedPath}' 未在路由表中定义。请检查您的路由配置。`)
    }

    const urlParams = template ? {} : getUrlParams(path, structured)
    const finalQuery = { ...urlParams, ...(query || {}) }
    const targetPath = structured ? fillParams(route.path, params) : normalizedPath

    return {
      path: targetPath,
      name: route?.name,
      params: structured && params ? params : {},
      query: finalQuery,
      hash,
      fullPath: stringifyQuery(targetPath, finalQuery, structured) + hash,
      meta: route?.meta || {},
      style: route?.style || {},
      ...Object.fromEntries(
        Object.entries(route || {}).filter(([key]) => !['path', 'name', 'meta', 'style', 'aliasPath'].includes(key)),
      ),
    }
  }

  function fillParams(path: string, params?: RouteParams): string {
    if (structured) {
      return path.replace(/\/:([^/?]+)(\?)?(?=\/|$)/g, (_match, key: string, optional?: string) => {
        const value = params && Object.prototype.hasOwnProperty.call(params, key) ? params[key] : undefined
        if (typeof value === 'string' && value.length)
          return `/${encodeURIComponent(value)}`
        if (optional && !value)
          return ''
        throw new NavigationFailure('aborted', `Invalid route parameter: ${key}`)
      }) || '/'
    }
    if (!params)
      return path
    let res = path
    for (const key in params) {
      res = res.replace(new RegExp(`:${key}`, 'g'), String(params[key]))
    }
    return res
  }

  // -------------------------
  // 导航方法
  // -------------------------
  const { schedule: navigate, onError } = createScheduler(
    options.navigation,
    target => resolve(target).fullPath,
    () => currentRoute.value === initialRoute ? '' : currentRoute.value.fullPath,
    execute,
  )

  function push(to: RouteLocationRaw) {
    return navigate(to, 'push')
  }
  function replace(to: RouteLocationRaw) {
    return navigate(to, 'replace')
  }
  function replaceAll(to: RouteLocationRaw) {
    return navigate(to, 'replaceAll')
  }
  function pushTab(to: RouteLocationRaw) {
    return navigate(to, 'pushTab')
  }
  function back(back?: RouteBackRaw) {
    uni.navigateBack(typeof back === 'object' ? back : { delta: back ?? 1 })
    Promise.resolve().then(() => pageState.refresh())
  }

  async function execute(to: RouteLocationRaw, type: NavType, commit: () => void, redirectCount = 0): Promise<void> {
    const finalType = (typeof to === 'object' && to.navType)
      || (type === 'push' && typeof to === 'object' && to.replace ? 'replace' : type || 'push')
    if (finalType === 'back') {
      commit()
      return performUniNavigate(finalType, '', typeof to === 'object' ? to : undefined)
    }

    const targetLocation = resolve(to)
    const fromLocation = unref(currentRoute)

    // 1. 执行前置守卫
    if (guardHost === 'core') {
      try {
        await runBeforeNavigation(targetLocation, fromLocation)
      }
      catch (error: any) {
        if (error && (error.message === 'NavigationCancelled' || error.message === 'NavigationRedirect')) {
          if (error.message === 'NavigationRedirect' && error.to) {
            if (redirectCount >= 20)
              throw new NavigationFailure('redirectLoop', 'NavigationRedirectLoop')
            return execute(error.to, type, commit, redirectCount + 1)
          }
          return Promise.reject(error)
        }
        return Promise.reject(error)
      }
    }

    commit()
    await performUniNavigate(finalType, targetLocation.fullPath, typeof to === 'object' ? to : undefined)
    pageState.refresh()
  }

  function matchedRoute(location: RouteLocationNormalized): RouteRecordRaw | undefined {
    if (location === initialRoute)
      return undefined
    return location.name
      ? routes.find(route => route.name === location.name)
      : routes.find(route => route.path === location.path || route.aliasPath === location.path)
  }

  function getBeforeEnterGuards(location: RouteLocationNormalized, from: RouteLocationNormalized): NavigationGuard[] {
    const matched = matchedRoute(location)
    if (matched && matched === matchedRoute(from))
      return []
    const beforeEnter = location.beforeEnter as NavigationGuard | NavigationGuard[] | undefined
    if (!beforeEnter)
      return []
    return Array.isArray(beforeEnter) ? beforeEnter : [beforeEnter]
  }

  async function runBeforeNavigation(
    to: RouteLocationNormalized,
    from: RouteLocationNormalized,
  ) {
    await runGuardQueue(beforeGuards, to, from)
    await runGuardQueue(getBeforeEnterGuards(to, from), to, from)
    await runGuardQueue(beforeResolveGuards, to, from)
  }

  function performUniNavigate(
    type: NavType,
    url: string,
    location?: RouteLocationObject,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const success = () => resolve()
      const fail = (error: any) => {
        reject(getGuardFailure?.(url) ?? new NavigationFailure('platformError', `Navigation failed: ${error.message || error.errMsg || 'Unknown error'}`))
      }

      switch (type) {
        case 'push': {
          const navOptions = location?.navType !== 'back' ? location : undefined
          uni.navigateTo({
            url,
            success,
            fail,
            animationType: navOptions?.animationType as UniNamespace.NavigateToOptions['animationType'],
            animationDuration: navOptions?.animationDuration,
          })
          break
        }
        case 'replace':
          uni.redirectTo({ url, success, fail })
          break
        case 'pushTab':
          uni.switchTab({ url, success, fail })
          break
        case 'replaceAll':
          uni.reLaunch({ url, success, fail })
          break
        case 'back': {
          const navOptions = location?.navType === 'back' ? location : undefined
          uni.navigateBack({
            success,
            fail,
            delta: navOptions?.delta,
            animationType: navOptions?.animationType as UniNamespace.NavigateBackOptions['animationType'],
            animationDuration: navOptions?.animationDuration,
          })
          break
        }
        default: {
          const navOptions = location?.navType !== 'back' ? location : undefined
          uni.navigateTo({
            url,
            success,
            fail,
            animationType: navOptions?.animationType as UniNamespace.NavigateToOptions['animationType'],
            animationDuration: navOptions?.animationDuration,
          })
        }
      }
    })
  }

  // -------------------------
  // 守卫执行器
  // -------------------------
  async function runGuardQueue(
    guards: NavigationGuard[],
    to: RouteLocationNormalized,
    from: RouteLocationNormalized,
  ) {
    for (const guard of [...guards]) {
      await new Promise<void>((resolve, reject) => {
        const next: NavigationGuardNext = (val) => {
          ;(next as any)._called = true
          if (val === false) {
            reject(new NavigationFailure('aborted', 'NavigationCancelled'))
          }
          else if (val === undefined || val === true) {
            resolve()
          }
          else {
            const error = new Error('NavigationRedirect')
            ;(error as any).to = val
            reject(error)
          }
        }

        const guardReturn = guard(to, from, next)
        let guardCall = Promise.resolve(guardReturn)

        if (guard.length < 3) {
          guardCall = guardCall.then(next)
        }
        else {
          const message = `The "next" callback was never called inside of ${
            guard.name ? `"${guard.name}"` : ''
          }:\n${guard.toString()}\n. If you are returning a value instead of calling "next", make sure to remove the "next" parameter from your function.`

          if (guardReturn !== null && typeof guardReturn === 'object' && 'then' in guardReturn) {
            guardCall = guardCall.then((resolvedValue) => {
              if (!(next as any)._called) {
                console.warn(message)
                return Promise.reject(new Error('Invalid navigation guard'))
              }
              return resolvedValue
            })
          }
          else {
            if (!(next as any)._called) {
              console.warn(message)
              reject(new Error('Invalid navigation guard'))
              return
            }
          }
        }

        guardCall.catch(err => reject(err))
      })
    }
  }

  // -------------------------
  // 注册 API
  // -------------------------
  function beforeEach(guard: NavigationGuard) {
    beforeGuards.push(guard)
    return () => {
      const i = beforeGuards.indexOf(guard)
      if (i > -1)
        beforeGuards.splice(i, 1)
    }
  }

  function beforeResolve(guard: NavigationGuard) {
    beforeResolveGuards.push(guard)
    return () => {
      const i = beforeResolveGuards.indexOf(guard)
      if (i > -1)
        beforeResolveGuards.splice(i, 1)
    }
  }

  function afterEach(guard: NavigationHookAfter) {
    afterGuards.push(guard)
    return () => {
      const i = afterGuards.indexOf(guard)
      if (i > -1)
        afterGuards.splice(i, 1)
    }
  }

  router = {
    ...pageState.methods,
    async open(to) {
      const route = resolve(to)
      if (!route.isTabBar)
        return router.push(to)
      if (route.hash || Object.keys(route.query).length || (typeof to === 'object' && (to.hash || Object.keys(to.query || {}).length)))
        throw new NavigationFailure('aborted', 'TabBar does not support query or hash')
      const matched = matchedRoute(route)
      await router.pushTab(matched?.path || route.path)
    },
    isReady: () => ready,
    onError,
    resolve,
    hasRoute: name => routes.some(route => route.name === name),
    currentRoute,
    routes,
    push,
    replace,
    replaceAll,
    pushTab,
    back,
    beforeEach,
    beforeResolve,
    afterEach,
    install: app => install(app, router, syncRoute),
  }

  routerInternals.set(router, {
    pageRoute: pageState.pageRoute,
    dispose: pageState.dispose,
    resolve,
    runBeforeGuards: runBeforeNavigation,
    runAfterGuards: (to, from) => {
      afterGuards.forEach(guard => guard(to, from))
    },
    syncRoute,
    setGuardHost: (host, getFailure) => {
      guardHost = host
      getGuardFailure = getFailure
    },
  })

  function syncRoute(newPath: string, q: LocationQuery, hash = '') {
  // 避免重复更新
    const fragment = structured ? formatHash(hash) : ''
    const newFullPath = stringifyQuery(newPath, q, structured) + fragment

    // 如果当前路由已经是最新，则跳过更新（避免重复触发）
    if (currentRoute.value !== initialRoute && router.currentRoute.value.fullPath === newFullPath && sameQuery(router.currentRoute.value.query, q)) {
      pageState.sync(router.currentRoute.value)
      return
    }

    const from = unref(router.currentRoute)

    // 查找 route 配置以获取 name/meta
    const matched = router.routes.find(r => r.path === newPath || r.aliasPath === newPath)

    if (!matched) {
      console.warn(`[router] 路由 '${newPath}' 未在路由表中定义，但页面已加载。请检查您的路由配置。`)
    }

    const to: RouteLocationNormalized = {
      path: newPath,
      name: matched?.name,
      meta: matched?.meta || {},
      params: {},
      query: q,
      hash: fragment,
      fullPath: newFullPath,
      style: matched?.style || {},
      ...Object.fromEntries(
        Object.entries(matched || {}).filter(([key]) => !['path', 'name', 'meta', 'style', 'aliasPath'].includes(key)),
      ),
    }

    router.currentRoute.value = to
    pageState.sync(to)
    if (from === initialRoute)
      markReady(Promise.resolve().then(() => options.onInitialRoute?.(to)))

    // H5 由 vue-router 托管前置/后置守卫时，避免同一轮导航重复触发 afterEach。
    if (guardHost === 'core')
      afterGuards.forEach(guard => guard(to, from))
  }

  function sameQuery(left: LocationQuery, right: LocationQuery): boolean {
    const keys = Object.keys(left)
    return keys.length === Object.keys(right).length && keys.every((key) => {
      if (!Object.prototype.hasOwnProperty.call(right, key))
        return false
      const leftValue = left[key]
      const rightValue = right[key]
      if (Array.isArray(leftValue) && Array.isArray(rightValue))
        return leftValue.length === rightValue.length && leftValue.every((value, index) => Object.is(value, rightValue[index]))
      return Object.is(leftValue, rightValue)
    })
  }

  return router
}
