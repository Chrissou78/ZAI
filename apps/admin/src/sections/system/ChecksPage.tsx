import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../../ui/Badge'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { EmptyState } from '../../ui/EmptyState'
import { LoadError } from '../../ui/LoadError'
import { PageHeader } from '../../ui/PageHeader'
import { Table } from '../../ui/Table'
import { useToast } from '../../ui/Toast'
import {
  fetchDiagnostics,
  fetchRecentMints,
  reconcileMinting,
  type Diagnostics,
  type MintAttempt,
  type ReconcileResult,
  type VarRow,
} from './checksApi'
import '../overview.css'

type Load<T> = { status: 'loading' } | { status: 'error' } | { status: 'ok'; value: T }

function useSource<T>(fetcher: () => Promise<T>) {
  const [state, setState] = useState<Load<T>>({ status: 'loading' })
  const run = useCallback(() => {
    setState({ status: 'loading' })
    fetcher().then(
      (value) => setState({ status: 'ok', value }),
      () => setState({ status: 'error' }),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(run, [run])
  return [state, run] as const
}

const ACTIONS = ['finalized', 'already-finalized', 'still-minting', 'skipped', 'error'] as const

export default function ChecksPage() {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  const [diag, reloadDiag] = useSource(fetchDiagnostics)
  const [mints, reloadMints] = useSource(fetchRecentMints)
  const [confirming, setConfirming] = useState(false)
  const [result, setResult] = useState<ReconcileResult[] | null>(null)

  const refresh = () => {
    reloadDiag()
    reloadMints()
  }

  const reconcile = async () => {
    try {
      setResult(await reconcileMinting())
      reloadMints()
    } catch {
      toast(t('admin.checks.reconcileFailed'), 'error')
    } finally {
      setConfirming(false)
    }
  }

  const when = (iso: string) => {
    const d = new Date(iso)
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(i18n.language)
  }

  const varColumns = [
    { key: 'name', header: t('admin.checks.variable'), render: (v: VarRow) => <span className="m-mono">{v.name}</span> },
    {
      key: 'status',
      header: t('admin.checks.status'),
      render: (v: VarRow) =>
        v.ok ? (
          <Badge tone="ok">{t('admin.checks.set')}</Badge>
        ) : v.required ? (
          <Badge tone="danger">{t('admin.checks.missing')}</Badge>
        ) : (
          <Badge tone="muted">{t('admin.checks.notSet')}</Badge>
        ),
    },
    { key: 'required', header: t('admin.checks.required'), render: (v: VarRow) => (v.required ? t('admin.checks.yes') : '') },
    { key: 'note', header: t('admin.checks.note'), render: (v: VarRow) => <span className="m-dim">{v.note || ''}</span> },
  ]

  const mintColumns = [
    {
      key: 'ok',
      header: t('admin.checks.status'),
      render: (m: MintAttempt) => (m.ok ? <Badge tone="ok">{t('admin.checks.mintOk')}</Badge> : <Badge tone="danger">{t('admin.checks.mintFail')}</Badge>),
    },
    { key: 'when', header: t('admin.checks.when'), nowrap: true, render: (m: MintAttempt) => when(m.created_at) },
    { key: 'source', header: t('admin.checks.source'), render: (m: MintAttempt) => m.source },
    { key: 'product', header: t('admin.checks.product'), render: (m: MintAttempt) => m.product_name || m.rwa_id || '—' },
    { key: 'http', header: t('admin.checks.http'), render: (m: MintAttempt) => m.http_status ?? '—' },
    { key: 'error', header: t('admin.checks.error'), render: (m: MintAttempt) => <span className="ck-bad">{m.error_detail || ''}</span> },
  ]

  const yn = (b?: boolean) => (b ? t('admin.checks.yes') : t('admin.checks.no'))

  return (
    <>
      <PageHeader
        eyebrow={t('admin.nav.system')}
        title={t('admin.nav.checks')}
        subtitle={t('admin.checks.subtitle')}
        actions={
          <button type="button" className="btn" onClick={refresh}>
            {t('admin.checks.refresh')}
          </button>
        }
      />

      <div className="ck-stack">
        {diag.status === 'loading' && <p className="ov-card__hint">{t('admin.app.loading')}</p>}
        {diag.status === 'error' && <LoadError onRetry={reloadDiag} />}
        {diag.status === 'ok' && (
          <>
            <section aria-labelledby="ck-env">
              <h2 id="ck-env">{t('admin.checks.env')}</h2>
              <p className="ck-sub">{t('admin.checks.envHint')}</p>
              <dl className="ck-facts">
                <dt>{t('admin.checks.platform')}</dt>
                <dd>
                  {diag.value.env.platform} · node {diag.value.env.node}
                  {diag.value.env.nodeEnv ? ` · ${diag.value.env.nodeEnv}` : ''}
                </dd>
                <dt>{t('admin.checks.summary')}</dt>
                <dd>
                  {t('admin.checks.setOf', { set: diag.value.env.summary.set, total: diag.value.env.summary.total })}
                  {diag.value.env.summary.missingRequired > 0 && (
                    <>
                      {' '}
                      <Badge tone="danger">{t('admin.checks.requiredMissing', { count: diag.value.env.summary.missingRequired })}</Badge>
                    </>
                  )}
                </dd>
              </dl>
              {diag.value.env.groups.map((g) => (
                <div className="ck-group" key={g.group}>
                  <h3>
                    {g.group} ({g.vars.filter((v) => v.ok).length}/{g.vars.length})
                  </h3>
                  <Table columns={varColumns} rows={g.vars} rowKey={(v) => v.name} maxHeight="none" />
                </div>
              ))}
            </section>

            <section aria-labelledby="ck-mail">
              <h2 id="ck-mail">{t('admin.checks.mail')}</h2>
              <div className="ck-line">
                {diag.value.mail.verified ? (
                  <Badge tone="ok">{t('admin.checks.mailConnected')}</Badge>
                ) : (
                  <Badge tone="danger">{t('admin.checks.mailNotWorking')}</Badge>
                )}
              </div>
              <dl className="ck-facts">
                <dt>{t('admin.checks.host')}</dt>
                <dd>
                  {diag.value.mail.host}:{diag.value.mail.port}
                </dd>
                <dt>{t('admin.checks.mailUser')}</dt>
                <dd>{diag.value.mail.user || t('admin.checks.notSet')}</dd>
                <dt>{t('admin.checks.mailFrom')}</dt>
                <dd>{diag.value.mail.from}</dd>
                <dt>{t('admin.checks.mailInbox')}</dt>
                <dd>{diag.value.mail.inbox}</dd>
                <dt>{t('admin.checks.answeredBy')}</dt>
                <dd>{diag.value.mail.platform}</dd>
              </dl>
              {diag.value.mail.error && <p className="ck-bad">{diag.value.mail.error}</p>}
              {diag.value.mail.hint && <p className="ck-warn">{diag.value.mail.hint}</p>}
            </section>

            <section aria-labelledby="ck-stripe">
              <h2 id="ck-stripe">{t('admin.checks.stripe')}</h2>
              {!diag.value.stripe || !diag.value.stripe.configured ? (
                <>
                  <div className="ck-line">
                    <Badge tone="danger">{t('admin.checks.stripeNotConfigured')}</Badge>
                  </div>
                  {diag.value.stripe?.reason && <p className="ck-warn">{diag.value.stripe.reason}</p>}
                </>
              ) : (
                <>
                  <div className="ck-line">
                    {diag.value.stripe.buyerSeesThisAccount ? (
                      <Badge tone="ok">
                        {t('admin.checks.stripeBuyerSees', { name: diag.value.stripe.businessName || t('admin.checks.stripeConnected') })}
                      </Badge>
                    ) : (
                      <Badge tone="danger">{t('admin.checks.stripePlatformName')}</Badge>
                    )}
                  </div>
                  <dl className="ck-facts">
                    <dt>{t('admin.checks.account')}</dt>
                    <dd className="m-mono">{diag.value.stripe.accountId || '—'}</dd>
                    <dt>{t('admin.checks.chargesEnabled')}</dt>
                    <dd>{yn(diag.value.stripe.chargesEnabled)}</dd>
                    <dt>{t('admin.checks.payoutsEnabled')}</dt>
                    <dd>{yn(diag.value.stripe.payoutsEnabled)}</dd>
                    <dt>{t('admin.checks.businessName')}</dt>
                    <dd>{diag.value.stripe.businessName || t('admin.checks.notSet')}</dd>
                    <dt>{t('admin.checks.descriptor')}</dt>
                    <dd>{diag.value.stripe.statementDescriptor || t('admin.checks.notSet')}</dd>
                    <dt>{t('admin.checks.disabledReason')}</dt>
                    <dd>{diag.value.stripe.requirements?.disabledReason || '—'}</dd>
                    <dt>{t('admin.checks.waitingOn')}</dt>
                    <dd>{(diag.value.stripe.requirements?.currentlyDue || []).join(', ') || '—'}</dd>
                    {Object.entries(diag.value.stripe.capabilities || {}).map(([k, v]) => (
                      <div key={k} style={{ display: 'contents' }}>
                        <dt className="m-mono">{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                  {(diag.value.stripe.notes || []).map((n) => (
                    <p className="ck-warn" key={n}>
                      {n}
                    </p>
                  ))}
                </>
              )}
            </section>
          </>
        )}

        <section aria-labelledby="ck-mints">
          <h2 id="ck-mints">{t('admin.checks.mints')}</h2>
          <p className="ck-sub">{t('admin.checks.mintsHint')}</p>
          <div className="ck-line">
            <button type="button" className="btn" onClick={() => setConfirming(true)}>
              {t('admin.checks.reconcile')}
            </button>
          </div>
          {result && (
            <div className="ck-results" role="status">
              <p>{t('admin.checks.reconcileDone', { count: result.length })}</p>
              {result.length > 0 && (
                <ul>
                  {ACTIONS.map((a) => {
                    const n = result.filter((r) => r.action === a).length
                    return n > 0 ? <li key={a}>{t(`admin.checks.action.${a}`, { count: n })}</li> : null
                  })}
                </ul>
              )}
            </div>
          )}
          {mints.status === 'loading' && <p className="ov-card__hint">{t('admin.app.loading')}</p>}
          {mints.status === 'error' && <LoadError onRetry={reloadMints} />}
          {mints.status === 'ok' &&
            (mints.value.length === 0 ? (
              <EmptyState title={t('admin.checks.mintsEmpty')} />
            ) : (
              <Table columns={mintColumns} rows={mints.value} rowKey={(m) => m.id} maxHeight="420px" />
            ))}
        </section>
      </div>

      {confirming && (
        <ConfirmDialog
          title={t('admin.checks.reconcileTitle')}
          body={t('admin.checks.reconcileBody')}
          confirmLabel={t('admin.checks.reconcileConfirm')}
          onConfirm={reconcile}
          onCancel={() => setConfirming(false)}
        />
      )}
    </>
  )
}