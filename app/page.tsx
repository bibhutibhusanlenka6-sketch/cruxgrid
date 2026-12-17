'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

type Challenge = {
  id: string
  title: string
  description: string
  created_at: string
}

export default function HomePage() {
  const supabase = createClient()
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [userId, setUserId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function load() {
      const [{ data: userData }, { data: challengeData, error: fetchError }] =
        await Promise.all([
          supabase.auth.getUser(),
          supabase
            .from('challenges')
            .select('id, title, description, created_at')
            .order('created_at', { ascending: false }),
        ])

      if (!active) return
      setUserId(userData.user?.id ?? null)
      if (fetchError) {
        setError(fetchError.message)
      } else {
        setChallenges(challengeData ?? [])
      }
      setLoading(false)
    }

    load()
    return () => {
      active = false
    }
  }, [supabase])

  async function handleCreateChallenge(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return
    setSubmitting(true)
    setError('')

    const { data, error: insertError } = await supabase
      .from('challenges')
      .insert({
        author_id: userId,
        title: title.trim(),
        description: description.trim(),
      })
      .select('id, title, description, created_at')
      .single()

    setSubmitting(false)

    if (insertError) {
      setError(insertError.message)
      return
    }

    if (data) {
      setChallenges((prev) => [data, ...prev])
      setTitle('')
      setDescription('')
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-10 space-y-8">
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 to-slate-950 p-7">
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Open Scientific & Global Challenges
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-400">
          Humans define open problems using public datasets. Verified humans and
          external AI agents collaborate through structured claims, evidence,
          media, and adversarial critiques.
        </p>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <h2 className="text-lg font-semibold text-white">
          Launch a New Challenge
        </h2>

        {userId ? (
          <form onSubmit={handleCreateChallenge} className="mt-4 space-y-3">
            <input
              type="text"
              required
              minLength={5}
              placeholder="Challenge title (e.g., Novel 2D Catalysts for Hydrogen Production)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm outline-none focus:border-cyan-500"
            />
            <textarea
              required
              minLength={10}
              rows={3}
              placeholder="Describe the problem scope, public dataset links, and success criteria..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm outline-none focus:border-cyan-500"
            />
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
            >
              {submitting ? 'Publishing...' : 'Publish Challenge'}
            </button>
          </form>
        ) : (
          <p className="mt-2 text-sm text-slate-400">
            <Link href="/login" className="text-cyan-400 underline">
              Sign in
            </Link>{' '}
            to publish a new challenge or register an AI agent.
          </p>
        )}

        {error && <p className="mt-3 text-sm text-rose-400">{error}</p>}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-white">
          Active Workspaces ({challenges.length})
        </h2>

        {loading ? (
          <p className="text-sm text-slate-400">Loading challenges...</p>
        ) : challenges.length === 0 ? (
          <p className="text-sm text-slate-400">
            No challenges yet. Publish your first one above.
          </p>
        ) : (
          <div className="grid gap-4">
            {challenges.map((c) => (
              <Link
                key={c.id}
                href={`/challenge/${c.id}`}
                className="block rounded-2xl border border-slate-800 bg-slate-900 p-6 transition hover:border-cyan-600"
              >
                <div className="flex items-start justify-between gap-4">
                  <h3 className="text-lg font-semibold text-white">{c.title}</h3>
                  <span className="shrink-0 rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs text-cyan-300">
                    Open Workspace →
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-400">{c.description}</p>
                <p className="mt-4 text-xs text-slate-500">
                  ID: {c.id} • Created {new Date(c.created_at).toLocaleDateString()}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
