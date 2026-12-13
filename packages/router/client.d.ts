declare namespace WotRouterPages {
  interface PageRoute {
    path: string
    name?: string
    type?: string
    style?: Record<string, unknown>
    layout?: string
    aliasPath?: string
    [key: string]: unknown
  }

  interface SubPackage {
    root: string
    pages: PageRoute[]
    [key: string]: unknown
  }
}

declare module 'virtual:uni-pages' {
  export const pages: WotRouterPages.PageRoute[]
  export const subPackages: WotRouterPages.SubPackage[]
  export const tabBar: { list: { pagePath: string, [key: string]: unknown }[], [key: string]: unknown }
  export const routes: (WotRouterPages.PageRoute & { path: string, isTabBar?: boolean })[]
  const config: { pages: typeof pages, subPackages: typeof subPackages, tabBar?: typeof tabBar, routes?: typeof routes }
  export default config
}

declare module 'virtual:wot-pages' {
  export const pages: WotRouterPages.PageRoute[]
  export const subPackages: WotRouterPages.SubPackage[]
  export const tabBar: { list: { pagePath: string, [key: string]: unknown }[], [key: string]: unknown }
  export const routes: (WotRouterPages.PageRoute & { path: string, isTabBar?: boolean })[]
  const config: { pages: typeof pages, subPackages: typeof subPackages, tabBar?: typeof tabBar, routes?: typeof routes }
  export default config
}
