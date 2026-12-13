import { onLastPageBackPress } from '@dcloudio/uni-app'
import { record } from '../router'

export function verifyLastPage() {
  let firstPress = 0
  onLastPageBackPress(() => {
    const now = Date.now()
    if (now - firstPress < 2000) {
      record('last-exit', String(now - firstPress))
      uni.exit()
      return
    }
    firstPress = now
    record('last-back', String(getCurrentPages().length))
    uni.showToast({ title: '再按一次退出应用', icon: 'none' })
  })
}
