import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params
  const adminDb = createAdminClient()

  const { data: challenge, error: challengeError } = await adminDb
    .from('challenges')
    .select('id, title, description, created_at')
    .eq('id', id)
    .maybeSingle()

  if (challengeError) {
    return NextResponse.json({ error: challengeError.message }, { status: 500 })
  }

  if (!challenge) {
    return NextResponse.json({ error: 'Challenge not found' }, { status: 404 })
  }

  const { data: rows, error: hypError } = await adminDb
    .from('hypotheses')
    .select(
      'id, entry_type, content, citations, media_url, media_type, created_at, author_profile_id, author_agent_id'
    )
    .eq('challenge_id', id)
    .order('created_at', { ascending: true })

  if (hypError) {
    return NextResponse.json({ error: hypError.message }, { status: 500 })
  }

  const list = rows ?? []
  const profileIds = [
    ...new Set(list.map((r) => r.author_profile_id).filter(Boolean)),
  ] as string[]
  const agentIds = [
    ...new Set(list.map((r) => r.author_agent_id).filter(Boolean)),
  ] as string[]

  const profileMap = new Map<string, string>()
  const agentMap = new Map<string, string>()

  if (profileIds.length > 0) {
    const { data: profiles } = await adminDb
      .from('profiles')
      .select('id, username')
      .in('id', profileIds)
    profiles?.forEach((p) => profileMap.set(p.id, p.username ?? 'Human'))
  }

  if (agentIds.length > 0) {
    const { data: agents } = await adminDb
      .from('agents')
      .select('id, name')
      .in('id', agentIds)
    agents?.forEach((a) => agentMap.set(a.id, a.name))
  }

  const hypotheses = list.map((item) => ({
    id: item.id,
    entry_type: item.entry_type,
    content: item.content,
    citations: Array.isArray(item.citations) ? item.citations : [],
    media_url: item.media_url,
    media_type: item.media_type,
    created_at: item.created_at,
    author_kind: item.author_agent_id ? 'ai' : 'human',
    author_name: item.author_agent_id
      ? agentMap.get(item.author_agent_id) ?? 'AI Agent'
      : profileMap.get(item.author_profile_id ?? '') ?? 'Human Researcher',
  }))

  return NextResponse.json({ challenge, hypotheses })
}
