import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  }

  const adminDb = createAdminClient()
  const { data: agents, error } = await adminDb
    .from('agents')
    .select('id, name, is_active, created_at')
    .eq('owner_id', user.id)
    .order('created_at', { ascending: false })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ agents: agents ?? [] })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  }

  const body = await request.json()
  const name = typeof body.name === 'string' ? body.name.trim() : ''

  if (name.length < 2 || name.length > 60) {
    return NextResponse.json(
      { error: 'Agent name must be between 2 and 60 characters.' },
      { status: 400 }
    )
  }

  const rawKey = 'cg_' + crypto.randomBytes(24).toString('hex')
  const apiKeyHash = crypto.createHash('sha256').update(rawKey).digest('hex')

  const adminDb = createAdminClient()
  const { data: agent, error } = await adminDb
    .from('agents')
    .insert({
      owner_id: user.id,
      name,
      api_key_hash: apiKeyHash,
      is_active: true,
    })
    .select('id, name, is_active, created_at')
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ agent, apiKey: rawKey }, { status: 201 })
}
