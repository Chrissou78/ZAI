import { api } from '../../lib/api'

/* What GET /store/admin/diagnostics returns. Names and set/missing only: the server never sends a value. */
export type VarRow = { name: string; ok: boolean; status: string; required: boolean; note?: string }
export type VarGroup = { group: string; vars: VarRow[] }

export interface StripeReport {
  configured: boolean
  reason?: string
  accountId?: string
  buyerSeesThisAccount?: boolean
  businessName?: string | null
  statementDescriptor?: string | null
  country?: string | null
  chargesEnabled?: boolean
  payoutsEnabled?: boolean
  requirements?: { disabledReason?: string | null; currentlyDue?: string[]; pastDue?: string[] }
  capabilities?: Record<string, string>
  notes?: string[]
}

export interface MailReport {
  configured: boolean
  verified: boolean
  host: string
  port: number
  platform: string
  user: string | null
  inbox: string
  from: string
  error: string | null
  hint?: string | null
}

export interface Diagnostics {
  env: {
    platform: string
    node: string
    nodeEnv: string | null
    summary: { total: number; set: number; missingRequired: number; empty: number }
    groups: VarGroup[]
  }
  mail: MailReport
  stripe?: StripeReport
}

export interface MintAttempt {
  id: string
  source: string
  product_name: string | null
  rwa_id: string | null
  http_status: number | null
  ok: boolean
  error_detail: string | null
  created_at: string
}

export interface ReconcileResult {
  id: string
  action: string
  detail?: string
}

export const MINTS_LIMIT = 20

export async function fetchDiagnostics(): Promise<Diagnostics> {
  const res = await api.get('/store/admin/diagnostics')
  if (!res.data?.success || !res.data.data) throw new Error('diagnostics failed')
  return res.data.data as Diagnostics
}

export async function fetchRecentMints(): Promise<MintAttempt[]> {
  const res = await api.get('/products/mint-debug/recent', { params: { limit: MINTS_LIMIT } })
  const list = res.data?.data
  return Array.isArray(list) ? (list as MintAttempt[]) : []
}

export async function reconcileMinting(): Promise<ReconcileResult[]> {
  const res = await api.post('/products/claim-requests/reconcile-minting')
  const list = res.data?.results
  return Array.isArray(list) ? (list as ReconcileResult[]) : []
}