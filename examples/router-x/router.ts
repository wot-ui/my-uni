import { createRouter } from '@wot-ui/router/x'
import { reactive } from 'vue'

export const state = reactive({
  trace: [] as string[],
  result: '',
  error: '',
  onLoadRoute: '',
  afterSyncRoute: '',
  startupQuery: '',
  launch: '',
  counts: {
    before: 0,
    enter: 0,
    resolve: 0,
    after: 0,
  },
})
export const router = createRouter({
  routes: [
    { path: '/pages/home/index', name: 'home' },
    { path: '/pages/tab/index', name: 'tab' },
    {
      path: '/pages/detail/index',
      name: 'detail',
      beforeEnter: (to) => {
        state.counts.enter += 1
        record(`before-enter:${to.fullPath}`)
      },
    },
    { path: '/sub/target', name: 'target' },
  ],
})

;(globalThis as any).__routerXProbe = {
  actions: {} as Record<string, () => unknown>,
  get state() {
    return state
  },
  get currentRoute() {
    return router.currentRoute.value
  },
  get pages() {
    return getCurrentPages().map((page: ProbePage) => ({
      route: page.route ?? '',
      options: page.options ?? {},
      pageId: page.__wxWebviewId__ ?? null,
    }))
  },
}

let pageSequence = 0

export function nextPageId(kind: string) {
  pageSequence += 1
  return `${kind}-${pageSequence}`
}

export function record(stage: string, detail?: string) {
  const entry = `${stage}:${router.currentRoute.value.fullPath}${detail ? `:${detail}` : ''}`
  state.trace.push(entry)
  console.log('[router-x]', entry)
}

router.beforeEach(async (to) => {
  state.counts.before += 1
  record(`before:${to.fullPath}`)
  if (to.query.cancel === '1')
    return false
  if (to.query.redirect === '1')
    return { path: '/sub/target', query: { from: 'guard' } }
  if (to.query.wait === '1')
    await new Promise(resolve => setTimeout(resolve, 30))
})
router.beforeResolve((to) => {
  state.counts.resolve += 1
  record(`before-resolve:${to.fullPath}`)
})
router.afterEach(() => {
  state.counts.after += 1
  record('after')
})

export async function navigate(action: () => Promise<unknown>) {
  state.result = ''
  state.error = ''
  try {
    await action()
    state.result = 'success'
  }
  catch (error) {
    const failure = error as Error
    state.result = failure.message
    state.error = String(failure.stack ?? failure)
  }
}

interface ProbePage {
  route?: string
  options?: Record<string, unknown>
  __wxWebviewId__?: number | string
}
