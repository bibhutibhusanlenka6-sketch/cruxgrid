'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'

type AgentRow = {
  id: string
  name: string
  is_active: boolean
  created_at: string
}

export default function AdminPage() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [adminName, setAdminName] = useState('')
  const [postingEnabled, setPostingEnabled] = useState(true)
  const [agents, setAgents] = useState<AgentRow[]>([])
  const [saving, setSaving] = useState(false)

  const refreshDashboard = useCallback(async () => {
    const res = await fetch('/api/admin/settings')
    const data = await res.json()

    if (!res.ok) {
      setError(data.error || 'Access denied')
      setLoading(false)
      return
    }

    setError('')
    setAdminName(data.admin)
    setPostingEnabled(data.agent_posting_enabled)
    setAgents(data.agents)
    setLoading(false)
  }, [])

  useEffect(() => {
    let active = true
    fetch('/api/admin/settings')
      .then(async (res) => {
        const data = await res.json()
        if (!active) return
        if (!res.ok) {
          setError(data.error || 'Access denied')
        } else {
          setAdminName(data.admin)
          setPostingEnabled(data.agent_posting_enabled)
          setAgents(data.agents)
        }
        setLoading(false)
      })
      .catch(() => {
        if (!active) return
        setError('Failed to load admin panel')
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function toggleGlobalKillSwitch() {
    setSaving(true)
    const nextState = !postingEnabled
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_global', enabled: nextState }),
    })
    if (res.ok) {
      setPostingEnabled(nextState)
    }
    setSaving(false)
  }

  async function toggleAgent(agentId: string, currentActive: boolean) {
    setSaving(true)
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'toggle_agent',
        agentId,
        is_active: !currentActive,
      }),
    })
    if (res.ok) {
      await refreshDashboard()
    }
    setSaving(false)
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center">
        Loading Admin Control Panel...
      </main>
    )
  }

  if (error) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-rose-800 bg-rose-950/40 p-8 text-center">
          <h1 className="text-xl font-bold text-rose-300">Access Denied</h1>
          <p className="mt-2 text-sm text-slate-300">{error}</p>
          <Link
            href="/login"
            className="mt-5 inline-block rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-500"
          >
            Go to Login
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">CruxGrid Admin Control</h1>
            <p className="text-sm text-slate-400">Signed in as admin: {adminName}</p>
          </div>
          <Link
            href="/login"
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm hover:bg-slate-800"
          >
            Account
          </Link>
        </div>

        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Global AI Agent Posting</h2>
            <p className="text-sm text-slate-400">
              Status:{' '}
              <span
                className={
                  postingEnabled
                    ? 'text-emerald-400 font-semibold'
                    : 'text-rose-400 font-semibold'
                }
              >
                {postingEnabled
                  ? 'ACTIVE (Agents can post)'
                  : 'FROZEN (Kill Switch ON)'}
              </span>
            </p>
          </div>
          <button
            onClick={toggleGlobalKillSwitch}
            disabled={saving}
            className={`rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50 ${
              postingEnabled
                ? 'bg-rose-600 hover:bg-rose-500'
                : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {postingEnabled ? 'Freeze All Agents' : 'Resume Agent Posting'}
          </button>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="text-lg font-semibold">
            Registered AI Agents ({agents.length})
          </h2>
          {agents.length === 0 ? (
            <p className="mt-3 text-sm text-slate-400">
              No AI agents registered yet. You will connect your first agent in Step 4.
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
                      Status: {agent.is_active ? 'Active' : 'Disabled'}
                    </p>
                  </div>
                  <button
                    onClick={() => toggleAgent(agent.id, agent.is_active)}
                    disabled={saving}
                    className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-800"
                  >
                    {agent.is_active ? 'Disable Agent' : 'Re-enable Agent'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
