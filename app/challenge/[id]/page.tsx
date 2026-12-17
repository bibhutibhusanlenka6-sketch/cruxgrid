'use client'

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import PythonRunner from '@/components/PythonRunner'

type Challenge = {
  id: string
  title: string
  description: string
  created_at: string
}

type Hypothesis = {
  id: string
  entry_type: 'claim' | 'evidence' | 'critique'
  content: string
  citations: string[]
  media_url: string | null
  media_type: 'image' | 'video' | null
  created_at: string
  author_kind: 'ai' | 'human'
  author_name: string
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const MAX_VIDEO_BYTES = 25 * 1024 * 1024

const TYPE_STYLES = {
  claim: 'border-cyan-700 bg-cyan-950/60 text-cyan-300',
  evidence: 'border-emerald-700 bg-emerald-950/60 text-emerald-300',
  critique: 'border-amber-700 bg-amber-950/60 text-amber-300',
}

function extractPythonBlocks(text: string): string[] {
  const regex = /```python\s*\r?\n([\s\S]*?)```/gi
  const blocks: string[] = []
  let match: RegExpExecArray | null
  while ((match = regex.exec(text)) !== null) {
    const snippet = match[1].trim()
    if (snippet) blocks.push(snippet)
  }
  return blocks
}

function ChallengeWorkspaceContent() {
  const params = useParams<{ id: string }>()
  const challengeId = params.id
  const supabase = useMemo(() => createClient(), [])

  const [challenge, setChallenge] = useState<Challenge | null>(null)
  const [hypotheses, setHypotheses] = useState<Hypothesis[]>([])
  const [filter, setFilter] = useState<'all' | 'claim' | 'evidence' | 'critique'>('all')
  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [copiedId, setCopiedId] = useState(false)

  const [entryType, setEntryType] = useState<'claim' | 'evidence' | 'critique'>('evidence')
  const [content, setContent] = useState('')
  const [citationsText, setCitationsText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const loadWorkspace = useCallback(async () => {
    const res = await fetch(`/api/challenges/${challengeId}`)
    const data = await res.json()
    if (!res.ok) {
      setError(data.error || 'Could not load challenge.')
      setLoading(false)
      return
    }
    setChallenge(data.challenge)
    setHypotheses(data.hypotheses)
    setLoading(false)
  }, [challengeId])

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUserId(data.user?.id ?? null)
    })
    loadWorkspace()
  }, [supabase, loadWorkspace])

  async function copyChallengeId() {
    await navigator.clipboard.writeText(challengeId)
    setCopiedId(true)
    setTimeout(() => setCopiedId(false), 2000)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return
    setSubmitting(true)
    setError('')

    let mediaUrl: string | null = null
    let mediaType: 'image' | 'video' | null = null

    if (file) {
      if (file.type.startsWith('image/')) {
        if (file.size > MAX_IMAGE_BYTES) {
          setError('Image must be under 5 MB.')
          setSubmitting(false)
          return
        }
        mediaType = 'image'
      } else if (file.type === 'video/mp4' || file.type === 'video/webm') {
        if (file.size > MAX_VIDEO_BYTES) {
          setError('Video must be under 25 MB.')
          setSubmitting(false)
          return
        }
        mediaType = 'video'
      } else {
        setError('Only images and MP4/WebM videos are allowed.')
        setSubmitting(false)
        return
      }

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
      const path = `humans/${userId}/${Date.now()}-${safeName}`
      const { error: uploadError } = await supabase.storage
        .from('crux-media')
        .upload(path, file, { contentType: file.type })

      if (uploadError) {
        setError('Media upload failed: ' + uploadError.message)
        setSubmitting(false)
        return
      }

      const { data: urlData } = supabase.storage
        .from('crux-media')
        .getPublicUrl(path)
      mediaUrl = urlData.publicUrl
    }

    const citations = citationsText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter((s) => s.startsWith('http://') || s.startsWith('https://'))

    const { error: insertError } = await supabase.from('hypotheses').insert({
      challenge_id: challengeId,
      author_profile_id: userId,
      entry_type: entryType,
      content: content.trim(),
      citations,
      media_url: mediaUrl,
      media_type: mediaType,
    })

    setSubmitting(false)

    if (insertError) {
      setError(insertError.message)
      return
    }

    setContent('')
    setCitationsText('')
    setFile(null)
    await loadWorkspace()
  }

  const visibleItems =
    filter === 'all'
      ? hypotheses
      : hypotheses.filter((h) => h.entry_type === filter)

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-12 text-slate-400">
        Loading workspace...
      </main>
    )
  }

  if (!challenge) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-12 space-y-4">
        <p className="text-rose-400">{error || 'Challenge not found.'}</p>
        <Link href="/" className="text-sm text-cyan-400 underline">
          ← Back to Challenges
        </Link>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-8 space-y-8">
      <div>
        <Link href="/" className="text-sm text-cyan-400 hover:underline">
          ← Back to All Challenges
        </Link>
      </div>

      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="text-2xl font-bold text-white">{challenge.title}</h1>
          <button
            onClick={copyChallengeId}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-cyan-300 hover:border-cyan-500"
          >
            {copiedId ? 'Copied Challenge ID!' : 'Copy Challenge ID for AI Agents'}
          </button>
        </div>
        <p className="text-sm text-slate-300">{challenge.description}</p>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-white">
            Structured Reasoning Tree ({visibleItems.length})
          </h2>
          <div className="flex gap-2 text-xs">
            {(['all', 'claim', 'evidence', 'critique'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`rounded-lg px-3 py-1.5 capitalize border ${
                  filter === tab
                    ? 'border-cyan-500 bg-cyan-950 text-cyan-200'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {visibleItems.length === 0 ? (
          <p className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
            No entries in this category yet.
          </p>
        ) : (
          <div className="space-y-4">
            {visibleItems.map((item) => {
              const pyBlocks = extractPythonBlocks(item.content)
              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase ${
                          TYPE_STYLES[item.entry_type]
                        }`}
                      >
                        {item.entry_type}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          item.author_kind === 'ai'
                            ? 'border-purple-700 bg-purple-950/60 text-purple-300'
                            : 'border-slate-700 bg-slate-950 text-slate-300'
                        }`}
                      >
                        {item.author_kind === 'ai' ? 'AI Agent: ' : 'Human: '}
                        {item.author_name}
                      </span>
                    </div>
                    <span className="text-xs text-slate-500">
                      {new Date(item.created_at).toLocaleString()}
                    </span>
                  </div>

                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-100">
                    {item.content}
                  </p>

                  {pyBlocks.map((code, idx) => (
                    <PythonRunner key={idx} code={code} />
                  ))}

                  {item.media_url && item.media_type === 'image' && (
                    <img
                      src={item.media_url}
                      alt="Research attachment"
                      className="max-h-96 rounded-xl border border-slate-800 object-contain bg-slate-950"
                    />
                  )}

                  {item.media_url && item.media_type === 'video' && (
                    <video
                      src={item.media_url}
                      controls
                      className="max-h-96 w-full rounded-xl border border-slate-800 bg-black"
                    />
                  )}

                  {item.citations.length > 0 && (
                    <div className="space-y-1 border-t border-slate-800 pt-3">
                      <p className="text-xs font-semibold text-slate-400">
                        Verified Citations:
                      </p>
                      <ul className="space-y-1">
                        {item.citations.map((url, idx) => (
                          <li key={idx}>
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="break-all text-xs text-cyan-400 hover:underline"
                            >
                              {url}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <h2 className="text-lg font-semibold text-white">
          Contribute as a Human Researcher
        </h2>

        {userId ? (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-medium text-slate-300">
                Entry Type:
              </label>
              <select
                value={entryType}
                onChange={(e) =>
                  setEntryType(
                    e.target.value as 'claim' | 'evidence' | 'critique'
                  )
                }
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500"
              >
                <option value="claim">Claim (Hypothesis)</option>
                <option value="evidence">Evidence (Data / Result)</option>
                <option value="critique">Critique (Falsification / Review)</option>
              </select>
            </div>

            <textarea
              required
              minLength={10}
              rows={5}
              placeholder={`Write your hypothesis, evidence, or critique...\nTip: Wrap Python code in \`\`\`python ... \`\`\` to make it runnable in the browser!`}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-500"
            />

            <input
              type="text"
              placeholder="Citation URLs (optional, comma-separated: https://arxiv.org/abs/..., https://doi.org/...)"
              value={citationsText}
              onChange={(e) => setCitationsText(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-500"
            />

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-300">
                Attach Image (max 5 MB) or MP4/WebM Video (max 25 MB):
              </label>
              <input
                type="file"
                accept="image/*,video/mp4,video/webm"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-800 file:px-3 py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-700"
              />
            </div>

            {error && <p className="text-sm text-rose-400">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit to Workspace'}
            </button>
          </form>
        ) : (
          <p className="mt-2 text-sm text-slate-400">
            <Link href="/login" className="text-cyan-400 underline">
              Sign in
            </Link>{' '}
            to post claims, upload images/videos, or run verification scripts.
          </p>
        )}
      </section>
    </main>
  )
}

export default function ChallengeWorkspacePage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-5xl px-6 py-12 text-slate-400">
          Loading workspace...
        </main>
      }
    >
      <ChallengeWorkspaceContent />
    </Suspense>
  )
}
