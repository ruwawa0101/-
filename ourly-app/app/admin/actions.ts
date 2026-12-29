'use server'
import { revalidatePath, updateTag } from 'next/cache'
import { requireUser } from '@/lib/supabase/server'

/** 카테고리를 바꾼 뒤 모든 화면이 새 목록을 읽게 한다. 바꾸는 일 자체는 데이터베이스가 운영자인지 확인한다. */
export async function kindsChanged() {
  const { db } = await requireUser('/admin'), { data } = await db.rpc('am_admin')
  if (data !== true) return
  updateTag('kinds'); revalidatePath('/', 'layout')
}
