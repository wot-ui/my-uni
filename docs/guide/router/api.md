# API 文档

本文覆盖当前仓库源码。自动路由、导航策略、页面栈和检查器的版本范围见 [2.0 迁移与发布准备](./migration-2.0.md)。

## createRouter

▸ createRouter(options): `Router`

创建一个可以被 Vue 应用使用的 Router 实例。

### 参数
| 名称 | 类型 |描述|
| --- | --- | -- |
| options | `RouterOptions` |`RouterOptions`|

### 返回值
`Router` 实例，包含以下属性和方法：

| 属性/方法 | 类型 | 描述 |
| --- | --- | --- |
| `currentRoute` | `Ref<RouteLocationNormalized>` | 当前路由信息的响应式引用 |
| `routes` | `RouteRecordRaw[]` | 路由表配置数组 |
| `push` | `(to: RouteLocationRaw) => Promise<any>` | 保留当前页面，跳转到应用内的某个页面 |
| `replace` | `(to: RouteLocationRaw) => Promise<any>` | 关闭当前页面，跳转到应用内的某个页面 |
| `replaceAll` | `(to: RouteLocationRaw) => Promise<any>` | 关闭所有页面，打开到应用内的某个页面 |
| `pushTab` | `(to: RouteLocationRaw) => Promise<any>` | 跳转到 tabBar 页面 |
| `back` | `(back?: RouteBackRaw) => void` | 返回上一页面或多级页面 |
| `beforeEach` | `(guard: NavigationGuard) => () => void` | 注册全局前置导航守卫，返回移除守卫的函数 |
| `beforeResolve` | `(guard: NavigationGuard) => () => void` | 注册全局解析前守卫，在路由级 `beforeEnter` 之后执行，返回移除守卫的函数 |
| `afterEach` | `(guard: NavigationHookAfter) => () => void` | 注册全局后置导航守卫，返回移除守卫的函数 |
| `install` | `(app: App) => void` | Vue 插件安装方法 |

## 自动路由与诊断

`createAutoRouter(config, options?)` 接受虚拟模块的默认导出或页面配置，优先使用已有的 `routes`。第二个参数接受除 `routes` 外的 `RouterOptions`。`flattenPages(config)` 拼接主分包路径并标注 `packageRoot`、`isTabBar`。`diagnosePages(config)` 从原始页面配置返回含 `code`、`level`、`message` 的诊断数组。详见[类型与诊断](./typed-routes.md)。

## 解析与导航状态

| 调用 | 行为 |
| --- | --- |
| `router.resolve(to)` | 同步返回规范化对象，不触发守卫和跳转。未注册时抛出 `notFound` |
| `router.hasRoute(name)` | 按名称查询，返回布尔值 |
| `router.isReady()` | 首次路由同步且 `onInitialRoute` 完成后兑现，初始化回调抛错时拒绝。安装前或首屏一直取消时保持等待 |
| `router.open(to)` | 普通页面走 `push`，TabBar 走规范路径的 `pushTab`。TabBar 不接收查询参数和片段 |
| `router.onError(handler)` | 监听进入调度器的前进导航失败，回调收到错误和原始目标，返回取消监听函数 |

`isNavigationFailure(error, type?)` 区分守卫阻止 `aborted`、被取代或取消 `cancelled`、重复 `duplicated`、未找到 `notFound`、核心重定向超限 `redirectLoop` 与原生失败 `platformError`。业务守卫抛出的异常仍可直接捕获。监听不会吞掉 Promise 拒绝。同步解析、`open` 预检和栈方法的错误请在调用处处理。

## 页面实例与返回结果

`usePageRoute()` 在页面 `setup` 中绑定当时的栈顶页面对象。页面被覆盖后仍可读取自己的快照。`useRoute()` 跟随全局当前路由。没有可用的栈顶页面时 `usePageRoute()` 抛出 `notFound`。

| 调用 | 行为 |
| --- | --- |
| `getStack()` / `canGoBack()` | 按栈底到栈顶返回页面信息 / 判断是否至少两页 |
| `backTo(to, { fallback })` | 从栈顶查找最近匹配，指定查询时按 `fullPath` 匹配，命中当前页时不跳转。未命中默认拒绝，`fallback: true` 会调用 `open` |
| `pushOrBack(to)` | 等同开启 `fallback` 的 `backTo` |
| `backOrHome(home?)` | 可返回时退一页，否则 `replaceAll` 到指定地址或路由表首项 |
| `pushForResult<T>(to, options?)` | 等待直接子页返回 `T`，同一父页面一次只能等待一个结果。仅支持普通入栈 |
| `backWithResult(value)` | 返回成功后交付结果，若无对应请求则执行 `backOrHome()` |

```ts
const selected = await router.pushForResult<{ id: string }>('/pages/picker/index', { timeout: 60000 })
console.log(selected.id)
```

选择页调用 `await router.backWithResult({ id: '42' })`。超时按单次 `timeout`、全局 `stack.timeout`、默认 30000 毫秒依次取值，`0` 关闭定时器。系统返回或替换页面在下次栈同步时取消等待，卸载也会取消。平台未上报变化时依靠超时，建议保留有限超时并捕获拒绝。

## 开发检查器

```ts
import { createRouterInspector } from '@wot-ui/router'

if (import.meta.env.DEV) {
  const inspector = createRouterInspector(router, { limit: 50 })
  const stop = inspector.subscribe(event => console.debug(event.method, event.type))
  console.debug(inspector.snapshot().stack.length)
  import.meta.hot?.dispose(() => {
    stop()
    inspector.dispose()
  })
}
```

检查器按方法记录 `push`、`replace`、`replaceAll`、`pushTab`、`open` 的开始、成功与失败，默认保留最近 100 个事件。`open` 内部调用另一个方法时，两次调用都会记录。成功事件的 `route` 来自原目标解析，重定向后的实际状态看 `snapshot().currentRoute`。直接调用 `uni` 和系统返回不生成方法事件。快照含业务参数，仅供本地调试；请勿直接上传日志。再次创建会卸载旧检查器。

## useRouter

▸ useRouter(): `Router`

返回路由器实例。在非 App Vapor 目标中，相当于在模板中使用 $Router。

>不可以脱离 Vue 上下文使用

> `@wot-ui/router/x` 的 App Vapor 目标不支持 `$Router`/`$Route`，模板和脚本都应使用 `useRouter()`/`useRoute()`。

### 返回值

`Router`



## useRoute

▸ useRoute(): `Route`

返回当前的路由地址信息。在非 App Vapor 目标中，相当于在模板中使用 $Route。

> App Vapor 不支持 `$Route`，请使用 `useRoute()`。

> 在 Vue 上下文中调用。外链直达或 H5 刷新时，首屏同步前仍可能读到初始值。可在 `onLoad` 读取入参或等 `router.isReady()` 完成后读取当前路由。

### 返回值

`Route`

## Router实例方法

导航目标中的 `path` 使用 `RoutePath`，`name` 使用 `RouteName`。配置声明后可提示项目内的候选值；默认仍接受动态字符串，严格模式才限制已注册的值。接入步骤见[路径与名称补全](./typed-routes.md)。

### push方法

`router.push(target: RouteLocationRaw): Promise<void>`

保留当前页面，跳转到应用内的某个页面，相当于使用 `uni.navigateTo(OBJECT)`。


### pushTab方法

`router.pushTab(target: RouteLocationRaw): Promise<void>`

跳转到 tabBar 页面，并关闭其他所有非 tabBar 页面，相当于使用 `uni.switchTab(OBJECT)`。

### replace方法

`router.replace(target: RouteLocationRaw): Promise<void>`

关闭当前页面，跳转到应用内的某个页面，相当于使用 `uni.redirectTo(OBJECT)`。

### replaceAll方法

`router.replaceAll(target: RouteLocationRaw): Promise<void>`

关闭所有页面，打开到应用内的某个页面，相当于使用 `uni.reLaunch(OBJECT)`。

### back方法

▸ router.back(back?: RouteBackRaw): void

关闭当前页面，返回上一页面或多级页面，相当于使用 `uni.navigateBack(OBJECT)`。

### 参数
| 名称 | 类型 | 描述 |
| --- | --- | --- |
| back | `number \| RouteBackLocation` | 返回的页面数或返回配置对象。默认值为 `1`，表示返回上一页。 |

**RouteBackLocation 类型：**
| 属性 | 类型 | 描述 |
| --- | --- | --- |
| delta | `number` | 返回的页面数，默认值为 `1` |
| animationType | `AnimationBackType` | 窗口关闭动画类型，例如 `slide-out-right`、`pop-out` |
| animationDuration | `number` | 窗口动画持续时间，单位为 ms |

## 路由补全类型

`1.2.0` 已支持补全类型与 `/typed-routes`，新版插件入口及接入方式见[路径与名称补全](./typed-routes.md)。

以下类型从 `@wot-ui/router` 导出：

| 类型 | 用途 |
| --- | --- |
| `RouterTypeConfig` | 通过模块增强注册 `path`、`name` 字符串字面量联合类型，以及可选的 `strict: true` |
| `RoutePath` | 导航路径类型，支持已注册路径及其 `?query` 形式 |
| `RouteName` | 导航名称类型 |

未注册的字段保持 `string`。默认模式在提供补全的同时接受普通字符串；严格模式只接受已注册字段的候选值。`RouteRecordRaw` 仍用于定义运行时路由，补全声明不会代替路由配置。

## 路由声明生成工具

从 `@wot-ui/router/typed-routes` 导入，仅供 Node.js 构建配置或脚本使用。

该子入口同时导出以下类型（不从 `@wot-ui/router` 主入口导出）：

| 类型 | 结构与用途 |
| --- | --- |
| `RouteTypePage` | 单个页面：`path: string`，可选 `name: string`、`aliasPath: string` |
| `RouteTypePagesConfig` | 页面集合：可选 `pages` 和 `subPackages`；每个分包包含 `root` 和 `pages` |
| `RouteTypeOptions` | 生成选项：可选 `strict: boolean`；写入工具额外要求 `dts: string` |

```ts
import type { RouteTypePage, RouteTypePagesConfig, RouteTypeOptions } from '@wot-ui/router/typed-routes'
```

### writeRouteTypes

`writeRouteTypes(config, options): void`

根据页面配置生成声明文件。内容未变化时跳过写入，父目录不存在时自动创建。在同目录写完唯一临时文件后原子替换目标文件；写入或替换失败时尝试清理临时文件，并抛出原始异常。调用方可以补充输出路径等上下文，但应继续抛错，避免使用过期类型。

Windows 的替换操作遇到 `EPERM` / `EACCES` 时，间隔 10、20、40、80ms 重试，最多尝试 5 次。同步钩子最多额外等待 150ms，超过上限继续抛错；其他错误和平台不重试。

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `config` | `RouteTypePagesConfig` | 页面配置，结构见下方示例；调用方应提供与运行时路由一致的数据 |
| `options.dts` | `string` | 必填，声明文件输出路径；相对路径基于进程工作目录，推荐使用绝对路径 |
| `options.strict` | `boolean` | 默认 `false`；为 `true` 时在生成声明中启用严格模式 |

```ts
import { writeRouteTypes } from '@wot-ui/router/typed-routes'

writeRouteTypes({
  pages: [{ path: 'pages/index/index', name: 'home' }],
  subPackages: [{
    root: 'subPages',
    pages: [{ path: 'detail/index', name: 'detail' }],
  }],
}, {
  dts: 'src/typed-router.d.ts',
})
```

每个页面包含 `path: string`，以及可选的 `name: string`、`aliasPath: string`。主包路径加上前导 `/`，分包路径拼接为 `/${root}/${path}`；别名按配置值原样收集，不拼接分包目录。路径和名称分别去重、排序，没有名称的页面只生成路径类型。

拼接前会去掉 `root` 和 `path` 的首尾斜杠，并过滤空片段。同名对应不同路径时会输出包含名称与冲突路径的警告，但不会中止生成；同名同路径的重复记录不警告。运行时路由表仍由调用方维护，需确保两边的路径一致。

生成声明始终包含 `path` 和 `name`；空集合输出 `never`。严格模式下，无名称页面仍可按路径导航，但不能使用名称导航；完全空的元数据不允许任何路径或名称导航。未开启严格模式时仍接受普通字符串。

### generateRouteTypes

`generateRouteTypes(config, options?): string`

接收相同的页面配置，返回声明文本，不写入文件。`options` 仅包含可选的 `strict`，适合已有文件生成流程的项目。

候选值按字典序排列，每行输出一个字面量，便于审阅页面增删。生成文件为 import 和模块增强声明分别添加 `prettier-ignore`，防止格式化后再次生成导致文件反复变化。

这两个工具不负责解析 `pages.json` 或监听文件变化。需要自动读取 `pages.json`、提供 `virtual:uni-pages` 时使用 [`viteRouterInfo()`](./typed-routes.md#vite-plugin)；只想生成类型时可用 `virtual: false` 或 [CLI](./typed-routes.md#cli)。其他项目需自行读取配置并在变化后重新调用。

