/** 로그인 뒤에 돌아갈 주소. 우리 앱 안의 경로만 허용한다. */
export function safeNext(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || /[\\\u0000-\u001f]/.test(value)) return '/'
  try {
    const u = new URL(value, 'http://ourly.invalid')
    return u.origin === 'http://ourly.invalid' && !u.pathname.startsWith('//') ? u.pathname + u.search : '/'
  } catch { return '/' }
}
