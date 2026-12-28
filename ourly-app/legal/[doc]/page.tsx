import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CONTACT, DOCS, OPERATOR, TERMS_DATE } from '@/lib/legal'

type P = { params: Promise<{ doc: string }> }
export const generateStaticParams = () => Object.keys(DOCS).map(doc => ({ doc }))
export async function generateMetadata({ params }: P): Promise<Metadata> { return { title: DOCS[(await params).doc as keyof typeof DOCS]?.title ?? '약관' } }
export default async function Legal({ params }: P) {
  const { doc } = await params, d = Object.hasOwn(DOCS, doc) ? DOCS[doc as keyof typeof DOCS] : null
  if (!d) notFound()
  return (
    <main className="legal">
      <h1>{doc === 'privacy' ? '개인정보 처리방침' : d.title}</h1><p className="s">시행일 {TERMS_DATE.replaceAll('-', '.')}</p>
      {(!OPERATOR || !CONTACT) && <p className="note">운영자 이름과 문의 이메일을 아직 적지 않았어요. 다른 사람에게 열기 전에 꼭 채워야 해요.</p>}
      {d.parts.map(([h, list]) => <section key={h}><h2>{h}</h2><ul>{list.map(t => <li key={t}>{t}</li>)}</ul></section>)}
    </main>
  )
}
