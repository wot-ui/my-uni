# Router x 全端验收证据（2026-12-05）

本目录是 `docs/research/router-uni-app-x-full-platform-test-plan.md` 的可复核证据快照。原始截图、构建产物和完整日志保留在本地被忽略的 `examples/router-x/unpackage/verification/20261205/`；这里只提交体积较小、能独立说明路由结果的 JSON、OCR 文本和测试摘要。

## 导航

| 平台 | 可访问证据 | 结论边界 |
| --- | --- | --- |
| H5 | [`h5/smoke.json`](./h5/smoke.json) | Chrome CDP；11 个场景，0 未捕获异常 |
| 微信小程序 | [`mp-weixin/smoke.json`](./mp-weixin/smoke.json) | 开发者工具游客模式；11 个场景，非真机 |
| Android | [`android-clean-r01-home.json`](./android/android-clean-r01-home.json) | Pixel 3a API 34 模拟器；13 个场景快照（2 个 clean、11 个 CDP） |
| iOS | [`ios/xcresult-summary.json`](./ios/xcresult-summary.json)、[`ios/ocr-all.txt`](./ios/ocr-all.txt) | iPhone 15 Pro / iOS 17.2 模拟器；XCUITest 10/10 |
| HarmonyOS | [`harmony/ocr-all.txt`](./harmony/ocr-all.txt)、[`harmony/device-and-hashes.txt`](./harmony/device-and-hashes.txt) | OpenHarmony 6.0.0.47 / API 20 模拟器；10 个 OCR 场景 |
| 构建与制品 | [`source-and-artifacts.json`](./source-and-artifacts.json) | tarball、各端产物摘要、工具链和场景汇总 |
| 截图总览 | [`evidence-overview.jpg`](./evidence-overview.jpg) | 九张代表截图；详细断言以 JSON/OCR 为准 |

## 场景编号对照

- H5 的 11 个 `results` 覆盖 R01–R06、R07 和 R09，并额外覆盖浏览器 History、navigator、同路径新参数以及带 query 直达/刷新。R08 的 navigator 与 R10 的浏览器返回合并在 `navigator and browser back` 用例中。
- 微信的 11 个 `results` 覆盖 R01–R06、R07 和 R09，额外覆盖原生 `navigateTo` 返回与启动 query 直达。R08 navigator、R10 返回在对应组合用例中验证。
- Android 的 JSON 文件按 `r01`–`r11`、`r13` 命名；`r03` 的 `error` 字段是预期的 `NavigationCancelled`，不是应用异常。`r05` 同路径新参数与 `r08`–`r10` 的页面栈/计数可在 JSON 中复核。
- iOS 的 XCUITest 用例名为 `testR01…`–`testR10…`，`xcresult-summary.json` 记录 10 个 passed、0 个 failed；`ocr-all.txt` 保留每张截图的页面路由文本。
- HarmonyOS 的 `ocr-all.txt` 以 `== r01-home` 到 `== r10-back` 分段，`device-and-hashes.txt` 记录 HAP SHA-256 与模拟器信息。
- R12（安装/清理）没有独立的设备运行证据，只由 `x.test.ts` 的单元测试和安装/卸载断言覆盖；不能把它写成“模拟器实测通过”。
- R11 只在 Android 有 `android-cdp-r11-background-resume.json`；iOS、HarmonyOS、H5 和微信没有单独的 R11 证据文件。
- R13 只在 Android/H5/微信有直达或冷启动带参证据；iOS、HarmonyOS 未单独标注该项。

本目录不包含 HAP、IPA、APK、`.xcresult` 二进制包或证书。它们是本地构建/签名产物，不是可移植的评审证据；需要复核时可依据 `source-and-artifacts.json` 的路径和 SHA-256 在本地重新生成。

## 证据边界

这些结果是模拟器或开发者工具结果，不代表真机、低版本微信基础库或发行签名链路通过。Android 的高频 `adb input swipe` 会触发模拟器 System UI ANR；本轮用 CDP 驱动并重新采集有效截图，该限制不影响路由断言，但仍需在发布说明中保留。
