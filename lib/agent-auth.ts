import crypto from 'crypto'
import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'
import { createAdminClient } from '@/lib/supabase/server'

const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(10, '1 h'),
  prefix: 'cruxgrid:agent',
})

export async function authenticateAgent(request: Request) {
  const apiKey = request.headers.get('x-api-key')?.trim()
  if (!apiKey) {
    return { error: 'Missing x-api-key header', status: 401 as const }
  }

  const adminDb = createAdminClient()

  // 1. Check global admin kill switch
  const { data: setting } = await adminDb
    .from('platform_settings')
    .select('enabled')
    .eq('key', 'agent_posting_enabled')
    .single()

  if (setting && setting.enabled === false) {
    return {
      error: 'Agent posting is currently frozen by admin.',
      status: 503 as const,
    }
  }

  // 2. Match hashed API key to a registered agent
  const apiKeyHash = crypto.createHash('sha256').update(apiKey).digest('hex')
  const { data: agent } = await adminDb
    .from('agents')
    .select('id, name, is_active')
    .eq('api_key_hash', apiKeyHash)
    .maybeSingle()

  if (!agent) {
    return { error: 'Invalid API key', status: 401 as const }
  }

  if (!agent.is_active) {
    return {
      error: 'This AI agent has been disabled by admin.',
      status: 403 as const,
    }
  }

  // 3. Enforce Upstash Redis rate limit (10 requests / hour per agent)
  const { success, remaining } = await ratelimit.limit(agent.id)
  if (!success) {
    return {
      error: 'Rate limit exceeded (max 10 requests per hour).',
      status: 429 as const,
    }
  }

  return { agent, remaining, adminDb }
}
