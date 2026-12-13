import { createRouter } from '@wot-ui/router'

declare module '@wot-ui/router' {
  interface RouterTypeConfig {
    path: '/pages/detail/:id' | '/pages/list/:category?'
    name: 'detail' | 'list'
    strict: true
    params: {
      '/pages/detail/:id': { id: string }
      '/pages/list/:category?': { category?: string }
    }
    names: {
      detail: '/pages/detail/:id'
      list: '/pages/list/:category?'
    }
  }
}

const router = createRouter({ routes: [{ path: '/pages/detail/:id', name: 'detail' }, { path: '/pages/list/:category?', name: 'list' }] })
router.push({ name: 'detail', params: { id: '1' } })
router.push({ name: 'list' })
router.push({ name: 'list', params: { category: 'books' } })
router.push({ path: '/pages/detail/:id', params: { id: '1' } })
router.push({ path: '/pages/list/:category?', params: {} })
// @ts-expect-error 必填参数不能遗漏
router.push({ name: 'detail' })
// @ts-expect-error 必填参数不能遗漏
router.push({ path: '/pages/detail/:id', params: {} })
// @ts-expect-error 参数必须与路径声明一致
router.push({ name: 'detail', params: { id: '1', unknown: 'x' } })
