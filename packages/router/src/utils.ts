import type { LocationQuery } from './types'

/**
 * 解析 URL 参数
 * @param path 完整路径
 * @returns 参数对象
 */
export function getUrlParams(path: string, repeat = false): LocationQuery {
  const index = path.indexOf('?')
  if (index === -1)
    return {}

  const queryStr = path.slice(index + 1)
  const params: LocationQuery = Object.create(null)

  for (const pair of queryStr.split('&')) {
    const separator = pair.indexOf('=')
    const key = separator < 0 ? pair : pair.slice(0, separator)
    const value = separator < 0 ? '' : pair.slice(separator + 1)
    if (key) {
      let name = key
      let decoded = value
      try {
        name = decodeURIComponent(key)
        decoded = decodeURIComponent(value)
      }
      catch (error) {
        console.error(error)
        name = key
      }
      const previous = params[name]
      if (repeat && previous !== undefined)
        params[name] = Array.isArray(previous) ? [...previous, decoded] : [previous, decoded]
      else
        params[name] = decoded
    }
  }
  return { ...params }
}

/**
 * 序列化参数并拼接到 URL
 * @param path 基础路径
 * @param query 参数对象
 * @returns 完整路径
 */
export function stringifyQuery(path: string, query: Record<string, any>, repeat = false): string {
  if (!query || Object.keys(query).length === 0)
    return path

  const queryStr = Object.keys(query)
    .filter(key => query[key] !== undefined && query[key] !== null)
    .flatMap((key) => {
      const val = query[key]
      const values = repeat && Array.isArray(val) ? val : [val]
      return values.filter(item => item != null).map(item => `${encodeURIComponent(key)}=${encodeURIComponent(String(item))}`)
    })
    .join('&')

  if (!queryStr)
    return path

  const separator = path.includes('?') ? '&' : '?'
  return `${path}${separator}${queryStr}`
}

/**
 * 规范化 URL (去除多余的 /)
 */
export function normalizeUrl(url: string): string {
  // 简单处理，uni-app 路径通常是相对的或绝对的 /pages/...
  return url.replace(/\/{2,}/g, '/')
}

/**
 * 判断对象是否为空
 */
export function isEmptyObject(obj: unknown): boolean {
  return !obj || Object.keys(obj as object).length === 0
}
