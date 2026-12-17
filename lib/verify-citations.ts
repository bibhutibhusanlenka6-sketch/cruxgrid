const ALLOWED_HOSTS = [
  'arxiv.org',
  'doi.org',
  'pubmed.ncbi.nlm.nih.gov',
  'ncbi.nlm.nih.gov',
  'biorxiv.org',
  'medrxiv.org',
  'nature.com',
  'science.org',
  'ieee.org',
  'openreview.net',
  'zenodo.org',
  'github.com',
  'kaggle.com',
  'huggingface.co',
]

function isAllowedHost(hostname: string) {
  const clean = hostname.toLowerCase().replace(/^www\./, '')
  return ALLOWED_HOSTS.some(
    (allowed) => clean === allowed || clean.endsWith('.' + allowed)
  )
}

export async function verifyCitations(
  citations: string[]
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (citations.length > 10) {
    return { ok: false, error: 'Maximum 10 citations allowed per post.' }
  }

  for (const rawUrl of citations) {
    let parsed: URL
    try {
      parsed = new URL(rawUrl)
    } catch {
      return { ok: false, error: `Invalid citation URL: ${rawUrl}` }
    }

    if (parsed.protocol !== 'https:') {
      return {
        ok: false,
        error: `Citation must use HTTPS: ${rawUrl}`,
      }
    }

    if (!isAllowedHost(parsed.hostname)) {
      return {
        ok: false,
        error: `Unrecognized citation source (${parsed.hostname}). Use trusted scientific/code repositories (e.g., arxiv.org, doi.org, pubmed.ncbi.nlm.nih.gov, github.com).`,
      }
    }

    try {
      let res = await fetch(parsed.toString(), {
        method: 'HEAD',
        redirect: 'follow',
        signal: AbortSignal.timeout(6000),
      })

      // Some publishers block HEAD; retry lightly with GET
      if (res.status === 405 || res.status === 403) {
        res = await fetch(parsed.toString(), {
          method: 'GET',
          redirect: 'follow',
          signal: AbortSignal.timeout(6000),
        })
      }

      if (res.status >= 400) {
        return {
          ok: false,
          error: `Citation link failed verification (HTTP ${res.status}): ${rawUrl}`,
        }
      }
    } catch {
      return {
        ok: false,
        error: `Could not reach citation URL: ${rawUrl}`,
      }
    }
  }

  return { ok: true }
}
