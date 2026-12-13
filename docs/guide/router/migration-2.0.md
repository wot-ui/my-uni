# 从 1.x 迁移与准备 2.0

这份指南对应仓库开发版。1.3–1.7 表示计划批次，2.0 的最终默认值尚未确定。当前包版本仍为 `1.2.0`。请用包含下列接口的源码构建验证，勿根据工作区版本号判断 npm 包的能力。

## 兼容性对照

| 场景 | 保留的 1.x 行为 | 按需启用 |
| --- | --- | --- |
| 路由表 | 手写 `createRouter({ routes })`，插件原有 `pages` / `subPackages` 可用 | `createAutoRouter` 从虚拟模块或原始配置读取主包、分包和 TabBar |
| 参数 | `name` 配 `params`，`path` 配 `query`。数组以逗号连接，重复键取最后一项。值中间的 `=` 已修复 | `urlMode: 'structured'` 保留重复键、片段，别名转为规范路径。命名导航把 `params` 写入查询，再由 `query` 覆盖同名字段 |
| 导航 | 允许并发和重复请求，保留 `next` 与返回值守卫 | `navigation.concurrency` 选择 `queue`、`latest`、`ignore`，`preventDuplicate` 单独控制重复请求 |
| 首屏 | 主入口沿用页面生命周期，`/x` 使用平台事件，H5 自动桥接可用的宿主 | 主入口可设置 `h5Bridge: true`，两入口均可配置 `onInitialRoute` 并等待 `isReady()` |
| 页面与返回 | `useRoute()` 跟随栈顶，`back()` 仍返回 `void` | `usePageRoute()` 绑定页面，按需调用栈和结果 API。`stack.timeout` 只影响结果等待 |
| TabBar | 显式调用 `pushTab` | `open` 依赖 `isTabBar` 或 `tabBar.list`，拒绝向 TabBar 传递查询或片段 |
| 类型与诊断 | 默认保留动态字符串。插件默认报告冲突，错误级冲突不会自动终止构建 | `strict: true` 校验名称、路径和模板参数，`diagnostics: 'error'` 阻止错误配置进入构建 |

## 分步迁移

1. 保留手写路由和现有守卫，先验证原来的首页、分享链接、返回、登录重定向与分包跳转。主入口和 `/x` 在同一应用中只安装一个。App Vapor 使用组合式 API。
2. 接入[路由信息插件](./typed-routes.md#vite-plugin)，比较新旧路由表的路径、别名、名称和 TabBar 标记。自定义 `beforeEnter` 等函数仍需在应用代码里追加。各构建平台分别生成声明，避免沿用其他平台的条件编译结果。
3. 在切换参数处理前，用 `resolve()` 对照实际业务链接。特别检查数组、空值、百分号、`a=b`、重复键和片段。模板参数只负责生成地址，平台页面注册和动态路径匹配能力仍取决于宿主。
4. 按页面选择并发策略并捕获导航拒绝。`queue` 按调用顺序执行，`ignore` 在忙时拒绝新请求，`latest` 仅能取消尚未提交给平台的请求。已执行的守卫副作用不会撤销。`preventDuplicate` 按 `fullPath` 比较当前页与执行中的导航。
5. 在 H5 首次导航前安装路由并注册守卫。宿主已经完成的导航无法回放。原生平台在页面加载后才上报的事件只能同步状态。`onInitialRoute` 用于初始化，不能取消进入，回调中不要等待同一个 `isReady()`。
6. 对选择页等场景逐步换用[返回结果 API](./api.md#页面实例与返回结果)。验证主动返回、系统返回、超时、跳转失败、整栈替换和卸载。调试器只在开发环境开启。

```ts
import { createAutoRouter, isNavigationFailure } from '@wot-ui/router'
import config from 'virtual:uni-pages'

const router = createAutoRouter(config, {
  urlMode: 'structured',
  navigation: { concurrency: 'queue', preventDuplicate: true },
  stack: { timeout: 60000 },
})

async function showHome() {
  try {
    await router.open({ name: 'home' })
  }
  catch (error) {
    if (!isNavigationFailure(error, 'duplicated'))
      throw error
  }
}
```

示例假设已注册 `home`。若出现兼容差异，先恢复 `urlMode: 'legacy'`、`concurrency: 'allow'`、`preventDuplicate: false` 和主入口 `h5Bridge: false`。需要撤销类型约束时关闭 `strict` 并重新生成声明。自动路由可回退至原手写表，调试器用 `dispose()` 卸载。保留失败链接和设备信息用于回归。

## 发布准备清单

- [ ] 在候选提交上复跑单测、严格类型与补全、ESM/CJS 压缩包消费、CLI 监听、示例和文档构建，归档包哈希与环境版本。当前工作区结果见[开发记录](../../research/router-roadmap.md)。
- [ ] 复核每项拟改变的默认行为和迁移成本，确定是否在 2.0 切换。给旧选项列出支持期限与替代写法，更新版本说明和示例依赖。
- [ ] 按[分平台计划](../../research/router-uni-app-x-full-platform-test-plan.md)复测 H5 首屏、刷新、浏览器历史，微信基础库边界、分享和扫码直达，Android 系统返回、iOS 侧滑完成与取消、HarmonyOS 返回及前后台恢复。记录模拟器和真机各自的结果。
- [ ] 验证原生 TabBar 与同路径多实例，检查返回结果仅交付一次，取消或卸载后没有残留监听。确认生产环境关闭检查器。
- [ ] 分别核验 APK、IPA、HAP 的发行签名、安装、升级和回退。未验证的平台继续标注实验范围。
- [ ] 获得授权后再确定目标分支、版本号、候选包标签、发布负责人及回滚版本。发布后从干净项目安装核验入口与声明，再决定是否调整默认标签。
