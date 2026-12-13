# Router x 蒸汽模式全端兼容测试计划

> 2026-12-13 [H5 与 HarmonyOS 复测](./router-roadmap.md#h5-与-harmonyos-复测)中，H5 R01–R13 通过，含 21 个常规检查点和 1 个探针检查点。HarmonyOS API 20 模拟器 R01–R12 通过，R13 已验证指定 Ability 和系统按 scheme 隐式唤起两种调试冷启动，详情由探针主动导航，发行包自动直达待测。H5 取消错误和刷新参数修复后，路由单测 239 项通过。
>
> 2026-12-13 [三端复测记录](./router-roadmap.md#三端复测)覆盖 Android 系统返回及末页退出、iOS 侧滑完成与取消（XCUITest 共 12/12 通过）、微信基础库 `3.18.1` 和 `3.18.2`（各 11/11 冒烟及页面栈专项通过）。三端均验证了异常回调顺序、实例清理和前后台恢复。微信低版本、分享与扫码、App 发行宿主直达、真机和签名仍待验收。第 1.1 节保留 2026-12-05 的历史结果。
> 基线：`86c1e26`（2026-11-20）
> 目标入口：`@wot-ui/router/x`
> 目标模式：Android、iOS、HarmonyOS 的 App Vapor；H5、微信小程序作为同一入口的 VDOM 兼容端
> 关联实现记录：[router-uni-app-x-implementation.md](./router-uni-app-x-implementation.md)

“蒸汽模式”指实现记录中的 `vapor` 配置；“蒸汽”不是框架官方名称，本文只在本计划标题中沿用，正文统一写 Vapor。

## 1. 结论先行

### 1.1 2026-12-05 执行结果

本轮在基线 `86c1e26` 的未提交工作区执行，使用本地 pack 的 `wot-ui-router-1.2.0.tgz`（SHA-256 `96896081394760b1b5966ed9a541adc68bd45c6415ea5c693f4810ffb2df8392`）。原始大体积日志、截图和产物保留在本地 `examples/router-x/unpackage/verification/20261205/`；仓库内可访问的证据快照见 [`docs/public/verification/router-x/20261205/`](../public/verification/router-x/20261205/README.md)，其中包含场景 JSON、XCUITest 摘要、OCR 日志和构建哈希。

| 层/平台 | 结果 | 证据边界 |
| --- | --- | --- |
| C 契约 | 7 个测试文件、204 个测试全部通过；类型 15 个 fixture、24 项检查通过；pack 消费检查通过 | happy-dom/mock，不代表原生栈 |
| H5 | 11/11 场景通过，未捕获异常 0；覆盖 R01–R10（含浏览器 History）及 R13 的 query 直达/刷新 | Chrome CDP，VDOM |
| 微信小程序 | 11/11 场景通过；覆盖 R01–R07、R09 和 R13 启动 query | 开发者工具 `1.06.2504030`、基础库 `3.18.1`、`touristappid`；非真机 |
| Android | R01–R11、R13 有运行记录；无应用 crash；R12 未单独执行 | Vapor + TS + bytecode，Pixel_3a_API_34 模拟器，标准基座 `5.36.101476` |
| iOS | XCUITest 10/10 通过，覆盖 R01–R10（Vision OCR 断言页面路由）；侧滑取消未单独拆分 | Vapor + TS + bytecode，iPhone 15 Pro / iOS 17.2 模拟器 |
| HarmonyOS | 10 个场景通过，覆盖 R01–R10（含 R09 原生 tabBar）；R11–R13 未单独记录 | Vapor + TS + bytecode，OpenHarmony 6.0.0.47 / API 20 模拟器；本地调试签名 HAP |

结论：上述范围内可认为“模拟器/开发者工具验收通过”。**不能**据此声明真机或发行签名支持；未签名的 API/IPA 与 AGC 发布证书也未验证。

逐端覆盖并不等同于 R01–R13 全量通过：R11 只在 Android 有独立记录，R12 只有单元测试覆盖，R13 只在 Android/H5/微信有独立直达证据。第 4.2 节和第 6.1 节是完整验收要求；本轮结果应表述为“已完成范围内的模拟器/开发者工具复测”，不能写成“五端全场景完成”。

本轮保留的限制：

- iOS 旧版 3 个 XCUITest 用例曾因点击容器元素、未断言路由而被误判为通过；这些结果已移入 `ios/invalid-old-xcuitest/`，只以新的 10 个 OCR 用例为准。
- Android 高频 `adb input swipe` 会触发模拟器 System UI ANR（`Input dispatching timed out`）；改用 CDP 驱动并重启 System UI 后取得干净截图。这是模拟器输入压力，不是路由断言失败；但已作为证据限制记录。
- 微信开发者工具长会话曾出现一次 `reLaunch` 瞬时失败，重试后通过；不把开发者工具当成真机或低版本基础库证据。
- HarmonyOS 曾出现旧签名包冲突（`install sign info inconsistent`）；卸载旧包后安装本轮 HAP，`verify-app` 通过。

本计划不把“五端都能编译”当作“路由全端兼容”。验收结论必须同时满足以下分层：

| 层次 | 回答的问题 | 本轮要求 |
| --- | --- | --- |
| L0 构建 | 同一份包制品能否被各端编译，且目标模式正确 | 五端分别留编译日志；App 必须确认 Vapor + TS + bytecode |
| L1 契约 | 解析、query、守卫、去重、清理是否一致 | 单测、类型测试、tarball 消费检查全绿 |
| L2 运行 | 真实页面栈、生命周期、系统返回、原生入口是否正确 | 每个目标至少覆盖 R01–R13，不以 mock 代替 |
| L3 发行 | APK/IPA/HAP/小程序真机是否可发布 | 当前不是本计划默认门禁；作为独立发布验收 |

“蒸汽模式”在实现记录中对应 uni-app x 的 `vapor` 配置。当前 SDK 下 **只有 Android、iOS、HarmonyOS 的 App 目标实际走 Vapor**；H5 和微信仍按 VDOM 编译。因此：

- 不能把 H5 的守卫托管行为外推到 App Vapor。
- 不能把微信开发者工具结果直接标成“微信真机通过”。
- 不能只凭 CLI 退出码 0 判定目标模式正确，必须检查构建日志和产物。
- App Vapor 不支持 `$Route`/`$Router`；所有页面模板与脚本使用 `useRoute()`/`useRouter()`。

## 2. 测试对象与不变量

### 2.1 被测对象

- 运行时：`packages/router/src/x.ts` 与共享 `core.ts`。
- 页面探针：`examples/router-x`。
- 包制品：由 `node scripts/prepare-router-x.mjs` 构建并 pack 到示例 `node_modules` 的 tarball。
- 路由信息：只读 `pages.json` 的 `viteRouterInfo()`；本计划不测试它改写 `pages.json`，因为它没有该能力。

### 2.2 必须保持不变的行为

1. `push/replace/replaceAll/pushTab` 成功后才由平台事件或生命周期同步 `currentRoute`。
2. 同一 `fullPath` 的重复成功事件不会重复触发 `afterEach`；同一路径的新页面实例仍应被记录。
3. `beforeEach -> beforeEnter -> beforeResolve -> 导航 -> afterEach` 顺序不因端而变化。
4. `beforeEach` 返回 `false` 时页面不离开，Promise 以 `NavigationCancelled` 拒绝。
5. 重定向只对最终目标执行一次 `afterEach`；重定向循环在上限内失败。
6. `router.back()` 保持同步返回 `void`，不进入 `beforeEach`；带 `navType: 'back'` 的对象导航保持既有语义。
7. 非 H5 的直接 `uni` 调用、`navigator`、原生 tabBar、系统返回只做成功后的状态同步，不承诺可等待的前置取消。
8. 非 H5 的默认同步可能晚于页面 `onShow`；需要立即值时由活动主页面 `onLoad(query)` 调用 `router.syncRoute(query)`。
9. 微信 VDOM 的 URL 编码 query 只归一化一次，不能二次解码；其他目标保持原有 query 值。
10. `dispose()` 只移除本实例的监听和安装属性；重复安装、替换实例、应用卸载不遗留回调。

## 3. 环境矩阵

每一轮执行先冻结下表，再开始跑用例。Node/pnpm 版本可以不要求全局一致，但必须记录。

| 目标 | 渲染模式 | 最低验收环境 | 必记信息 |
| --- | --- | --- | --- |
| H5 | VDOM | Chrome Headless + 本地静态服务器 | 浏览器版本、SDK、构建产物路径 |
| 微信小程序 | VDOM | 微信开发者工具 Stable；测试基础库 ≥3.5.5 | 工具版本、基础库版本、AppID/游客模式 |
| Android | Vapor + TS + bytecode | arm64 模拟器 + x 标准基座 | 模拟器型号、Android API、基座版本、HBuilder 版本 |
| iOS | Vapor + TS + bytecode | iPhone 模拟器 + x Vapor 基座 | 模拟器型号、iOS 版本、Xcode、基座版本 |
| HarmonyOS | Vapor + TS + bytecode | OpenHarmony 模拟器 + DevEco API | 系统版本、API 版本、基座类型、签名方式 |

统一记录：

- 仓库提交、工作区是否干净、Node/pnpm 版本。
- uni-app x SDK、`@dcloudio/vite-plugin-uni`、Vue 版本。
- tarball 的 SHA-256、各端构建产物 SHA-256。
- 本轮是否使用 Vapor：以构建日志中的模式声明和产物为准，不以 `manifest.json` 单独判定。
- 设备/模拟器是否被其他任务占用；本轮不抢占其他会话的设备。

## 4. 用例矩阵

用例分为 **C（契约）** 与 **R（运行）**。C 层每次 PR 都应跑；R 层在每个平台发布候选或路由适配改动后跑。

### 4.1 C 层：自动化契约门禁

| ID | 场景 | 自动化落点 | 通过标准 |
| --- | --- | --- | --- |
| C01 | 路由解析与别名 | `router.test.ts` | path/name/params/query/alias 结果一致 |
| C02 | 五种导航映射 | `router.test.ts` | 分别调用正确的 `uni.*`，参数透传正确 |
| C03 | 守卫顺序、取消、抛出、重定向、循环 | `guards.test.ts` | 顺序、拒绝原因、导航次数正确 |
| C04 | 同路径不同参数与返回参数恢复 | `router.test.ts` | 新实例参数不被去重吞掉，返回能恢复 |
| C05 | 页面生命周期同步与 `onShow` | `router.test.ts` | 不重复 `afterEach`，参数不串页 |
| C06 | x 入口安装、卸载、重复安装、替换实例 | `x.test.ts` | 监听数量与属性恢复正确 |
| C07 | 微信 query 只解码一次、冷启动页面栈为空 | `x.test.ts` | 中文、`%`、`&` 结果稳定 |
| C08 | H5 vue-router 桥接、首次导航、History、tab | `x.test.ts` | 守卫与 `currentRoute` 同步 |
| C09 | H5 query 二次编码边界 | `x.test.ts` | 守卫看到业务原始 query |
| C10 | `useRoute` 注入与响应式渲染 | `hooks.test.ts`、`x.test.ts` | 模板随 `currentRoute` 更新 |
| C11 | 类型入口与补全 | `test:types` | `/x`、主入口、生成声明均通过 |
| C12 | tarball ESM/CJS 消费边界 | `check:package` | 无 Node 运行时依赖泄漏，入口可消费 |

执行命令：

```sh
pnpm -F @wot-ui/router exec vitest run
pnpm -F @wot-ui/router test:types
pnpm -F @wot-ui/router check:package
```

### 4.2 R 层：真实目标运行

每个平台都必须跑完下列场景；不适用的场景要写明“不适用 + 原因”，不能留空。

| ID | 场景 | 操作 | 必须观察 | 重点风险 |
| --- | --- | --- | --- | --- |
| R01 | 冷启动与首屏 | 直接启动首页 | `currentRoute` 为 `/pages/home/index`；`useRoute` 首屏可见；`afterEach` 一次 | 监听注册晚于首屏 |
| R02 | 异步守卫 push | 打开详情，参数含中文、`%`、`&` | 守卫顺序正确；query 只编码一次；`onLoad` 内 `syncRoute` 后立即值正确 | query 双重编码、afterEach 重复 |
| R03 | 取消 | `beforeEach` 返回 `false` | 页面不离开；Promise 为 `NavigationCancelled`；无错误页 | 误判成功或静默吞错 |
| R04 | 守卫重定向 | 重定向到分包 | 最终目标页面与 query 正确；只对最终目标 `afterEach` | 重定向目标重复执行 |
| R05 | 同路径新参数 | 详情页再次 push `id=2` | 新页面实例入栈；`currentRoute` 为新参数 | fullPath 去重吞新实例 |
| R06 | replace/replaceAll | 详情 replace 分包；详情 relaunch 首页 | 旧页面卸载；栈形态符合 API | 旧栈残留、动画参数错 |
| R07 | 直接 uni 导航 | 调用 `uni.navigateTo` 打开详情 | 页面成功；`currentRoute` 随后同步 | 只更新 API 回调、未更新全局路由 |
| R08 | navigator 组件 | 从首页进入分包 | 页面成功；状态同步 | 小程序/native 组件绕过拦截器 |
| R09 | tab 切换 | `router.pushTab` 与点击原生 tabBar | tab 状态与 `currentRoute` 一致；不叠加错误栈 | switchTab 不支持 query |
| R10 | 返回入口 | iOS 侧滑完成/取消；Android/HarmonyOS 系统返回；H5 History；微信返回 | 完成后栈顶与参数正确；取消后页面不变 | `onBackPress` 不可异步、侧滑不触发 |
| R11 | 生命周期时序 | 记录 `onLoad/onShow/onReady/onUnload` 与路由事件顺序 | 与第 2 节不变量一致；非 H5 明确标注默认同步晚于 onShow | 把默认行为误报成缺陷 |
| R12 | 安装与清理 | 重复安装、替换实例、卸载重进、前后台恢复 | 监听不倍增；旧实例不接收事件；无遗留属性 | HMR/缓存导致重复监听 |
| R13 | 宿主入口与异常 | 小程序启动参数/直达；H5 刷新/直达；App 冷启动带参 | query 恢复；无未捕获异常；错误回调顺序明确 | 直达丢参、刷新栈假设错误 |

### 4.3 可选增强探针

以下不作为本轮兼容承诺，只记录：

- `addInterceptor` 的 `invoke` 返回 `false`、改写 URL、Promise settle 顺序。
- 组件内守卫 `onBeforeRouteLeave/Update/Enter`。
- `dialogPage` 的路由事件与主栈隔离。
- 原生导航动画与手势的视觉连续性。
- HMR/热更新后的监听重建。

### 4.4 执行前夹具增量

`examples/router-x` 已覆盖主要导航按钮和 `useRoute` 展示，但执行 R 层前需要把下列观测字段显式化。它们只服务验证，不进入发布 API：

| 增量 | 落点 | 用途 |
| --- | --- | --- |
| `onReady` 记录 | `pages/home`、`pages/detail`、`pages/tab` | 对齐 R11 的完整生命周期顺序 |
| 启动 query 记录 | 首页 `onLoad(query)` | 覆盖 R13 的直达/冷启动带参 |
| `beforeEach/beforeResolve/afterEach` 计数 | `router.ts` 与 `route-status.vue` | 判断重定向、去重、重复安装是否多触发 |
| 结构化错误详情 | 导航包装函数 | 区分 `NavigationCancelled`、路由未定义、原生 fail |
| 原生回调阶段日志 | `navigate()` 包装与页面日志 | 对齐成功/fail/complete 的实际顺序 |
| 页面实例标识 | 页面 `onLoad` 记录 | 区分同路径新实例与旧实例 |
| 开发态重装探针 | 独立 dev-only harness | 覆盖 R12 的 dispose/替换实例；不进入常规页面 |

夹具修改应先单独提交，再开始各端跑测；否则不同平台可能使用不同探针版本，证据不可比较。

## 5. 分端执行清单

### 5.1 公共准备

```sh
node scripts/prepare-router-x.mjs
```

要求：

- 只把 pack 后的 tarball 解包到 `examples/router-x/node_modules/@wot-ui/router`，不直接链接源码。
- 记录 `examples/router-x/unpackage/package-source.json` 里的 tarball 路径和 SHA-256。
- 每次重新构建前清理对应目标的输出目录和缓存；iOS 必须卸载旧应用再装，避免数据容器缓存旧 bundle。

### 5.2 H5

执行：

- 构建 x 版 H5，确认日志为 VDOM 且 `DONE Build complete`。
- 用静态服务器提供产物，Chrome Headless + CDP 执行 R01–R13 中适用于 Web 的项。
- 必须测试浏览器 History 前进/后退、刷新、带 query 直达。

证据：

- 构建日志、最终产物 SHA-256。
- CDP 场景 JSON（每个场景的步骤、最终 DOM、导航次数）。
- 未捕获异常与控制台 error 计数；工具噪声单独列出。

### 5.3 微信小程序

执行：

- 构建 x 版微信小程序，记录 VDOM 模式。
- 开发者工具导入构建目录，记录工具版本和基础库版本。
- 优先使用支持路由事件的开发工具自动化；若 CLI 参数受限，记录实际驱动方式（CDP/工具自动化），不要伪造 CLI 成功。
- 覆盖 R01–R13 中适用于小程序的项，额外覆盖带启动参数直达、分包、navigator 和页面栈上限。
- 按[示例复测步骤](./router-roadmap.md#微信页面栈和恢复)区分 API 导航和模拟器控件点击。核对第 11 页失败后的原栈实例、返回后的剩余实例、重启后的卸载次数以及恢复前后的守卫计数。基础库以运行时 `SDKVersion` 为准。

证据：

- 构建日志、工具与基础库版本。
- 每场景截图/页面帧记录、未捕获 JS 异常计数。
- 路由超时等工具噪声保留原文，不写成通过。

### 5.4 Android

执行：

- 构建 `app-android`，确认 `UNI_APP_X_VAPOR=true`、bytecode 目标、最终日志为 Vapor。
- 用 arm64 x 标准基座安装并启动；首次启动前清理旧应用数据。
- 覆盖 R01–R13，必须包含系统返回、末页返回、应用前后台恢复。
- 若使用自动化，记录 ADB/UI Automator 命令与截图；无法自动化的手势逐项保留人工结论。

证据：

- 构建日志、`app-service.js`/`.bytes` SHA-256。
- logcat 中的路由日志片段与 crash/ANR 检查。
- 场景截图和页面栈记录。

### 5.5 iOS

执行：

- 构建 `app-ios`，确认 Vapor + bytecode。
- 使用模拟器安装前先 `simctl uninstall`，再安装新产物并启动；不得仅 terminate + install。
- 覆盖 R01–R13，必须包含侧滑完成与侧滑取消；若使用 XCUITest，记录用例名和结果。

证据：

- 构建日志、产物 SHA-256、模拟器型号与 iOS 版本。
- XCUITest/`simctl` 日志、截图、crash 日志。
- 对手动验证项明确注明“非自动化”，不得混入自动化通过率。

### 5.6 HarmonyOS

执行：

- 构建 `app-harmony`，确认 Vapor + bytecode。
- 使用 API 版本匹配的 DevEco 工程与基座；记录签名方式，不用未签名产物冒充运行通过。
- 覆盖 R01–R13，必须包含系统返回、tab 缓存、分包和 replaceAll。

证据：

- 构建日志、HAP 路径与 SHA-256、签名 profile 摘要。
- `hdc`/hilog 的分段日志（避免日志流被触摸注入打断）。
- 场景截图与 FATAL 检查。

## 6. 通过、失败与降级规则

### 6.1 通过

一个平台只有同时满足以下条件才标记“本端通过”：

1. 构建目标模式正确，产物哈希已记录。
2. R01–R13 中所有适用场景通过；不适用项有明确原因。
3. 没有未捕获 JS 异常、crash、ANR、FATAL。
4. 关键页面栈与 query 断言有可复核证据，不只凭截图肉眼判断。
5. 已知限制（如非 H5 返回不可前置取消、App Vapor 无全局属性）被记录为“设计边界”，而不是伪装修复。

### 6.2 失败

出现以下任一情况即判失败，并保留复现环境：

- 编译日志实际是 VDOM/nativecode，但被当作 Vapor 通过。
- 使用源码 alias/workspace 链接代替 pack 制品完成验收。
- 页面栈、query 或守卫顺序与第 2 节不变量不一致。
- 通过伪造 mixin、伪造私有页面字段或跳过真实页面生命周期让测试变绿。
- 只跑开发者工具/模拟器，却对外声明真机或发行支持。

### 6.3 降级

若某平台受阻于工具链而非库行为：

- 单独标记“环境阻塞”，不能记为通过。
- 保留工具版本、错误原文、尝试命令和最小复现。
- 先判断是否为已知工具问题；不在同一失败子代理/会话上反复重试。
- 恢复后在新的干净会话重新执行，不复用旧的脏设备状态。

## 7. 证据目录建议

2026-12-05 实际落盘：

```text
examples/router-x/unpackage/verification/20261205/
  source-and-artifacts.json
  h5/{build.log,assets.sha256,smoke.json,h5-*.png}
  mp-weixin/{build.log,assets.sha256,mp-weixin-smoke.json,smoke.log,artifacts/}
  android/{build.log,assets.sha256,android-clean-*,android-cdp-*,android-run*.log}
  ios/{build.log,assets.sha256,RouterXUITests-20261205-final.xcresult,screenshots/,ocr-all.log,invalid-old-xcuitest/}
  harmony/{build.log,hvigor.log,verify.log,router-x-signed.hap,harmony-r01..r10*.jpeg,invalid/}
```

每端目录内均保留构建日志、产物摘要和场景截图；`android-clean-*` 与 `harmony-r*` 为低负载或 OCR 定位后的有效证据，探索期的黑屏/误点截图已移入 `invalid/`，不作为通过依据。

建议每次验收使用独立目录（按仓库约定可放在被忽略的 `unpackage` 下）：

```text
verification/<date>-<sdk>/
  source-and-artifacts.json
  h5-build.log
  mp-weixin-build.log
  android-build.log
  ios-build.log
  harmony-build.log
  h5-results.json
  mp-weixin-results.json
  android-results.json
  ios-results.json
  harmony-results.json
  screenshots/
  device-logs/
```

`source-and-artifacts.json` 至少包含：

- `commit`、`dirty`、Node/pnpm 版本。
- SDK、编译器、Vue、HBuilder、微信工具、Xcode、DevEco 版本。
- 每个目标的构建模式、产物路径、SHA-256。
- 每个场景的 `result`、失败原文、重试次数。

## 8. 与 CI 的边界

2026-12-05 的 L1 已在本地执行：`vitest run` 7 个文件 204 个测试、`test:types` 15 个 fixture 24 项检查、`check:package` 全部通过。它们适合继续作为 PR 门禁；L2 仍应保持发布候选独立执行。

当前 CI 适合作为 L0/L1 门禁：

- `vitest run`
- `test:types`
- `check:package`
- 传统根项目 H5/微信/iOS 构建

不建议把 App Vapor 模拟器/真机自动化直接塞进默认 PR CI：

- 需要 macOS、HBuilder、标准基座、DevEco 等宿主能力。
- 模拟器和签名状态不稳定，容易把环境波动误报成代码回归。
- 路由运行验收应作为发布候选的独立流水线或人工验收清单。

建议后续增加：

- 定时/手动触发的 `router-x-platform.yml`，按平台拆分 job。
- 每个 job 上传 `verification/<date>-<sdk>/` 证据目录。
- PR 只强制 L1；平台 job 失败时先区分环境阻塞与真实回归。

## 9. 执行顺序与工作量

推荐顺序：

1. **契约冻结**：跑 C01–C12，确认基线单测、类型、pack 全绿。
2. **Web 与微信**：先验证最容易自动化的 VDOM 入口，暴露 query/History/页面栈问题。
3. **Android**：首个 App Vapor 目标，重点验证事件时序、系统返回、bytecode。
4. **iOS**：验证侧滑完成/取消和基座缓存。
5. **HarmonyOS**：验证 API 版本、签名、tab 缓存和系统返回。
6. **发行抽验**：真机和 APK/IPA/HAP/小程序体验版。

估算（一名熟悉该库的开发者，设备和工具链可用）：

| 阶段 | 内容 | 预计 |
| --- | --- | --- |
| A | C 层基线与证据模板 | 0.5 人日 |
| B | H5 + 微信开发者工具 R 层 | 1–2 人日 |
| C | Android + iOS R 层 | 2–3 人日 |
| D | HarmonyOS R 层 | 1–2 人日 |
| E | 真机/发行抽验与报告 | 2–3 人日 |

这些是计划估计，不是发布日期。遇到编译器、签名或基座阻塞时应先重估。

## 10. 当前基线与剩余缺口

本计划编写时已在本机执行：

```text
pnpm -F @wot-ui/router exec vitest run
  7 files, 204 tests passed

pnpm -F @wot-ui/router test:types
  15 fixtures passed; 24 completion checks passed

pnpm -F @wot-ui/router check:package
  ESM/CJS entries and runtime dependency boundaries passed
```

当前仍不能宣称“全端支持”的缺口：

- 微信真机、低版本基础库下限。
- Android/iOS/HarmonyOS 真机与 APK/IPA/HAP 发行制品。
- iOS 侧滑完成/取消及 Android/HarmonyOS 系统返回与末页行为的真机复核。
- 发行宿主从外部链接冷启动并自动直达指定页面。
- dialogPage、HMR、并发导航取消策略。
- 三类常见失败之外的并发、超时等异常回调顺序与 Promise settle 语义。

只有在上述缺口按本计划补齐、并留下可复核证据后，才能把文档中的“实验性”改为正式支持声明。
