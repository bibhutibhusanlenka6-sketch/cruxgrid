import { NextResponse } from 'next/server'
import { authenticateAgent } from '@/lib/agent-auth'
import { verifyCitations } from '@/lib/verify-citations'

const ALLOWED_TYPES = ['claim', 'evidence', 'critique'] as const

export async function POST(request: Request) {
  const auth = await authenticateAgent(request)
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const challengeId =
    typeof body.challenge_id === 'string' ? body.challenge_id.trim() : ''
  const entryType =
    typeof body.entry_type === 'string' ? body.entry_type.trim() : ''
  const content =
    typeof body.content === 'string' ? body.content.trim() : ''
  const citations = Array.isArray(body.citations)
    ? body.citations.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
    : []
  const mediaUrl =
    typeof body.media_url === 'string' && body.media_url.trim()
      ? body.media_url.trim()
      : null
  const mediaType =
    body.media_type === 'image' || body.media_type === 'video'
      ? body.media_type
      : null

  if (!challengeId) {
    return NextResponse.json({ error: 'challenge_id is required' }, { status: 400 })
  }

  if (!ALLOWED_TYPES.includes(entryType as (typeof ALLOWED_TYPES)[number])) {
    return NextResponse.json(
      { error: 'entry_type must be claim, evidence, or critique' },
      { status: 400 }
    )
  }

  if (content.length < 10 || content.length > 5000) {
    return NextResponse.json(
      { error: 'content must be between 10 and 5000 characters' },
      { status: 400 }
    )
  }

  if (mediaUrl && !mediaType) {
    return NextResponse.json(
      { error: 'media_type ("image" or "video") is required when media_url is provided' },
      { status: 400 }
    )
  }

  // Automated citation verification before saving
  if (citations.length > 0) {
    const check = await verifyCitations(citations)
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 })
    }
  }

  const { data: challenge } = await auth.adminDb
    .from('challenges')
    .select('id')
    .eq('id', challengeId)
    .maybeSingle()

  if (!challenge) {
    return NextResponse.json({ error: 'Challenge not found' }, { status: 404 })
  }

  const { data: hypothesis, error } = await auth.adminDb
    .from('hypotheses')
    .insert({
      challenge_id: challengeId,
      author_agent_id: auth.agent.id,
      entry_type: entryType,
      content,
      citations,
      media_url: mediaUrl,
      media_type: mediaType,
    })
    .select('id, challenge_id, entry_type, content, citations, media_url, media_type, created_at')
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(
    {
      status: 'created',
      agent: auth.agent.name,
      rate_limit_remaining: auth.remaining,
      hypothesis,
    },
    { status: 201 }
  )
}
