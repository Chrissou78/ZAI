import { useEffect, useState, type CSSProperties } from 'react'
import { fetchProofBlob } from './claimsApi'
import { createJobQueue, type JobHandle } from './jobQueue'

/*
 * Proof images are decrypted by the server from IPFS, so each one is a slow,
 * multi-megabyte request. At most MAX_ACTIVE run together; the image the admin opened
 * (`priority`) jumps the queue, and thumbnails of rows that already unmounted are
 * dropped before they start. A small LRU of downloaded blobs lets the thumbnail, the
 * review dialog and the zoom share one fetch.
 */
const MAX_ACTIVE = 3
const CACHE_LIMIT = 20

const queue = createJobQueue(MAX_ACTIVE)
const cache = new Map<string, Blob>()

function remember(id: string, blob: Blob) {
  cache.delete(id)
  cache.set(id, blob)
  while (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value as string)
}

function loadBlob(id: string, priority: boolean): JobHandle<Blob> {
  const hit = cache.get(id)
  if (hit) {
    remember(id, hit) // most recently used
    return { promise: Promise.resolve(hit), release: () => {} }
  }
  const job = queue.request(
    id,
    async () => {
      const blob = await fetchProofBlob(id)
      // An error body or an empty reply is not an image.
      if (!blob || blob.size === 0 || /json|html|text/.test(blob.type)) throw new Error('not an image')
      remember(id, blob)
      return blob
    },
    priority,
  )
  return job
}

type State = { url: string } | 'loading' | 'failed'

/** The proof of one claim. Its object URL is revoked when the claim changes or the image unmounts. */
export default function ProofImage({
  claimId,
  alt,
  className,
  style,
  priority,
}: {
  claimId: string
  alt: string
  className?: string
  style?: CSSProperties
  /** The admin is looking at this one: fetch it before the queued thumbnails. */
  priority?: boolean
}) {
  const [state, setState] = useState<State>('loading')

  useEffect(() => {
    let cancelled = false
    let url = ''
    setState('loading')
    const job = loadBlob(claimId, !!priority)
    job.promise.then(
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
      job.release()
      if (url) URL.revokeObjectURL(url)
    }
  }, [claimId, priority])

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
