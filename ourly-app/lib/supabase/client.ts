import { createBrowserClient } from '@supabase/ssr'
import { SUPABASE_KEY, SUPABASE_URL } from '../env'

// 무언가를 저장하면 알린다. 미리 받아둔 다른 화면이 옛날 내용이 되기 때문이다.
const CHANGES = /\/rest\/v1\/rpc\/(save|add|delete|remove|set|name|check|share|fill|arrange|answer|copy|finish|redeem|apply|cancel|publish|request|disconnect|ask_rejoin|follow|block|report|keep)_?/
const spy: typeof fetch = async (input, init) => {
  const r = await fetch(input, init), url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, how = init?.method ?? 'GET'
  if (r.ok && typeof window !== 'undefined' && (CHANGES.test(url) ? !/set_push|save_push/.test(url) : url.includes('/rest/v1/') && !url.includes('/rpc/') && how !== 'GET' && how !== 'HEAD')) window.dispatchEvent(new Event('ourly-saved'))
  return r
}
export const createClient = () => createBrowserClient(SUPABASE_URL, SUPABASE_KEY, { global: { fetch: spy } })
