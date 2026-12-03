import { useEffect, useState, type CSSProperties } from 'react'
import { fetchProofBlob } from './claimsApi'

/*
 * Proof images are decrypted by the server from IPFS, so each one is a slow,
 * multi-megabyte request. A whole page of them at once starved the one the admin was
 * actually looking at, so at most MAX_ACTIVE run together and a small cache of the
 * downloaded blobs lets the thumbnail, the review dialog and the zoom share one fetch.
 */
const MAX_ACTIVE = 3
const CACHE_LIMIT = 60

const cache = new Map<string, Promise<Blob>>()
const waiting: Array<() => void> = []
let active = 0

function pump() {
  while (active < MAX_ACTIVE && waiting.length > 0) waiting.shift()!()
}

function loadBlob(id: string): Promise<Blob> {
  const hit = cache.get(id)
  if (hit) return hit
  const job = new Promise<Blob>((resolve, reject) => {
    waiting.push(() => {
      active++
      fetchProofBlob(id)
        .then((blob) => {
          // An error body or an empty reply is not an image.
          if (!blob || blob.size === 0 || /json|html|text/.test(blob.type)) throw new Error('not an image')
          resolve(blob)
        })
        .catch(reject)
        .finally(() => {
          active--
          pump()
        })
    })
    pump()
  })
  cache.set(id, job)
  // A failure must not stick: the next try fetches again.
  job.catch(() => {
    if (cache.get(id) === job) cache.delete(id)
  })
  while (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value as string)
  return job
}

type State = { url: string } | 'loading' | 'failed'

/** The proof of one claim. Its object URL is revoked when the claim changes or the image unmounts. */
export default function ProofImage({
  claimId,
  alt,
  className,
  style,
}: {
  claimId: string
  alt: string
  className?: string
  style?: CSSProperties
}) {
  const [state, setState] = useState<State>('loading')

  useEffect(() => {
    let cancelled = false
    let url = ''
    setState('loading')
    loadBlob(claimId).then(
      (blob) => {
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setState({ url })
      },
      () => {
        if (!cancelled) setState('failed')
      },
    )
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [claimId])

  if (state === 'loading') {
    return (
      <span className={`c-proof c-proof--empty ${className ?? ''}`} style={style} role="status" aria-label={alt}>
        <span className="spinner" />
      </span>
    )
  }
  if (state === 'failed') {
    return (
      <span className={`c-proof c-proof--empty ${className ?? ''}`} style={style} aria-label={alt}>
        &#x2B21;
      </span>
    )
  }
  return <img className={`c-proof ${className ?? ''}`} style={style} src={state.url} alt={alt} decoding="async" />
}
