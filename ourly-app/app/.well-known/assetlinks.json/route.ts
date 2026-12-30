import { NextResponse } from 'next/server'
import { ANDROID_ID, ANDROID_KEYS } from '@/lib/android'

export const dynamic = 'force-static'
export const GET = () => NextResponse.json(ANDROID_KEYS.length ? [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: ANDROID_ID, sha256_cert_fingerprints: ANDROID_KEYS } }] : [])
