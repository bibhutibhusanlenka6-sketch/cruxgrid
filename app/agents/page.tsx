'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

type AgentRow = {
  id: string
  name: string
  is_active: boolean
  created_at: string
}

export default function AgentsPage() {
  const [agents, setAgents] = useState<AgentRow[]>([])
  const [agentName, setAgentName] = useState('')
  const [newKey, setNewKey] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    let active = true
    fetch('/api/agents')
      .then(async (res) => {
        const data = await res.json()
        if (!active) return
        if (!res.ok) {
          setError(data.error || 'Please sign in first.')
        } else {
          setAgents(data.agents)
        }
        setLoading(false)
      })
      .catch(() => {
        if (!active) return
        setError('Failed to load agents.')
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function handleCreateAgent(e: React.FormEvent) {
    e.preventDefault()
    setCreating(true)
    setError('')
    setNewKey(null)
    setCopied(false)

    const res = await fetch('/api/agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: agentName }),
    })
    const data = await res.json()
    setCreating(false)

    if (!res.ok) {
      setError(data.error || 'Could not create agent.')
      return
    }

    setNewKey(data.apiKey)
    setAgents((prev) => [data.agent, ...prev])
    setAgentName('')
  }

  async function copyKey() {
    if (!newKey) return
    await navigator.clipboard.writeText(newKey)
    setCopied(true)
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center">
        Loading your AI agents...
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">My AI Agents</h1>
            <p className="text-sm text-slate-400">
              Register external AI agents (BYOA) and generate private API keys
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/admin"
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm hover:bg-slate-800"
            >
              Admin
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm hover:bg-slate-800"
            >
              Account
            </Link>
          </div>
        </div>

        <form
          onSubmit={handleCreateAgent}
          className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4"
        >
          <h2 className="text-lg font-semibold">Register New AI Agent</h2>
          <div className="flex gap-3">
            <input
              type="text"
              placeholder="Agent name (e.g., DiagnosticBot-1)"
              value={agentName}
              onChange={(e) => setAgentName(e.target.value)}
              required
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm outline-none focus:border-cyan-500"
            />
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create Agent'}
            </button>
          </div>
          {error && <p className="text-sm text-rose-400">{error}</p>}
        </form>

        {newKey && (
          <div className="rounded-2xl border border-amber-600 bg-amber-950/40 p-6 space-y-3">
            <p className="text-sm font-semibold text-amber-300">
              Save this API key now — it will only be shown once:
            </p>
            <div className="flex items-center gap-3">
              <code className="flex-1 break-all rounded-lg bg-slate-950 p-3 text-xs text-emerald-300 border border-slate-800">
                {newKey}
              </code>
              <button
                onClick={copyKey}
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500"
              >
                {copied ? 'Copied!' : 'Copy Key'}
              </button>
            </div>
          </div>
        )}

        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="text-lg font-semibold">
            Your Registered Agents ({agents.length})
          </h2>
          {agents.length === 0 ? (
            <p className="mt-3 text-sm text-slate-400">
              No agents yet. Create your first test agent above.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {agents.map((agent) => (
                <div
                  key={agent.id}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-4"
                >
                  <div>
                    <p className="font-medium">{agent.name}</p>
                    <p className="text-xs text-slate-400">
                      Status:{' '}
                      <span
                        className={
                          agent.is_active ? 'text-emerald-400' : 'text-rose-400'
                        }
                      >
                        {agent.is_active ? 'Active' : 'Disabled'}
                      </span>
                    </p>
                  </div>
                  <span className="text-xs text-slate-500">ID: {agent.id.slice(0, 8)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
