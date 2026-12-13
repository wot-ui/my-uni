export interface RouteTypePage {
  path: string
  name?: string
  aliasPath?: string
  [key: string]: unknown
}

export interface RouteTypeTabBarItem {
  pagePath: string
  [key: string]: unknown
}

export interface RouteTypePagesConfig {
  pages?: readonly RouteTypePage[]
  subPackages?: readonly {
    root: string
    pages: readonly RouteTypePage[]
    [key: string]: unknown
  }[]
  tabBar?: {
    list?: readonly RouteTypeTabBarItem[]
    [key: string]: unknown
  }
  routes?: readonly RouteConfigRecord[]
  [key: string]: unknown
}

export interface RouteConfigRecord extends RouteTypePage {
  isTabBar?: boolean
  packageRoot?: string
}

export type RouteDiagnosticCode
  = 'duplicate-path'
    | 'duplicate-name'
    | 'duplicate-alias'
    | 'alias-conflict'
    | 'tabbar-missing'
    | 'tabbar-duplicate'
    | 'tabbar-invalid'

export interface RouteDiagnostic {
  code: RouteDiagnosticCode
  level: 'error' | 'warning'
  message: string
  path?: string
  name?: string
}

export function joinRoutePath(root: string, path: string): string {
  const parts = [root, path]
    .map(part => part.replace(/^\/+|\/+$/g, ''))
    .filter(Boolean)
  return `/${parts.join('/')}`
}

/** 把 pages.json 的主包、分包和 tabBar 合并为可直接用于 createRouter 的扁平记录。 */
export function flattenPages(config: RouteTypePagesConfig): RouteConfigRecord[] {
  const tabBar = new Set((config.tabBar?.list ?? []).map(item => joinRoutePath('', item.pagePath)))
  const records: RouteConfigRecord[] = []
  const append = (page: RouteTypePage, root = '') => {
    const path = joinRoutePath(root, page.path)
    records.push({
      ...page,
      path,
      isTabBar: tabBar.has(path) || undefined,
      packageRoot: root || undefined,
    })
  }
  config.pages?.forEach(page => append(page))
  config.subPackages?.forEach(pkg => pkg.pages.forEach(page => append(page, pkg.root)))
  return records
}

function duplicateDiagnostics(values: Map<string, number>, code: RouteDiagnosticCode, label: string): RouteDiagnostic[] {
  return [...values]
    .filter(([, count]) => count > 1)
    .map(([value]) => ({
      code,
      level: 'error',
      message: `${label} ${JSON.stringify(value)} 重复注册。`,
      path: value,
    }))
}

/** 检查路径、别名、名称和 TabBar 交叉引用；不修改 pages.json。 */
export function diagnosePages(config: RouteTypePagesConfig): RouteDiagnostic[] {
  const records = flattenPages(config)
  const paths = new Map<string, number>()
  const names = new Map<string, number>()
  const aliases = new Map<string, number>()
  for (const record of records) {
    paths.set(record.path, (paths.get(record.path) ?? 0) + 1)
    if (record.name)
      names.set(record.name, (names.get(record.name) ?? 0) + 1)
    if (record.aliasPath)
      aliases.set(record.aliasPath, (aliases.get(record.aliasPath) ?? 0) + 1)
  }
  const diagnostics = [
    ...duplicateDiagnostics(paths, 'duplicate-path', '页面路径'),
    ...duplicateDiagnostics(names, 'duplicate-name', '路由名称'),
    ...duplicateDiagnostics(aliases, 'duplicate-alias', '路由别名'),
  ]
  for (const [alias] of aliases) {
    if (paths.has(alias))
      diagnostics.push({ code: 'alias-conflict', level: 'error', path: alias, message: `路由别名 ${JSON.stringify(alias)} 与页面路径冲突。` })
  }

  const tabBarPaths = new Map<string, number>()
  for (const item of config.tabBar?.list ?? []) {
    const raw = item.pagePath
    const path = joinRoutePath('', raw)
    tabBarPaths.set(path, (tabBarPaths.get(path) ?? 0) + 1)
    if (/[?#]/.test(raw))
      diagnostics.push({ code: 'tabbar-invalid', level: 'error', path: raw, message: `TabBar pagePath ${JSON.stringify(raw)} 不能包含 query 或 hash。` })
    if (!paths.has(path))
      diagnostics.push({ code: 'tabbar-missing', level: 'error', path, message: `TabBar 页面 ${JSON.stringify(path)} 未在 pages/subPackages 中注册。` })
  }
  for (const [path, count] of tabBarPaths) {
    if (count > 1)
      diagnostics.push({ code: 'tabbar-duplicate', level: 'warning', path, message: `TabBar 页面 ${JSON.stringify(path)} 重复出现。` })
  }
  return diagnostics
}
