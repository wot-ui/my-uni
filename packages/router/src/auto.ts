import type { RouteTypePagesConfig } from './config'
import type { Router, RouteRecordRaw, RouterOptions } from './types'
import { flattenPages } from './config'
import { createRouter } from './router'

/** 从 pages.json 的扁平路由表创建主入口路由器。 */
export function createAutoRouter(
  config: RouteTypePagesConfig,
  options: Omit<RouterOptions, 'routes'> = {},
): Router {
  const routes = (Array.isArray(config.routes) ? config.routes : flattenPages(config)) as RouteRecordRaw[]
  return createRouter({ ...options, routes })
}
