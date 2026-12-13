import { isNavigationFailure } from '@wot-ui/router/x'
import { router, state } from '../router'

export async function verifyFailures() {
  await router.isReady()
  const home = '/pages/home/index'
  const events: string[] = []
  const remove = router.onError((error, target) => {
    if (isNavigationFailure(error))
      events.push(`onError:${error.type}:${target}`)
  })
  try {
    const cases = [
      ['notFound', '/pages/missing/index'],
      ['aborted', '/pages/detail/index?cancel=1'],
      ['platformError', '/pages/detail/index'],
    ] as const
    for (const [type, target] of cases) {
      const offset = events.length
      try {
        if (type === 'platformError')
          await router.pushTab(target)
        else
          await router.push(target)
      }
      catch (error) {
        if (!isNavigationFailure(error, type))
          throw error
        events.push(`catch:${error.type}:${target}`)
      }
      if (events.length !== offset + 2 || events[offset] !== `onError:${type}:${target}` || events[offset + 1] !== `catch:${type}:${target}`)
        throw new Error(`Unexpected ${type} callbacks: ${JSON.stringify(events)}`)
    }
    if (router.currentRoute.value.fullPath !== home || getCurrentPages().length !== 1 || state.counts.after !== 1)
      throw new Error(`Unexpected route after failure: ${JSON.stringify(state.trace)}`)
    state.result = 'Failures Passed'
    console.log('[router-x]', state.result, JSON.stringify(events))
  }
  finally {
    remove()
  }
}
