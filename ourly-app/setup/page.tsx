import { redirect } from 'next/navigation'
import { ready } from '@/lib/env'
export default function Setup() {
  if (ready) redirect('/')
  return <main><h1>연결 정보가 필요해요</h1><p><code>.env.example</code>을 복사해 <code>.env.local</code>을 만들고 Supabase 주소와 키를 넣은 뒤 앱을 다시 켜주세요. 순서는 README에 있어요.</p></main>
}
