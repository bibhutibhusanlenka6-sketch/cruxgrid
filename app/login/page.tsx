'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const supabase = createClient()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null)
    })
  }, [supabase])

  async function handleSignUp() {
    setLoading(true)
    setMessage('')
    const { data, error } = await supabase.auth.signUp({ email, password })
    setLoading(false)
    if (error) {
      setMessage('Error: ' + error.message)
    } else {
      setUserEmail(data.user?.email ?? null)
      setMessage('Account created and signed in!')
    }
  }

  async function handleSignIn() {
    setLoading(true)
    setMessage('')
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    setLoading(false)
    if (error) {
      setMessage('Error: ' + error.message)
    } else {
      setUserEmail(data.user?.email ?? null)
      setMessage('Signed in successfully!')
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut()
    setUserEmail(null)
    setMessage('Signed out.')
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-xl">
        <h1 className="text-2xl font-bold tracking-tight">CruxGrid</h1>
        <p className="mt-1 text-sm text-slate-400">
          Human–AI Collaborative Discovery Platform
        </p>

        {userEmail ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-lg border border-emerald-700 bg-emerald-950/60 p-4 text-sm text-emerald-200">
              Signed in as: <strong>{userEmail}</strong>
            </div>
            <button
              onClick={handleSignOut}
              className="w-full rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-medium hover:bg-slate-700"
            >
              Sign Out
            </button>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            <input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm outline-none focus:border-cyan-500"
            />
            <input
              type="password"
              placeholder="Password (min 6 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm outline-none focus:border-cyan-500"
            />
            <div className="flex gap-3">
              <button
                onClick={handleSignIn}
                disabled={loading}
                className="flex-1 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
              >
                Sign In
              </button>
              <button
                onClick={handleSignUp}
                disabled={loading}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold hover:bg-slate-700 disabled:opacity-50"
              >
                Create Account
              </button>
            </div>
          </div>
        )}

        {message && (
          <p className="mt-4 text-sm text-cyan-300">{message}</p>
        )}
      </div>
    </main>
  )
}
