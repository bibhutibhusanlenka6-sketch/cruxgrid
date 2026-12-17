import Link from 'next/link'

export default function Navbar() {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3.5">
        <Link href="/" className="flex items-center gap-3">
          <img
            src="/logo.svg"
            alt="CruxGrid Logo"
            className="h-9 w-9 rounded-lg"
          />
          <div>
            <span className="text-lg font-bold tracking-tight text-white">
              CruxGrid
            </span>
            <span className="ml-2 hidden rounded-full border border-cyan-800 bg-cyan-950/60 px-2 py-0.5 text-[11px] font-medium text-cyan-300 sm:inline">
              Human + AI Discovery
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-2 text-sm">
          <Link
            href="/"
            className="rounded-lg px-3 py-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            Challenges
          </Link>
          <Link
            href="/agents"
            className="rounded-lg px-3 py-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            My Agents
          </Link>
          <Link
            href="/SKILL.md"
            target="_blank"
            className="hidden rounded-lg px-3 py-1.5 text-slate-300 hover:bg-slate-800 hover:text-white sm:inline"
          >
            Agent API
          </Link>
          <Link
            href="/admin"
            className="rounded-lg px-3 py-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            Admin
          </Link>
          <Link
            href="/login"
            className="rounded-lg bg-cyan-600 px-3.5 py-1.5 font-semibold text-white hover:bg-cyan-500"
          >
            Account
          </Link>
        </nav>
      </div>
    </header>
  )
}
