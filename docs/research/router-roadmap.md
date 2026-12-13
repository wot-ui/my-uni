# Router 1.3 至 2.0 开发与验收记录

2026-12-13 从 [PR #15](https://github.com/wot-ui/my-uni/pull/15) 的功能分支 `9cf2a81` 开始，本地基线 7 个测试文件、209 项通过。该 PR 已合入 `main`，合并提交 `22c9f9a` 不包含本轮工作区改动。下列版本表示开发批次，包版本仍为 `1.2.0`。本地契约检查通过，平台运行范围见[三端复测](#三端复测)与 [H5 与 HarmonyOS 复测](#h5-与-harmonyos-复测)，发布前仍需通过[迁移与发布准备清单](../guide/router/migration-2.0.md)。

| 批次 | 依赖与工作 | 本地验收条件 | 进度 |
| --- | --- | --- | --- |
| 1.3 | 以 1.2 类型生成和双入口为基线，修复 URL 解析、校对文档 | 等号、重复键、数组、命名导航、片段有用例，安装说明区分 npm 与源码 | 本地通过 |
| 1.4a | 复用 1.3 解析器，公开 `resolve`、错误与并发策略 | 解析无跳转，旧守卫可用，覆盖四种并发策略、重复点击、循环重定向、平台失败 | 本地通过 |
| 1.4b | 依赖 1.4a 的守卫队列，处理首次路由与平台事件 | H5 宿主可取消导航，首次同步有 `isReady` 信号，清理监听且不重复调用 | 本地通过 |
| 1.5a | 依赖同步事件和错误处理，管理页面实例、栈和返回结果 | 同路径不同实例隔离，模拟页面出栈、主动返回、超时、失败和销毁均结束等待 | 本地通过 |
| 1.5b | 复用解析和栈回退逻辑，按页面类型选择跳转 | `open` 将 TabBar 别名映射到规范路径，拒绝携带查询或片段，普通页正常入栈 | 本地通过 |
| 1.6 | 使用 1.3 参数约定和平台过滤后的 pages.json，增加类型和配置诊断 | 编译期区分必填、可选和多余参数，报告路径、别名、名称和 TabBar 冲突 | 本地通过 |
| 1.7 | 基于前述元数据和导航事件，导出扁平路由表与开发调试能力 | 主分包和条件编译一致，示例直接消费，调试按需开启且可卸载 | 本地通过 |
| 2.0 准备 | 各批本地验收后，整理迁移和发布清单 | 双入口、类型、制品、示例、文档构建有记录，列明设备和发行缺口 | 清单完成，未发行 |

## 兼容与回退

1.x 继续支持手写路由、默认动态字符串、原有守卫签名、原生 `back` 调用和旧虚拟模块。改变参数编码、并发、首屏和诊断策略的功能按需开启。出现平台差异先关闭对应选项并保留复现用例。`/x` 仍为实验入口。版本升级、发布和远程分支操作单独授权。

## 本地验证记录

2026-12-13 使用 Node.js 22.19.0 和 pnpm 9.15.9。在仓库根目录执行下列命令。先构建主示例 H5，文档构建会复制其产物。

| 验证 | 命令 | 结果 |
| --- | --- | --- |
| 单测 | `pnpm -F @wot-ui/router exec vitest run` | 10 个文件、239 项通过，比基线增加 30 项 |
| 静态检查 | `pnpm -F @wot-ui/router lint`、`pnpm -F @wot-ui/router exec tsc --noEmit --skipLibCheck` | 均通过 |
| 类型消费 | `pnpm -F @wot-ui/router test:types` | 17 个类型用例通过，覆盖严格参数及旧声明 |
| 制品消费 | `pnpm -F @wot-ui/router test:package` | ESM、CJS、CLI 监听、主入口与 `/x` 运行时边界通过 |
| 主示例 | `pnpm type-check`、`CHOKIDAR_USEPOLLING=1 pnpm build:h5`、`CHOKIDAR_USEPOLLING=1 pnpm build:mp-weixin` | `createAutoRouter` 类型检查与两端构建通过 |
| 文档 | `pnpm -F docs type-check`、`pnpm -F docs docs:build` | 类型检查、客户端和服务端构建、静态渲染通过，存在大分块提示 |

独立复制 `examples/router-x`，使用本地压缩包 `wot-ui-router-1.2.0.tgz`。微信、Android、iOS 使用的 SHA-256 为 `eb89141aac83e76344cdc8c0fade93847d0dd1d87f07a54a307f2a2c03b1501b`。H5、HarmonyOS 使用修复后的包，哈希见[复测记录](#h5-与-harmonyos-复测)。使用 HBuilderX SDK `5.36.2026111207-alpha` 和 `UNI_PROJECT_TYPE=hbuilder`。五个目标的 VDOM 构建通过，三个 App 目标另行验证 Vapor、TypeScript 和 bytecode。示例未配置 AppID，未验证统计服务。

| 目标 | 本地验证范围 | Vapor `app-service.js` SHA-256 |
| --- | --- | --- |
| H5 | Chrome Headless 覆盖 R01–R13，21 个常规检查点和 1 个探针检查点通过。两份构建共 18 个文件的 SHA-256 校验通过 | 不适用 |
| 微信小程序 | VDOM 构建通过，临时工程使用接口测试号运行 | 不适用 |
| Android | 生成 `app-service.js` 和 `.bytes` | `8005f25852b940a70b8b97e7c37d3f50f8e21e7b75a8d45bb580b8d1fffe0987` |
| iOS | 生成 `app-service.js` 和 `.bytes` | `9ec11a8bb2194e36635c4a998819f9391d89d2c5fd494578a737f12ff7cabd17` |
| HarmonyOS | API 20 模拟器 R01–R12 通过，R13 验证调试宿主带参冷启动与探针导航 | `f0cc733d806a636a0e77d0a52660f6c37f9531fa032d3c17e11ae069a361120a` |

复测 App 时为各平台指定独立输出目录，设置 `UNI_APP_X=true`、`UNI_APP_X_VAPOR=true`、`UNI_APP_X_DOM2_DYNAMIC=true`、`UNI_APP_X_VAPOR_RENDER_TARGET=bytecode` 和 `UNI_APP_X_VAPOR_DEFAULT_SCRIPT_LANG=ts`。核对编译日志的实际目标及 `.bytes` 文件。本轮 Android 首次仅指定 Vapor 和渲染目标时，编译器选择了 `nativecode`，显式启用动态渲染后才生成字节码。

## 三端复测

2026-12-13 使用上述工作区制品。原始日志、截图和测试结果保存在本机 `examples/router-x/unpackage/verification/20261213/`，该目录由 Git 忽略。Android 和 iOS 主示例的 `app-service.js` 哈希见上表。两个模拟器均已关闭。

| 平台与环境 | 运行结果 | 本地证据（相对本轮目录） |
| --- | --- | --- |
| Android，`Pixel_3a_API_34_extension_level_7_arm64-v8a`，API 34，基座 `5.36.101476` | 主流程和单独执行的 R08 通过。覆盖 R01–R10 的首页、异步守卫与参数、取消、分包重定向、同路径多实例出栈、replace/reLaunch、原生导航、navigator、原生 TabBar 和系统返回。R12 恢复后页面栈与守卫计数不变 | `android/regression.log`、`android/navigator.log`、`android/r10-return-first.json`、`android/r12-resume.json` |
| iOS，iPhone 15 Pro，iOS 17.2，Xcode 27.2，基座 `5.36.101092` | XCUITest 共 12 项通过，0 失败。R01–R10 主流程 10 项含侧滑完成。`testR10CancelAndResume` 验证侧滑取消未卸载详情页、前后台恢复及再次返回。`testR12LifecycleScheme` 验证实例清理与带参启动 | `ios/RouterXUITests-20261213.xcresult`、`ios/ResumeState.xcresult`、`ios/Lifecycle.xcresult` |
| 微信开发者工具 `2.02.2612010`，VDOM，接口测试号 | 基础库 `3.18.1`、`3.18.2` 各通过 11/11 项冒烟和页面栈专项检查。两轮均覆盖带参直达、分包和同路径实例，未捕获异常均为 0 | `mp-weixin/mp-weixin-smoke.json`、`mp-weixin/weixin-navigation.json` 及 `mp-weixin/sdk-3.18.2/` 下同名文件 |

### 微信页面栈和恢复

- `verification/weixin.mjs` 在首页依次压入 9 个详情页，核对 10 个不同的页面 ID。第 11 页收到 `navigateTo:fail webview count limit exceed`，路由、页面实例和 `afterEach` 计数不变。返回后只移除栈顶，随后 `replaceAll` 回到首页。两步合计收到 9 次详情卸载事件。
- 脚本使用 `navigateBack()` 与 `switchTab()`，从 `navigator` 进入分包、返回、切换 Tab 再切回，`afterEach` 共增加 4 次。另在模拟器界面点击原生 TabBar、分包链接和左上角返回，回到首页时栈深为 1，分包页已卸载。见 `mp-weixin/ui-tab.json`、`mp-weixin/ui-target.json`、`mp-weixin/ui-back.json`。
- 在 `3.18.1` 详情页切后台，从场景 1001 恢复。记录到 `hide → show` 和同一详情实例再次 `onShow`。`id=resume`、两层页面实例及 `before/enter/resolve/after` 计数 `4/2/3/6` 均保持不变。见 `mp-weixin/ui-before-hide.json`、`mp-weixin/ui-after-show.json`。

### 生命周期和启动参数

在独立副本接入 `examples/router-x/verification/lifecycle.ts`。Android 探针 `app-service.js` 的 SHA-256 为 `2db4a209579b50ec0905e947d88eb0240d351391dd87dc952962e6accfb86b71`，iOS 为 `abeb800322bcf1a68691085793bc21723cb225aca3915067dc7e65360f211705`。证据为 `android/lifecycle.log` 与 `ios/lifecycle-final.log`。

- R11 两端各核对 26 条事件，含 5 次 `afterEach`。首页及分包默认在 `onShow` 后同步。详情在 `onLoad` 显式同步后立即拿到参数，随后出现 `onShow`、`onReady`、`onUnload`，返回后首页重新显示并同步。
- R12 重复安装、替换实例、重复 `dispose()`、重新安装通过。事件依次为 `first:/pages/detail/index`、`second:/pages/home/index`、`first:/pages/home/index`。清理后原 `unmount` 恢复，未残留路由属性。两端均显示 `Lifecycle Passed`。
- 微信 `3.18.1` 在异常探针后串行执行 `verifyLifecycle('fixture')`，使用固定参数复测安装与清理。结果为 `Lifecycle Passed`，计数 `4/2/3/5`，见 `mp-weixin/mp-probes-final.json`。微信启动参数另由冒烟用例验证。两端 App 的生命周期记录来自增加 `fixture` 选项前的 scheme 探针，未用新版本探针重跑 App。
- R13 部分覆盖。两端从 `appScheme` 收到 `routerxcheck://`，探针显式解析并跳转到详情，读到 `id=direct` 和 `text=中文%&`。Android 标准基座接收 `uniappx://` 时只在 `appScheme` 保留原始 URL，首页 `startupQuery` 仍为 `{}`，见 `android/r13-scheme.json`。实际应用需要配置宿主入口并处理参数，尚未验证发行包自动直达。

### 异常回调和 Android 末页退出

三端在独立副本运行 `verification/failures.ts`。访问缺失页、守卫取消、对普通页调用 `pushTab` 分别产生 `notFound`、`aborted`、`platformError`。每次先触发一次 `onError`，再由 `catch` 收到同类型错误。结束时仍在首页，栈深和 `afterEach` 次数均为 1。

| 平台 | 异常探针 `app-service.js` SHA-256 | 证据 |
| --- | --- | --- |
| Android | `ddfe58102eba220298230c1d6cab8a8b50fa9debe45e862625246caef8cdb9b7` | `android/failures-run.log`、`android/failures.png` |
| iOS | `97be690661fcaab460eb7a80681dc0576cdf092beea5f8278b18d09696aca939` | `ios/failures-clean.log`、`ios/failures-clean.png` |
| 微信 `3.18.1` | 不适用 | `mp-weixin/mp-probes-final.json` 中的 `Failures Passed` |

Android 同一副本接入 `verification/last-page.android.ts`。首页单次系统返回触发 `onLastPageBackPress`，保留首页。随后两次返回间隔 448 ms，触发探针定义的 2 秒内双击退出逻辑。调用 `uni.exit()` 后，同一任务先后出现 `wm_finish_activity`、`wm_destroy_activity`、`wm_task_removed`。见 `android/last-probe-single.log`、`android/last-probe-double.log`、`android/last-probe-after.log`。双击策略由示例探针提供，路由库不接管末页退出。

### 问题与回归

- 为示例的 `getCurrentPages()` 探针补齐 `options` 和页面 ID 类型。Android 自动化改为等待页面就绪和前后台焦点，校验调试目标与产物哈希。路由库未发现需要修改的运行时问题。
- Android 曾出现 `system_server` 的 `AssetManager.finalize()` 超时和 System UI ANR。将本轮独立模拟器调至 540 × 1110、density 220 后主流程重跑通过。`android/system-crash.log` 和 `android/interrupted.log` 保留中断信息。补测期间仍有系统无响应，长期稳定性待复测。
- 微信游客模式和空 AppID 曾被拒绝，改用临时工程中的接口测试号通过。自动化原生控件接口未可靠触发返回和切换，改用页面 API 并单独点击控件回归。将 `libVersion` 指定为 `3.5.5` 后，公共和私有配置两种尝试均实际加载 `3.18.2`，未计入低版本覆盖。
- 三端复测时的 235 项单测、17 个类型用例、`tsc`、lint 和制品消费检查均通过。单测在沙箱内解析 `localhost` 失败，制品测试的文件监听报 `EMFILE`，两项在本机环境重跑通过。

## H5 与 HarmonyOS 复测

2026-12-13 在 `router-uni-app-x` 的 `9cf2a81` 加工作区修改上复测。HBuilderX SDK `5.36.2026111207-alpha`，修复后本地包 `wot-ui-router-1.2.0.tgz` 的 SHA-256 为 `11565adf8800d88a17fd09684dc4b116d65972684beedc14c5e266bc59cb4417`。本节证据相对本机 `examples/router-x/unpackage/verification/20261213/`，由 Git 忽略。此前三端记录对应前一份制品。

### H5 全场景

Chrome Headless `158.0.8127.109`、VDOM。R01–R13 通过，常规示例 21 个检查点和独立探针 1 个检查点。两次运行均无未捕获异常和业务控制台错误，分别单列 1 次和 2 次 `favicon.ico` 404。`h5/h5-smoke.json` 和 `h5/h5-probe.json` 保存页面文字、页面栈、计数和事件。构建和哈希见 `h5/dist-fixed.log`、`h5/probes-fixed.log`、`h5/assets.sha256`。

| 场景 | 实测结果 |
| --- | --- |
| R01–R04、R11 | 首屏 `launch → before → beforeResolve → after → load → show → ready`。异步详情在 `beforeResolve` 前执行 `beforeEnter`，`onLoad` 同步前后参数一致。取消停留首页，重定向仅对分包目标执行一次 `afterEach`。 |
| R05–R09 | 同路径新参数创建 `detail-3`，同一路由记录的 `beforeEnter` 不重跑。`replace` 后返回原详情，`replaceAll` 仅余首页。直接 uni、navigator、`pushTab` 和点击 TabBar 后页面栈与显示路由一致。 |
| R10、R12 | History 后退、前进各经过一次守卫流程，恢复原参数。详情页实际收到 `hidden → freeze → resume → visible`，计数保持 `2/1/2/2`。探针通过 `isReady()` 等待首屏，验证重复安装、替换、重复清理与重新安装，最终 `6/1/5/5`。 |
| R13 | 导航后刷新、带参直达与再次刷新均通过。`a=b`、`中文%&`、字面 `%41` 在守卫与 `currentRoute` 中保持原值。直达 `text=%2541` 时，宿主原始 `onLaunch` 把值解为 `A`，业务应读取路由归一化后的值。 |

本轮修复了两个 H5 问题。取消时 uni 的 `cancelled` 会覆盖守卫失败，现保留对应导航的错误，`onError` 和调用方都收到 `aborted`。刷新时按 uni 写入的 History 记录还原参数，避免守卫收到重复编码值，活动页面的 `syncRoute` 保留桥接已解析的 query。新增 4 个回归用例修复前均失败，修复后 10 个文件共 239 项通过。另通过 17 个类型用例、`tsc`、ESLint 和制品消费检查。见 `h5/regression-before.log`、`h5/regression-after.log` 和 `h5/package-check.log`。

### HarmonyOS 模拟器

独立 HVD `RouterX20`，OpenHarmony `6.0.0.47` / API 20，Vapor + TypeScript + bytecode，ArkTS 运行时。初次启动在安装前遇到 `SceneBoard` 反复退出。改用 540 × 1164、density 240、2 核和 3 GB 内存后完成复测。使用 DevEco 工程 `io.dcloud.uniappx` 和绑定模拟器的 OpenHarmony debug profile，三份 HAP 均通过 `verify-app` 并安装。以下文件位于 `harmony/`。

| 调试制品 | SHA-256 | 构建与验签 |
| --- | --- | --- |
| `fixed.hap` | `1392c27328aa17c380411e8b60fcf48bcabcc78b3cd317fb45f71c07a0669f05` | `fixed.log`、`fixed-hvigor.log`、`fixed-verify.log`、`fixed.sha256` |
| `probe.hap` | `8905ca7b30277115b094df3276c680826fb2d4a676c2b8418fc64f5d8ebacd3c` | `probe.log`、`probe-hvigor.log`、`probe-verify.log`、`probe.sha256` |
| `implicit.hap` | `19acee252f3a91721c4d74146d27be6ffd0de48959bc592733c65c76a6a8a5fa` | 复用探针脚本，临时注册 scheme。见 `implicit-hvigor.log`、`implicit-verify.log`、`implicit.sha256` |

- R01–R04、R11 通过。首页与分包默认在 `onShow` 后同步，详情 `onLoad` 显式同步后立即读到 `id=1` 和 `中文%&`。取消显示 `NavigationCancelled`，保持首页。重定向仅对 `from=guard` 触发一次完成事件。见 `r01.log` 至 `r04.log` 和同名截图。
- R05–R08 通过。同路径两实例分别为 `detail-2` 和 `detail-3`。替换后卸载 `detail-3`，系统返回卸载分包并恢复 `detail-2` 和原参数，再返回 `home-1`。`reLaunch` 卸载详情并创建新首页。直接 uni 和 navigator 分别到达 `id=native` 与 `from=navigator`。见 `stack-home.log`、`r06-relaunch.log`、`r07.log`、`r08.log`。
- R09–R10 通过。点击 TabBar 回访复用 `tab-2` 和 `home-1`。系统 `Back` 逐层卸载同路径详情，恢复原参数。末页单次返回及间隔 1082 ms 连按两次均保留首页，宿主消费返回事件。见 `r09-return.log`、`system-home.log`、`system-last.jpeg` 和 `stack-last.log`。初次小写按键未生效的 `navigation.log` 不计入验收。
- R12 通过。`Home` 切后台后恢复同一 `detail-2`，参数和计数 `1/1/1/2` 不变。探针验证安装与清理，事件依次为 `first:detail → second:home → first:home`。见 `bg-before.log`、`bg-during.jpeg`、`bg-after.log` 和 `probe-run.log`。
- R13 调试宿主带参冷启动通过。指定 Ability 后，`appScheme` 和 `appLink` 收到完整 URL，首页 query 为空。见 `check-scheme.log` 和 `probe-run.log`。
- R13 另测系统隐式唤起。默认基座未注册协议，系统返回 `10103101`。仅在临时工程为 `EntryAbility` 注册 `routerxcheck://pages/detail/index` 后，强制停止应用，用相同的 `aa start -A ohos.want.action.viewData -U …` 命令重试，未指定包名或 Ability 即冷启动成功。探针从 `appScheme` 解析并主动导航，详情收到 `id=direct` 和 `text=中文%&`。见 `implicit-before.log`、`implicit-start.log`、`implicit-run.log` 和 `implicit-run.jpeg`。发行包外部链接自动直达仍待验证。

两端异常探针均显示 `Failures Passed`，随后显示 `Lifecycle Passed`。三类失败 `notFound`、`aborted`、`platformError` 均先触发一次 `onError`，随后 `catch` 收到同类型错误。HarmonyOS 分段应用日志中未发现 FATAL、未捕获异常或 JS 崩溃。首批 26 份日志摘要见 `harmony/route-audit.json`，隐式唤起另见 `harmony/implicit-run.log`。

## 待验收项目

参照 [R01–R13 测试计划](./router-uni-app-x-full-platform-test-plan.md) 补测，历史证据仅覆盖此前实现。记录设备、SDK、平台、候选提交、场景和结果后再调整支持声明。

- [ ] 使用可实际加载 `3.5.5` 的微信环境复测基础库下限，核对 `systemInfo().SDKVersion`。在有权限的真机上验证分享、扫码直达与返回手势。
- [ ] 使用实际宿主验证 App 冷启动直达。在真机复测 Android 系统返回与末页退出、iOS 侧滑完成与取消、原生 TabBar、同路径多实例、前后台恢复和实例清理，并在稳定环境补跑长时间测试。
- [ ] HarmonyOS 真机复测系统返回、Tab 缓存、分包、启动参数与生命周期。
- [ ] 核验 APK、IPA、HAP 发行签名、安装、升级与回退。候选版本确定并获得授权后再验证发布和干净项目安装。
