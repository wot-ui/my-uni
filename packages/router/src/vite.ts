import type { ModuleNode, Plugin, ResolvedConfig, ViteDevServer } from 'vite'
import type { PagesJsonPreprocessOptions, RouteTypePagesConfig } from './typed-routes'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'
import { diagnosePages, flattenPages, pagesJsonToPagesConfig, parseJsonText, preprocessPagesJson, resolvePagesJsonFile, resolveRouteTypesDts, writeRouteTypes } from './typed-routes'

export interface ViteRouterInfoOptions extends PagesJsonPreprocessOptions {
  /** 项目根目录，默认使用 Vite 的 root。 */
  cwd?: string
  /** pages.json 路径，相对 cwd；默认查找 src/pages.json 或 pages.json。 */
  pages?: string
  /** 声明输出路径，相对 cwd；默认 src/typed-router.d.ts 或根目录 typed-router.d.ts。传 false 可关闭。 */
  dts?: string | false
  /** 生成严格模式声明。 */
  strict?: boolean
  /** 是否提供 virtual:uni-pages 与 virtual:wot-pages，默认 true。 */
  virtual?: boolean
  /** pages.json 读取或类型生成失败时中断构建，默认只记录错误。 */
  failOnError?: boolean
  /** 输出路径、别名、名称和 TabBar 诊断；设为 error 可中断构建，默认 true。 */
  diagnostics?: boolean | 'error'
}

const EMPTY_MODULE = `export const pages = []
export const subPackages = []
export const tabBar = { list: [] }
export const routes = []
export default { pages, subPackages, tabBar, routes }
`

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readArray(value: unknown, label: string): Record<string, unknown>[] {
  if (value === undefined)
    return []
  if (!Array.isArray(value))
    throw new Error(`[@wot-ui/router] ${label} 必须是数组。`)
  return value.map((item, index) => {
    if (!isRecord(item))
      throw new Error(`[@wot-ui/router] ${label}[${index}] 必须是对象。`)
    return item
  })
}

function renderVirtualModule(value: Record<string, unknown>, file: string, config: RouteTypePagesConfig): string {
  const pages = readArray(value.pages, `${file}.pages`)
  const subPackages = readArray(value.subPackages ?? value.subpackages, `${file}.subPackages`).map((pkg, index) => ({
    ...pkg,
    pages: readArray(pkg.pages, `${file}.subPackages[${index}].pages`),
  }))
  const routes = flattenPages(config)
  const tabBar = config.tabBar ?? { list: [] }
  return `export const pages = ${JSON.stringify(pages, null, 2)}
export const subPackages = ${JSON.stringify(subPackages, null, 2)}
export const tabBar = ${JSON.stringify(tabBar, null, 2)}
export const routes = ${JSON.stringify(routes, null, 2)}
export default { pages, subPackages, tabBar, routes }
`
}

/**
 * 读取 uni-app / uni-app x 的 pages.json，提供路由虚拟模块并生成类型声明。
 *
 * 插件不扫描页面、不修改 pages.json，也不依赖页面宏或 pages.config；
 * pages.json 是路由信息的唯一来源。
 */
export function viteRouterInfo(options: ViteRouterInfoOptions = {}): Plugin {
  const virtualIds = ['virtual:uni-pages', 'virtual:wot-pages']
  const resolvedVirtualIds = virtualIds.map(id => `\0${id}`)
  let config: ResolvedConfig | undefined
  let devServer: ViteDevServer | undefined
  let cwd = ''
  let watchFiles: string[] = []
  let pagesJson = ''
  let dts = ''
  let moduleSource = EMPTY_MODULE
  let timer: ReturnType<typeof setTimeout> | undefined
  let hasWatchError = false
  let cleanupServer: (() => void) | undefined

  const fail = (message: string, error?: unknown): void => {
    const detail = error instanceof Error ? `：${error.message}` : ''
    const text = `[@wot-ui/router] ${message}${detail}`
    if (options.failOnError)
      throw error instanceof Error ? error : new Error(text)
    config?.logger.error(text)
  }

  const read = (): boolean => {
    if (!cwd)
      return false
    try {
      pagesJson = resolvePagesJsonFile(cwd, options.pages)
      dts = options.dts === false ? '' : resolveRouteTypesDts(cwd, pagesJson, options.dts)
      const source = preprocessPagesJson(readFileSync(pagesJson, 'utf8'), {
        platform: options.platform ?? process.env.UNI_PLATFORM,
        defines: options.defines,
      })
      const value = parseJsonText(source, pagesJson)
      if (!isRecord(value))
        throw new Error(`${pagesJson} 顶层必须是对象。`)
      const pagesConfig = pagesJsonToPagesConfig(value, pagesJson)
      const diagnostics = options.diagnostics === false ? [] : diagnosePages(pagesConfig)
      const errors = diagnostics.filter(item => item.level === 'error')
      for (const diagnostic of diagnostics) {
        const message = `[@wot-ui/router] ${diagnostic.message}`
        if (diagnostic.level === 'error' && options.diagnostics === 'error')
          continue
        const warn = (config?.logger as unknown as { warn?: (text: string) => void } | undefined)?.warn
        if (warn)
          warn.call(config?.logger, message)
        else
          console.warn(message)
      }
      if (options.diagnostics === 'error' && errors.length)
        throw new Error(errors.map(item => item.message).join('\n'))
      const nextSource = renderVirtualModule(value, pagesJson, pagesConfig)
      if (dts) {
        try {
          writeRouteTypes(pagesConfig, { dts, strict: options.strict })
        }
        catch (error) {
          fail(`生成路由类型失败（${dts}）`, error)
        }
      }
      const changed = nextSource !== moduleSource
      moduleSource = nextSource
      return changed
    }
    catch (error) {
      fail(`读取路由信息失败（${pagesJson}）`, error)
      if (options.diagnostics === 'error')
        throw error
      return false
    }
  }

  const reload = (): void => {
    if (!devServer)
      return
    const seen = new Set<ModuleNode>()
    for (const id of resolvedVirtualIds) {
      devServer.moduleGraph.getModulesByFile(id)?.forEach((module) => {
        devServer!.moduleGraph.invalidateModule(module, seen)
      })
    }
    devServer.ws.send({ type: 'full-reload' })
  }

  const schedule = (): void => {
    if (timer)
      clearTimeout(timer)
    timer = setTimeout(() => {
      timer = undefined
      try {
        if (read() || hasWatchError) {
          hasWatchError = false
          reload()
        }
      }
      catch (error) {
        hasWatchError = true
        const cause = error instanceof Error ? error : new Error(String(error))
        const message = `[@wot-ui/router] 读取路由信息失败（${pagesJson}）：${cause.message}`
        config?.logger.error(message)
        devServer?.ws.send({
          type: 'error',
          err: {
            message,
            stack: cause.stack || '',
            id: pagesJson,
            plugin: 'vite-plugin-uni-router-info',
          },
        })
      }
    }, 50)
  }

  return {
    name: 'vite-plugin-uni-router-info',
    enforce: 'pre',
    configResolved(resolved) {
      config = resolved
      cwd = resolve(options.cwd ?? resolved.root)
      watchFiles = options.pages ? [resolve(cwd, options.pages)] : [resolve(cwd, 'src/pages.json'), resolve(cwd, 'pages.json')]
      read()
    },
    buildStart() {
      watchFiles.forEach(file => this.addWatchFile(file))
      read()
    },
    resolveId(id) {
      if (options.virtual === false)
        return null
      return virtualIds.includes(id) ? `\0${id}` : null
    },
    load(id) {
      if (options.virtual === false)
        return null
      return resolvedVirtualIds.includes(id) ? moduleSource : null
    },
    watchChange(id) {
      if (watchFiles.includes(resolve(id.split('?')[0])))
        schedule()
    },
    configureServer(server) {
      if (!watchFiles.length)
        return
      cleanupServer?.()
      devServer = server
      server.watcher.add(watchFiles)
      const onChange = (file: string) => {
        if (watchFiles.includes(resolve(file)))
          schedule()
      }
      server.watcher.on('add', onChange)
      server.watcher.on('change', onChange)
      server.watcher.on('unlink', onChange)
      cleanupServer = () => {
        server.watcher.off('add', onChange)
        server.watcher.off('change', onChange)
        server.watcher.off('unlink', onChange)
        hasWatchError = false
        devServer = undefined
        cleanupServer = undefined
      }
    },
    closeBundle() {
      if (timer) {
        clearTimeout(timer)
        timer = undefined
      }
      cleanupServer?.()
    },
  }
}
