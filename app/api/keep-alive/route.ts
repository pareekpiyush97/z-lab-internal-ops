import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Pinged daily by Vercel Cron so the Supabase project never auto-pauses
// (Free tier pauses after ~7 days with no activity). Runs a trivial query.
export async function GET() {
  try {
    await query('select 1');
    return NextResponse.json({ ok: true, ts: new Date().toISOString() });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
