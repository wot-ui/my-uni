import type { RouteTypePagesConfig } from './config'
import type { RouterX } from './platform'
import type { RouterOptions } from './types'
import { flattenPages } from './config'
import { useRouter as injectRouter } from './hooks'
import { createPlatformRouter } from './platform'

export { diagnosePages, flattenPages } from './config'
export type { RouteDiagnostic, RouteDiagnosticCode, RouteTypePage, RouteTypePagesConfig, RouteTypeTabBarItem } from './config'
export { usePageRoute, useRoute } from './hooks'
export { createRouterInspector } from './inspector'
export type { RouterInspector, RouterInspectorEvent, RouterInspectorOptions, RouterInspectorSnapshot } from './inspector'
export { isNavigationFailure, NavigationFailure } from './navigation'
export type { NavigationFailureType } from './navigation'
export type { RouterX } from './platform'
export type { ResultOptions, RouterStack } from './stack'
export * from './types'

export function useRouter(): RouterX {
  return injectRouter() as RouterX
}

export function createRouter(options: RouterOptions): RouterX {
  return createPlatformRouter(options)
}

/** 从 pages.json 的扁平路由表创建 uni-app x 路由器。 */
export function createAutoRouter(
  config: RouteTypePagesConfig,
  options: Omit<RouterOptions, 'routes'> = {},
): RouterX {
  const routes = (Array.isArray(config.routes) ? config.routes : flattenPages(config)) as RouterOptions['routes']
  return createPlatformRouter({ ...options, routes })
}
