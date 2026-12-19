<p align="center">
  <img alt="logo" src="https://my-uni.wot-ui.cn/logo.svg" width="200">
</p>

<h1 align="center">
My Uni
</h1>

<p align="center">专为 uni-app 开发的摸鱼插件库，包含路由、CI/CD 等插件，助你轻松工作，天天摸鱼！</p>

<p align="center">
  <a href="https://my-uni.wot-ui.cn/guide/introduction">📖 快速开始</a>
  <a href="https://my-uni.wot-ui.cn/demo/#/">📱 查看演示</a>
  <a href="https://blog.wot-ui.cn/about">👤 关于作者</a>
</p>

## 特性

- 🚀 **多平台覆盖** - 支持 APP、H5、微信小程序 等平台

- 💪 **支持 TypeScript** - 使用 Typescript 构建，提供良好的组件类型系统

- 🆒 **改善 uni-app 开发体验** - 基于 uni-app 能力，对标 web 流行技术栈，提供近似的开发体验

- 🚦 **Router** - 基于 uni-app 路由能力，提供近似的路由体验

- 🔄 **CI/CD** - 基于小程序生态持续集成能力，提供与 web 近似的 CI/CD 体验

## 快速上手

详细说明见 [快速开始](https://my-uni.wot-ui.cn/guide/introduction)。

## uni-app x 探索入口

从 1.3.0 起提供实验性 `@wot-ui/router/x`，与默认入口共享导航核心，使用 uni-app x 路由事件同步状态。默认入口继续用于旧 uni-app。接入方式、生命周期差异和验证范围见仓库中的 [Router x 示例](https://github.com/wot-ui/my-uni/blob/main/examples/router-x/README.md)。

`@wot-ui/router/vite` 提供只读的 `viteRouterInfo()`。它读取现有的 `pages.json`，提供 `virtual:uni-pages` / `virtual:wot-pages`，并按需生成路由类型；不会扫描页面、改写 `pages.json` 或处理 `pages.config.*`。uni-app 和 uni-app x 共用同一套行为：

```ts
// vite.config.ts
import { viteRouterInfo } from '@wot-ui/router/vite'
import uni from '@dcloudio/vite-plugin-uni'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    viteRouterInfo({
      dts: 'src/typed-router.d.ts',
    }),
    uni(),
  ],
})
```

页面注册、样式和分包直接维护在 `pages.json`。需要按名称跳转时，在页面项中增加 `name`：

```json
{
  "pages": [
    { "path": "pages/home/index", "name": "home", "type": "home" }
  ]
}
```

只生成类型时可以关闭虚拟模块：

```ts
viteRouterInfo({
  dts: 'src/typed-router.d.ts',
  virtual: false,
})
```

或用 CLI 在开发或 CI 中显式生成：

```sh
npx wot-router-types --pages pages.json --dts typed-router.d.ts
```

完整迁移步骤和选项说明见 [路径与名称补全](../../docs/guide/router/typed-routes.md#vite-plugin)。

## 更新日志

详细日志见 [更新日志](./CHANGELOG.md)。

## 周边生态

| 项目 | 描述 |
| --- | --- |
| [wot-ui](https://wot-ui.cn/) | 基于 Vue3 + TypeScript 的 uni-app 组件库 |
| [wot-starter](https://starter.wot-ui.cn/) | 基于 [vitesse-uni-app](https://github.com/uni-helper/vitesse-uni-app) 的 wot-ui 快速起手项目     |
| [uni-helper](https://uni-helper.js.org/) | 旨在增强 uni-app 系列产品的开发体验的工具库 |
| [uni-ku](https://uni-ku.js.org/) | 非常酷的 uni-app 插件库 |
| [uni-echarts](https://uni-echarts.xiaohe.ink/) | 适用于 uni-app 的 Apache ECharts 组件 |

## 开源协议

本项目基于 [MIT](https://zh.wikipedia.org/wiki/MIT%E8%A8%B1%E5%8F%AF%E8%AD%89) 协议，请自由地享受和参与开源。

## 支持本项目

如果您认为 My Uni 帮助到了您的开发工作，欢迎支持本项目的研发工作。

<a href="https://wot-ui.cn/reward/reward">https://wot-ui.cn/reward/reward</a>
