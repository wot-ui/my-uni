# 更新日志 


## [1.3.0](https://github.com/wot-ui/my-uni/compare/v1.2.0...v1.3.0) (2026-12-19)


### ✨ Features | 新功能

* 新增实验性 `@wot-ui/router/x`，支持 uni-app x 命名导航、守卫、路由事件同步和实例清理。默认入口继续服务 uni-app。
* 新增 `@wot-ui/router/vite`、`@wot-ui/router/client` 和 `wot-router-types`，可读取现有 pages.json 并生成路由类型。

### 🐛 Bug Fixes | Bug 修复

* 保留动画类型兼容性，修复 H5 守卫重定向时的 replace 历史记录和 Vite 配置恢复问题。

[合并记录](https://github.com/wot-ui/my-uni/pull/15) · [各端验证范围](https://github.com/wot-ui/my-uni/blob/main/examples/router-x/README.md)

## [1.2.0](https://github.com/wot-ui/my-uni/compare/v1.1.2...v1.2.0) (2026-10-26)


### ✏️ Documentation | 文档

* ✏️  更新 Wot UI VS Code 插件介绍 ([3065758](https://github.com/wot-ui/my-uni/commit/3065758391d00ddbc351959c8a924d46bd8e1c26))
* ✏️  添加 wot-ui intellisense 相关文档 ([5e83ba1](https://github.com/wot-ui/my-uni/commit/5e83ba11d8913ce34878104e5bb09bb4f16b7a84))
* ✏️  remove gitee-vote-2025 ([7eba207](https://github.com/wot-ui/my-uni/commit/7eba207b6edb1d0c333f263469d80670c74daa22))


### ✨ Features | 新功能

* ✨ query 参数值支持 number 和 undefined ([520a5ac](https://github.com/wot-ui/my-uni/commit/520a5ac497d801e0affd5b0fa6814f14e59919d8))
* **router:** 支持路径与名称补全及路由类型生成 ([#11](https://github.com/wot-ui/my-uni/issues/11)) ([0857194](https://github.com/wot-ui/my-uni/commit/08571948b650d5e8f5107cc5f0b9cadfc3fcc956))


### 🐛 Bug Fixes | Bug 修复

* 🐛 修复当前页面跳转到当前页面路由信息中参数未同步更新的问题 ([#2](https://github.com/wot-ui/my-uni/issues/2)) ([014cae9](https://github.com/wot-ui/my-uni/commit/014cae9699b3ef8cebf0870ea76e4168a4637fce))
* 修复支付宝小程序编译 optional catch binding 问题 ([#8](https://github.com/wot-ui/my-uni/issues/8)) ([c60ca7e](https://github.com/wot-ui/my-uni/commit/c60ca7e4c950b727d04edaee9e8309e2f9a64a36))
* **router:** 保留 H5 查询参数解析结果并恢复 nullable 数组兼容 ([#14](https://github.com/wot-ui/my-uni/issues/14)) ([f18e291](https://github.com/wot-ui/my-uni/commit/f18e291b4a1323edb3890901aba4b9b0baaa9a5c))
* **router:** 区分显示与返回动画类型并补充类型回归测试 ([#12](https://github.com/wot-ui/my-uni/issues/12)) ([7d40b63](https://github.com/wot-ui/my-uni/commit/7d40b63263b3c21918bf282859607baef633246c))
* **router:** 修复导航参数类型并完善类型检查 ([#10](https://github.com/wot-ui/my-uni/issues/10)) ([425550f](https://github.com/wot-ui/my-uni/commit/425550f4dd5e6b247796857aebc93e2fd1152ea8))
* **router:** pass animation options to navigate APIs, closes [#5](https://github.com/wot-ui/my-uni/issues/5) ([#6](https://github.com/wot-ui/my-uni/issues/6)) ([b75ef32](https://github.com/wot-ui/my-uni/commit/b75ef3205855221b9c529f0dbd75d1f0f7a5d0e6))
* **router:** preserve page query across onShow lifecycle ([#13](https://github.com/wot-ui/my-uni/issues/13)) ([60b37a7](https://github.com/wot-ui/my-uni/commit/60b37a71ac51716314d56412e79fbdb5d96f564a))

### [1.1.2](https://github.com/wot-ui/my-uni/compare/v1.1.1...v1.1.2) (2026-01-05)


### 🐛 Bug Fixes | Bug 修复

* 🐛 修复 afterEach 重复触发的问题 ([0f4c5d5](https://github.com/wot-ui/my-uni/commit/0f4c5d5d1ae236310a887148dc922e3460e2ac7b))

### [1.1.1](https://github.com/wot-ui/my-uni/compare/v1.1.0...v1.1.1) (2026-01-05)


### ✨ Features | 新功能

* ✨ 调整 useRoute 的返回值为 reactive 类型 ([c602c2c](https://github.com/wot-ui/my-uni/commit/c602c2cf9e96867ba180c82ff5d59fddf8fa6126))

## [1.1.0](https://github.com/wot-ui/my-uni/compare/v1.0.0...v1.1.0) (2025-12-25)


### ✏️ Documentation | 文档

* ✏️  update docs ([2cb2be0](https://github.com/wot-ui/my-uni/commit/2cb2be00ee875f699bb0b697624ddbc7c0a7c930))
* ✏️  update wot-ui links ([97f5d9e](https://github.com/wot-ui/my-uni/commit/97f5d9e949626c8c34e232f96fa4cf76470a1610))


### ✨ Features | 新功能

* ✨ Router 支持在路由信息中获取 style 以及更多自定义字段信息 ([17b3264](https://github.com/wot-ui/my-uni/commit/17b32646ab3ca0766f403468f0a6d88f103311e7))

## [1.0.0](https://github.com/wot-ui/my-uni/compare/v0.0.19...v1.0.0) (2025-12-25)


### ✨ Features | 新功能

* ✨ 支持 uni-app vue3 路由、编程式导航、导航守卫等 ([e2125a4](https://github.com/wot-ui/my-uni/commit/e2125a4270e4a2a1a200724c0f13434758972e15))
