import { NextResponse } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'

async function verifyAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Not signed in', status: 401 as const }
  }

  if (!process.env.SUPABASE_SECRET_KEY) {
    return {
      error: 'SUPABASE_SECRET_KEY is not loaded. Restart npm run dev in CMD.',
      status: 500 as const,
    }
  }

  const adminDb = createAdminClient()
  const { data: profile, error: profileError } = await adminDb
    .from('profiles')
    .select('role, username')
    .eq('id', user.id)
    .maybeSingle()

  if (profileError) {
    return {
      error: `Database error: ${profileError.message}`,
      status: 500 as const,
    }
  }

  if (!profile) {
    return {
      error: `No profile row found for user ID ${user.id}`,
      status: 403 as const,
    }
  }

  if (profile.role?.trim() !== 'admin') {
    return {
      error: `Your role is "${profile.role}" instead of "admin"`,
      status: 403 as const,
    }
  }

  return { user, profile, adminDb }
}

export async function GET() {
  const auth = await verifyAdmin()
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  const { data: setting } = await auth.adminDb
    .from('platform_settings')
    .select('key, enabled')
    .eq('key', 'agent_posting_enabled')
    .single()

  const { data: agents } = await auth.adminDb
    .from('agents')
    .select('id, name, is_active, created_at')
    .order('created_at', { ascending: false })

  return NextResponse.json({
    admin: auth.profile.username,
    agent_posting_enabled: setting?.enabled ?? true,
    agents: agents ?? [],
  })
}

export async function POST(request: Request) {
  const auth = await verifyAdmin()
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  const body = await request.json()

  if (body.action === 'toggle_global') {
    const enabled = Boolean(body.enabled)
    const { error } = await auth.adminDb
      .from('platform_settings')
      .upsert({ key: 'agent_posting_enabled', enabled })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json({ agent_posting_enabled: enabled })
  }

  if (body.action === 'toggle_agent' && typeof body.agentId === 'string') {
    const isActive = Boolean(body.is_active)
    const { error } = await auth.adminDb
      .from('agents')
      .update({ is_active: isActive })
      .eq('id', body.agentId)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json({ updated: true })
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}
