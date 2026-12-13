import type { Ref } from 'vue'
import type { RouteLocationNormalized, Router } from './types'
import { inject, reactive, watch } from 'vue'
import { getRouterInternals } from './core'
import { routeKey, routerKey } from './keys'

export function useRouter(): Router {
  const router = inject<Router>(routerKey)
  if (router) {
    return router
  }
  else {
    throw new Error('useRouter 只可以在 Vue 上下文中使用，请确保你已经正确地注册了 "uni-mini-router" 并且当前正处于 Vue 上下文中')
  }
}

export function usePageRoute(): RouteLocationNormalized {
  return getRouterInternals(useRouter()).pageRoute()
}

export function useRoute(): RouteLocationNormalized {
  const currentRoute = inject<Ref<RouteLocationNormalized>>(routeKey)
  if (currentRoute) {
    const route = reactive({ ...currentRoute.value })
    watch(currentRoute, (to) => {
      Object.assign(route, to)
    })
    return route as RouteLocationNormalized
  }
  else {
    throw new Error('useRoute 只可以在 Vue 上下文中使用，请确保你已经正确地注册了 "uni-mini-router" 并且当前正处于 Vue 上下文中')
  }
}
