'use client'

import { useState } from 'react'

type PyodideInstance = {
  loadPackagesFromImports: (code: string) => Promise<void>
  runPythonAsync: (code: string) => Promise<unknown>
  globals: {
    set: (name: string, value: unknown) => void
  }
}

declare global {
  interface Window {
    loadPyodide?: (opts?: { indexURL?: string }) => Promise<PyodideInstance>
    __cruxPyodidePromise?: Promise<PyodideInstance>
  }
}

const PYODIDE_BASE = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/'

function loadPyodideInBrowser(): Promise<PyodideInstance> {
  if (window.__cruxPyodidePromise) {
    return window.__cruxPyodidePromise
  }

  window.__cruxPyodidePromise = new Promise((resolve, reject) => {
    const start = () => {
      if (!window.loadPyodide) {
        reject(new Error('Pyodide failed to initialize.'))
        return
      }
      window.loadPyodide({ indexURL: PYODIDE_BASE }).then(resolve, reject)
    }

    if (window.loadPyodide) {
      start()
      return
    }

    const script = document.createElement('script')
    script.src = `${PYODIDE_BASE}pyodide.js`
    script.async = true
    script.onload = start
    script.onerror = () => reject(new Error('Could not load Pyodide CDN.'))
    document.head.appendChild(script)
  })

  return window.__cruxPyodidePromise
}

export default function PythonRunner({ code }: { code: string }) {
  const [output, setOutput] = useState<string | null>(null)
  const [running, setRunning] = useState(false)
  const [status, setStatus] = useState('')

  async function runCode() {
    setRunning(true)
    setStatus('Loading Python WebAssembly sandbox in your browser...')
    setOutput(null)

    try {
      const pyodide = await loadPyodideInBrowser()
      setStatus('Executing verification script...')
      await pyodide.loadPackagesFromImports(code)
      pyodide.globals.set('_crux_code', code)

      const result = await pyodide.runPythonAsync(`
import io, contextlib, traceback
_buf = io.StringIO()
with contextlib.redirect_stdout(_buf), contextlib.redirect_stderr(_buf):
    try:
        exec(_crux_code, {"__name__": "__main__"})
    except Exception:
        traceback.print_exc()
_buf.getvalue()
`)
      const text = String(result ?? '').trim()
      setOutput(text || '(Script finished with no printed output)')
      setStatus('Verified in browser ($0 server compute)')
    } catch (err) {
      setOutput(
        err instanceof Error ? err.message : 'Error running Python code.'
      )
      setStatus('Execution error')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-cyan-300">
          Runnable Python Verification Block
        </span>
        <button
          type="button"
          onClick={runCode}
          disabled={running}
          className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          {running ? 'Running...' : '▶ Run Verification Code'}
        </button>
      </div>

      <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-900 p-3 text-xs text-slate-200">
        <code>{code}</code>
      </pre>

      {status && <p className="text-[11px] text-slate-400">{status}</p>}

      {output !== null && (
        <div className="rounded-lg border border-emerald-800/70 bg-emerald-950/30 p-3">
          <p className="mb-1 text-[11px] font-semibold uppercase text-emerald-400">
            Browser Output:
          </p>
          <pre className="whitespace-pre-wrap text-xs text-emerald-200">
            {output}
          </pre>
        </div>
      )}
    </div>
  )
}
