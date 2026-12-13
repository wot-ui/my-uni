# 入门

## 编程式导航

想在输入 `path`、`name` 时看到可选值，可以先按[路径与名称补全](./typed-routes.md)配置类型声明。下方的导航调用方式不变。

> 1.x 默认用 `name` 配合 `params`、`path` 配合 `query`。重复键取最后一个值，数组编码为逗号分隔的字符串。源码版显式开启 [`urlMode: 'structured'`](./migration-2.0.md) 后可保留重复键、合并命名查询和携带片段。

### 基础用法

```vue
<script setup lang="ts">
import { useRouter } from '@wot-ui/router'

// 使用hooks（推荐）
const router = useRouter()

// 字符串路径
router.push('/user')

// 带有路径的对象
router.push({ path: '/user' })

// 命名的路由，并加上参数，让路由建立 url
router.push({ name: 'user', params: { username: 'eduardo' } })

// 带查询参数，结果是 /user?username=eduardo
router.push({ path: '/user', query: { username: 'eduardo' } })

// 指定跳转类型（覆盖默认的 push）
router.push({ path: '/user', navType: 'replace' })

// 带动画配置
router.push({ path: '/user', animationType: 'slide-in-right', animationDuration: 300 })

// 需先开启 urlMode: 'structured'
router.push({ path: '/user', hash: '#section' })

</script>
```

非 App Vapor 环境也可以单独使用全局挂载方式：

```vue
<script setup lang="ts">
import { getCurrentInstance } from 'vue'

const instance = getCurrentInstance()
const router = instance?.appContext.config.globalProperties.$Router
router?.push('/user')
</script>
```

> App Vapor 不支持通过 `app.config.globalProperties.$Router` / `$Route` 访问路由；uni-app x/Vapor 页面请使用 `useRouter()` / `useRoute()`。

### RouteLocationRaw 参数说明

`RouteLocationRaw` 可以是字符串或对象，对象形式支持以下属性：

| 属性 | 类型 | 描述 |
| --- | --- | --- |
| path | `RoutePath` | 路由路径；注册类型后提供候选值，默认仍兼容普通字符串 |
| name | `RouteName` | 路由名称；注册类型后提供候选值，默认仍兼容普通字符串 |
| params | `RouteParams` | 路由参数（与 name 搭配使用） |
| query | `LocationQuery` | 查询参数（与 path 搭配使用） |
| hash | `string` | 结构化模式写入 URL，页面滚动由业务处理 |
| replace | `boolean` | `push` 时是否改用 replace 方式跳转；显式 `navType` 或其他导航方法优先 |
| navType | `NavType` | 跳转类型：`'push'` \| `'replace'` \| `'replaceAll'` \| `'pushTab'` \| `'back'` |
| animationType | `AnimationOpenType` / `AnimationBackType` | 普通跳转使用显示动画，`navType: 'back'` 时使用关闭动画；仅 App 支持窗口动画 |
| animationDuration | `number` | 窗口动画持续时间，单位为 ms |
| delta | `number` | `navType: 'back'` 时返回的页面数 |

### 动画类型迁移

`AnimationOpenType` 使用显示动画：`slide-in-right`、`slide-in-left`、`slide-in-top`、`slide-in-bottom`、`fade-in`、`zoom-out`、`zoom-fade-out`、`pop-in`、`none`、`auto`。`pages.json` 的窗口配置也使用这些值。

`router.back()` 和 `navType: 'back'` 使用 `AnimationBackType`：`slide-out-right`、`slide-out-left`、`slide-out-top`、`slide-out-bottom`、`fade-out`、`zoom-in`、`zoom-fade-in`、`pop-out`、`none`、`auto`。动画名称对应关系见 [uni-app 窗口动画](https://uniapp.dcloud.net.cn/api/router.html#animation)。

此前使用关闭动画作为打开动画的代码需要更换为对应的显示动画；返回操作的动画值保持不变。`AnimationType` 继续作为 `AnimationOpenType` 的兼容别名，旧版打开动画调用无需修改，但已不推荐用于新代码；返回动画请使用 `AnimationBackType`。以普通 `string` 标注的变量仍需按方向收窄。

```ts
router.push({ path: '/user', animationType: 'slide-in-right' })
router.back({ animationType: 'slide-out-right' })
router.push({ path: '/user', navType: 'back', animationType: 'slide-out-right' })
```

可复用的导航配置使用 `RouteNavigationOptions`，展开到导航参数中时会保留动画方向。显示动画配置可以省略 `navType`，关闭动画配置必须带上 `navType: 'back'`：

```ts
import type { RouteNavigationOptions } from '@wot-ui/router'

const opening: RouteNavigationOptions = { animationType: 'pop-in', animationDuration: 300 }
const closing: RouteNavigationOptions = { navType: 'back', animationType: 'pop-out', delta: 1 }
router.push({ path: '/user', ...opening })
router.push({ path: '/user', ...closing })
```

`RouteBackLocation` 不再继承 `RouteLocationBase`。`RouteNavigationOptions` 和 `RouteLocationObject` 改为按 `navType` 区分动画类型的联合类型；需要扩展它们时，使用交叉类型（如 `RouteLocationObject & { custom: string }`），不再使用 `interface extends`。

### RouteRecordRaw 路由配置说明

路由表中的每个路由配置支持以下属性：

| 属性 | 类型 | 描述 |
| --- | --- | --- |
| path | `string` | 路由路径 |
| name | `string` | 路由名称（用于命名路由跳转） |
| meta | `RouteMeta` | 路由元信息（可存储任意自定义数据） |
| aliasPath | `string` | 路由别名路径（兼容旧版） |
| beforeEnter | `NavigationGuard \| NavigationGuard[]` | 仅进入该路由时执行的路由级守卫 |

```ts
// 示例：在 pages.json 中配置路由
{
  "path": "pages/user/User",
  "name": "user",
  "meta": {
    "title": "用户中心",
    "requiresAuth": true
  }
}

// 使用 meta 信息
router.beforeEach((to, from, next) => {
  if (to.meta.requiresAuth && !isAuthenticated()) {
    next({ name: 'login' })
  } else {
    next()
  }
})
```

在user.vue接收传入的对象参数
```ts
<script setup lang="ts">
onLoad((option) => {
  if (option && option.username) {
    const username = option.username
  }
})
</script>
```
### 传递对象参数
url有长度限制，太长的字符串会传递失败，可改用[窗体通信](https://uniapp.dcloud.net.cn/tutorial/page.html#%E9%A1%B5%E9%9D%A2%E9%80%9A%E8%AE%AF)、[全局变量](https://ask.dcloud.net.cn/article/35021)。
```ts
<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from '@wot-ui/router'
import { getCurrentInstance } from 'vue'

let router = useRouter()

const user = {
  name:'小星星',
  label:"小熊熊"
}

// 命名的路由，传递对象参数
router.push({ name: 'user', params: { user: JSON.stringify(user) } })

// path+query，传递对象参数
router.push({ path: '/user', query: { user: JSON.stringify(user) } })

</script>
```
在user.vue接收传入的对象参数
```ts
<script setup lang="ts">
onLoad((option) => {
  if (option && option.user) {
    const user = JSON.parse(decodeURIComponent(option.user))
  }
})

// 返回
function back() {
  router.back()
}
</script>
```


## 导航守卫

`@wot-ui/router`支持全局 `beforeEach`、`beforeResolve`、`afterEach` 和路由级 `beforeEnter`，主要用来通过跳转或取消的方式守卫导航。执行顺序与 Vue Router 的全局守卫顺序一致：`beforeEach` → `beforeEnter` → `beforeResolve` → 导航 → `afterEach`。

#### 全局前置守卫 beforeEach
你可以使用 `router.beforeEach` 注册一个全局前置守卫：

```ts
const router = createRouter({ ... })

router.beforeEach((to, from, next) => {
  // next入参 false 以取消导航
  next(false)
})
```

##### `beforeEach`守卫方法接收三个参数：
- `to`: 即将要进入的目标
- `from`: 当前导航正要离开的路由
- `next`: 用于resolve `beforeEach`钩子，需要确保 `next` 在导航守卫中都被严格调用一次

**next 参数说明：**

| 调用方式 | 描述 |
| --- | --- |
| `next()` | 执行默认路由跳转逻辑 |
| `next(false)` | 终止跳转逻辑，取消导航 |
| `next({ path: '/' })` | 重定向到不同的页面 |
| `next({ path: '/', navType: 'replaceAll' })` | 改变当前跳转类型并跳转到不同的页面 |

**导航守卫支持多种返回方式：**

```ts
// 方式1：使用 next 回调
router.beforeEach((to, from, next) => {
  if (to.meta.requiresAuth) {
    next({ name: 'login' })
  } else {
    next()
  }
})

// 方式2：返回 Promise
router.beforeEach(async (to, from, next) => {
  const isAuthenticated = await checkAuth()
  if (!isAuthenticated) {
    next(false)
  } else {
    next()
  }
})

// 方式3：同步返回值
router.beforeEach((to, from) => {
  if (to.meta.requiresAuth && !isAuthenticated()) {
    return { name: 'login' }
  }
  return true
})
```

**beforeEach 返回值：**
注册守卫后会返回一个函数，调用该函数可以移除对应的守卫：

```ts
const removeGuard = router.beforeEach((to, from, next) => {
  console.log('导航守卫')
  next()
})

// 移除守卫
removeGuard()
```

### 路由级 beforeEnter

`beforeEnter` 只在进入对应路由记录时执行，适合放置单个页面的访问校验。同一记录只更新 `query`、`params` 或在原路径与别名之间切换时，不会重复执行；需要检查这些变化时使用 `beforeEach` 或 `beforeResolve`。路由表中可以直接传函数或函数数组：

```ts
const router = createRouter({
  routes: [
    { path: '/pages/home', name: 'home' },
    {
      path: '/pages/detail',
      name: 'detail',
      beforeEnter: (to, from, next) => {
        if (to.query.preview === '1') {
          next(false)
          return
        }
        next()
      },
    },
  ],
})
```

### 全局解析前守卫 beforeResolve

`beforeResolve` 在全局 `beforeEach` 和路由级 `beforeEnter` 之后执行，适合需要等待异步数据或权限结果、但仍希望取消导航的场景：

```ts
const removeResolveGuard = router.beforeResolve(async (to) => {
  if (to.meta.requiresAuth && !(await checkAuth())) {
    return { name: 'login' }
  }
})
```

`beforeResolve` 同样支持返回值、Promise、`next` 和移除函数。

在 uni-app x 的 H5 目标中，`/x` 会自动把上述守卫桥接到内部 vue-router，因此直接 `uni.navigateTo`、tabBar 切换和浏览器后退也会经过异步守卫。通过 `router.push`、`replace`、`replaceAll` 或 `pushTab` 发起的导航会记录业务 query，用于还原 uni H5 内部再次编码的参数；后续离开或 History 返回时，守卫和 `afterEach` 仍可读取这些业务值，并保留字面量百分号序列。直接 `uni` 调用等没有该记录的导航保留原生 query，不做推测性解码。

非 H5 目标中的 `router.push`、`replace`、`replaceAll` 和 `pushTab` 执行完整前置队列，但 `navType: 'back'` 除外。`router.back()` 与 `navType: 'back'` 都直接执行原生返回，不执行前置守卫；直接 uni 调用、navigator、原生 tabBar 和系统返回也只做事后状态同步。

### 全局后置钩子 afterEach
你也可以注册全局后置钩子，然而和守卫不同的是，这些钩子不会接受 next 函数也不会改变导航本身

```ts
const router = createRouter({ ... })

router.afterEach((to, from) => {
  console.log(to)
  console.log(from)
})
```

它对于分析、更改页面标题、声明页面等辅助功能以及许多其他事情都很有用。

**afterEach 返回值：**
注册后置钩子后会返回一个函数，调用该函数可以移除对应的钩子：

```ts
const removeHook = router.afterEach((to, from) => {
  console.log('页面切换完成')
})

// 移除钩子
removeHook()
```

**注意：**
- 后置钩子不接收 `next` 函数
- 后置钩子无法改变导航本身
- 原生跳转（如 `uni.navigateTo`）也会触发后置钩子
- `onShow` 生命周期会更新路由信息并触发后置钩子
