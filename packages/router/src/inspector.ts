import type { RouteLocationNormalized, RouteLocationRaw, Router } from './types'

export interface RouterInspectorEvent {
  type: 'start' | 'success' | 'error'
  method: string
  target: RouteLocationRaw
  route?: RouteLocationNormalized
  error?: unknown
  timestamp: number
}

export interface RouterInspectorSnapshot {
  currentRoute: RouteLocationNormalized
  routes: Router['routes']
  stack: RouteLocationNormalized[]
  events: RouterInspectorEvent[]
}

export interface RouterInspector {
  snapshot: () => RouterInspectorSnapshot
  subscribe: (listener: (event: RouterInspectorEvent) => void) => () => void
  dispose: () => void
}

export interface RouterInspectorOptions {
  limit?: number
}

const methods = ['push', 'replace', 'replaceAll', 'pushTab', 'open'] as const
const inspectors = new WeakMap<Router, RouterInspector>()

/** 可选开发检查器：记录导航尝试和失败，调用 dispose 后恢复原始方法。 */
export function createRouterInspector(router: Router, options: RouterInspectorOptions = {}): RouterInspector {
  inspectors.get(router)?.dispose()
  const limit = options.limit && Number.isFinite(options.limit) ? Math.max(1, Math.floor(options.limit)) : 100
  const events: RouterInspectorEvent[] = []
  const listeners = new Set<(event: RouterInspectorEvent) => void>()
  const restorers: (() => void)[] = []
  let active = true

  function emit(event: RouterInspectorEvent) {
    if (!active)
      return
    events.push(event)
    if (events.length > limit)
      events.splice(0, events.length - limit)
    for (const listener of listeners) {
      try {
        listener(event)
      }
      catch (error) {
        console.error(error)
      }
    }
  }

  for (const method of methods) {
    const original = router[method]
    const observe = async (target: RouteLocationRaw) => {
      emit({ type: 'start', method, target, timestamp: Date.now() })
      try {
        const value = await original.call(router, target)
        let route: RouteLocationNormalized | undefined
        try {
          route = router.resolve(target)
        }
        catch {
          route = undefined
        }
        emit({ type: 'success', method, target, route, timestamp: Date.now() })
        return value
      }
      catch (error) {
        emit({ type: 'error', method, target, error, timestamp: Date.now() })
        throw error
      }
    }
    router[method] = observe
    restorers.push(() => {
      if (router[method] === observe)
        router[method] = original
    })
  }

  const inspector: RouterInspector = {
    snapshot: () => ({
      currentRoute: { ...router.currentRoute.value },
      routes: router.routes,
      stack: router.getStack(),
      events: events.map(event => ({ ...event })),
    }),
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    dispose() {
      if (!active)
        return
      active = false
      inspectors.delete(router)
      restorers.forEach(restore => restore())
      restorers.length = 0
      listeners.clear()
    },
  }
  inspectors.set(router, inspector)
  return inspector
}
