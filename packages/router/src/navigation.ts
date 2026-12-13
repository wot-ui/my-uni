import type { NavType, RouteLocationRaw, RouterOptions } from './types'

export type NavigationFailureType = 'aborted' | 'cancelled' | 'duplicated' | 'notFound' | 'redirectLoop' | 'platformError'

export class NavigationFailure extends Error {
  constructor(readonly type: NavigationFailureType, message: string) {
    super(message)
    this.name = 'NavigationFailure'
  }
}

export function isNavigationFailure(error: unknown, type?: NavigationFailureType): error is NavigationFailure {
  return error instanceof NavigationFailure && (!type || error.type === type)
}

export type NavigationErrorHandler = (error: unknown, target: RouteLocationRaw) => void

export function createScheduler(
  options: RouterOptions['navigation'] = {},
  resolveKey: (target: RouteLocationRaw) => string,
  currentKey: () => string,
  execute: (target: RouteLocationRaw, type: NavType, commit: () => void) => Promise<void>,
) {
  const listeners = new Set<NavigationErrorHandler>()
  const pending = new Set<string>()
  let busy = 0
  let cancel: (() => void) | undefined
  let queue = Promise.resolve()

  function onError(handler: NavigationErrorHandler) {
    listeners.add(handler)
    return () => listeners.delete(handler)
  }

  async function run(target: RouteLocationRaw, type: NavType) {
    const policy = options.concurrency
    const key = options.preventDuplicate ? resolveKey(target) : undefined
    if (key !== undefined && (pending.has(key) || currentKey() === key))
      throw new NavigationFailure('duplicated', 'NavigationDuplicated')
    if (busy && policy === 'ignore')
      throw new NavigationFailure('cancelled', 'NavigationBusy')
    if (key !== undefined)
      pending.add(key)
    busy++
    let interrupted: NavigationFailure | undefined
    let interrupt: (() => void) | undefined
    function commit() {
      if (interrupted)
        throw interrupted
      if (cancel === interrupt)
        cancel = undefined
    }
    try {
      if (policy !== 'latest')
        return await execute(target, type, commit)
      cancel?.()
      const cancelled = new Promise<never>((_resolve, reject) => {
        interrupt = () => {
          interrupted = new NavigationFailure('cancelled', 'NavigationSuperseded')
          reject(interrupted)
        }
        cancel = interrupt
      })
      await Promise.race([cancelled, execute(target, type, commit)])
    }
    finally {
      busy--
      if (cancel === interrupt)
        cancel = undefined
      if (key !== undefined)
        pending.delete(key)
    }
  }

  function schedule(target: RouteLocationRaw, type: NavType) {
    const queued = options.concurrency === 'queue'
    const result = queued ? queue.then(() => run(target, type)) : run(target, type)
    if (queued)
      queue = result.catch(() => {})
    return result.catch((error) => {
      for (const listener of listeners) {
        try {
          listener(error, target)
        }
        catch (listenerError) {
          console.error(listenerError)
        }
      }
      throw error
    })
  }

  return { schedule, onError }
}
