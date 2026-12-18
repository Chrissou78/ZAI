import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { describeError, fetchMainEvents, saveMainEvent, type MainEvent } from './shopAdminApi';
import './shopAdmin.css';

/** An ISO instant as the local value a datetime-local input wants. */
const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

interface Draft {
  id: string | null;
  title: string; date: string; location: string; tag: string; description: string;
  image_url: string; tier: string; max_attendees: string; show_on_main: boolean;
}

const emptyDraft = (): Draft => ({
  id: null, title: '', date: '', location: '', tag: 'community', description: '',
  image_url: '', tier: 'all', max_attendees: '0', show_on_main: true,
});

const toDraft = (e: MainEvent): Draft => ({
  id: e.id, title: e.title, date: toLocalInput(e.date), location: e.location ?? '', tag: e.tag ?? 'community',
  description: e.description ?? '', image_url: e.image_url ?? '', tier: e.tier ?? 'all',
  max_attendees: String(e.max_attendees ?? 0), show_on_main: e.show_on_main,
});

export default function MainEventsManager() {
  const { t, i18n } = useTranslation();
  const [events, setEvents] = useState<MainEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try { setEvents(await fetchMainEvents()); } catch { setLoadFailed(true); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const fmt = (iso: string) => new Date(iso).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });

  const toggle = async (e: MainEvent) => {
    setNotice(null);
    const next = !e.show_on_main;
    setEvents(list => list.map(x => (x.id === e.id ? { ...x, show_on_main: next } : x)));
    try {
      await saveMainEvent(e.id, { show_on_main: next });
    } catch (err) {
      setEvents(list => list.map(x => (x.id === e.id ? { ...x, show_on_main: e.show_on_main } : x)));
      setNotice(describeError(err, t));
    }
  };

  const set = (p: Partial<Draft>) => setDraft(d => (d ? { ...d, ...p } : d));

  const save = async () => {
    if (!draft) return;
    const date = new Date(draft.date);
    const max = Number(draft.max_attendees);
    if (!draft.title.trim()) return setError(t('adminStore.mainSite.events.errors.title'));
    if (!draft.date || Number.isNaN(date.getTime())) return setError(t('adminStore.mainSite.events.errors.date'));
    if (!Number.isInteger(max) || max < 0) return setError(t('adminStore.mainSite.events.errors.max'));
    if (draft.image_url.trim() && !/^(https:\/\/|\/)\S+$/.test(draft.image_url.trim())) {
      return setError(t('adminStore.mainSite.events.errors.image'));
    }
    setSaving(true);
    setError(null);
    try {
      await saveMainEvent(draft.id, {
        title: draft.title.trim(), date: date.toISOString(), location: draft.location.trim(),
        tag: draft.tag.trim() || 'community', description: draft.description.trim(),
        image_url: draft.image_url.trim(), tier: draft.tier.trim() || 'all',
        max_attendees: max, show_on_main: draft.show_on_main,
      });
      setDraft(null);
      load();
    } catch (e) {
      setError(describeError(e, t));
    } finally { setSaving(false); }
  };

  return (
    <div className="sa-scope">
      <div className="sa-bar">
        <div className="sa-count">{t('adminStore.mainSite.events.count', { count: events.length, shown: events.filter(e => e.show_on_main).length })}</div>
        <button type="button" className="sa-btn-primary" onClick={() => { setError(null); setDraft(emptyDraft()); }}>
          {t('adminStore.mainSite.events.new')}
        </button>
      </div>
      {notice && <div className="sa-notice" role="status">{notice}</div>}
      {loading && <div className="sa-empty">{t('adminStore.common.loading')}</div>}
      {!loading && loadFailed && <div className="sa-empty">{t('adminStore.mainSite.events.loadFailed')}</div>}
      {!loading && !loadFailed && events.length === 0 && <div className="sa-empty">{t('adminStore.mainSite.events.empty')}</div>}

      {events.map(e => (
        <div key={e.id} className="sa-prow sa-erow">
          <div className="sa-pinfo">
            <div className="sa-pname">{e.title}</div>
            <div className="sa-pmeta">{fmt(e.date)}{e.location ? ` · ${e.location}` : ''}</div>
          </div>
          <label className="sa-check-line">
            <input type="checkbox" checked={e.show_on_main} onChange={() => toggle(e)} />
            {t('adminStore.mainSite.show')}
          </label>
          <button type="button" className="sa-btn sa-btn-sm" onClick={() => { setError(null); setDraft(toDraft(e)); }}>
            {t('adminStore.common.edit')}
          </button>
        </div>
      ))}
      <div className="sa-hint">{t('adminStore.mainSite.events.hint')}</div>

      {draft && (
        <div className="sa-ov" role="dialog" aria-modal="true" onClick={() => setDraft(null)}>
          <div className="sa-dialog sa-dialog-sm" onClick={e => e.stopPropagation()}>
            <div className="sa-dhead">
              <div className="sa-dtitle">{draft.id ? t('adminStore.mainSite.events.editTitle') : t('adminStore.mainSite.events.newTitle')}</div>
              <button type="button" className="sa-x" onClick={() => setDraft(null)} aria-label={t('adminStore.common.cancel')}>×</button>
            </div>
            <label className="sa-field"><span className="sa-l">{t('adminStore.mainSite.events.fields.title')}</span>
              <input className="sa-in" value={draft.title} maxLength={200} onChange={e => set({ title: e.target.value })} /></label>
            <div className="sa-two">
              <label className="sa-field"><span className="sa-l">{t('adminStore.mainSite.events.fields.date')}</span>
                <input className="sa-in" type="datetime-local" value={draft.date} onChange={e => set({ date: e.target.value })} /></label>
              <label className="sa-field"><span className="sa-l">{t('adminStore.mainSite.events.fields.location')}</span>
                <input className="sa-in" value={draft.location} maxLength={300} onChange={e => set({ location: e.target.value })} /></label>
              <label className="sa-field"><span className="sa-l">{t('adminStore.mainSite.events.fields.tag')}</span>
                <input className="sa-in" value={draft.tag} maxLength={40} onChange={e => set({ tag: e.target.value })} /></label>
              <label className="sa-field"><span className="sa-l">{t('adminStore.mainSite.events.fields.maxAttendees')}</span>
                <input className="sa-in" inputMode="numeric" value={draft.max_attendees} onChange={e => set({ max_attendees: e.target.value })} /></label>
            </div>
            <label className="sa-field"><span className="sa-l">{t('adminStore.mainSite.events.fields.description')}</span>
              <textarea className="sa-in sa-ta" value={draft.description} maxLength={5000} aria-describedby="sa-event-desc-help" onChange={e => set({ description: e.target.value })} />
              <span id="sa-event-desc-help" className="sa-dim" style={{ display: 'block', fontSize: 11, marginTop: 6 }}>{t('adminStore.mainSite.events.descriptionHelp')}</span></label>
            <label className="sa-field"><span className="sa-l">{t('adminStore.mainSite.events.fields.image')}</span>
              <input className="sa-in" value={draft.image_url} placeholder="https://..." onChange={e => set({ image_url: e.target.value })} /></label>
            <label className="sa-check-line">
              <input type="checkbox" checked={draft.show_on_main} onChange={e => set({ show_on_main: e.target.checked })} />
              {t('adminStore.mainSite.show')}
            </label>
            {error && <div className="sa-error" role="alert">{error}</div>}
            <div className="sa-actions">
              <button type="button" className="sa-btn" onClick={() => setDraft(null)}>{t('adminStore.common.cancel')}</button>
              <button type="button" className="sa-btn-primary" onClick={save} disabled={saving}>
                {saving ? t('adminStore.common.saving') : draft.id ? t('adminStore.common.update') : t('adminStore.common.create')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
