import { useEffect, useRef, useState, type FormEvent } from 'react'
import { onSnapshot, query, serverTimestamp, setDoc, where } from 'firebase/firestore'
import QRCode from 'qrcode'
import type { UserProfile } from './auth'
import { db } from './firebase'
import {
  adminRole, createReferral, defaultRateBps, financeRole, formatCents, pilotLabel, rateRef,
  stages, telcoCollection, updateSale, type Action, type TelcoLead,
} from './telco'
import TelcoStudioAssets, { telcoStudioUat } from './TelcoStudioAssets'
import './telco.css'

type View = 'command' | 'crm' | 'finance'
type Metric = 'all' | 'new' | 'notContacted' | 'unpaid' | 'collected' | 'commission'
const dayLabel = new Intl.DateTimeFormat('ms-MY', { timeZone: 'Asia/Kuala_Lumpur' })
const filters: Record<Metric, { label: string; matches: (lead: TelcoLead) => boolean }> = {
  all: { label: 'Semua rekod', matches: () => true },
  new: { label: 'Prospek baharu hari ini', matches: lead => !!lead.createdAt && dayLabel.format(lead.createdAt.toDate()) === dayLabel.format(new Date()) },
  notContacted: { label: 'Prospek belum dihubungi', matches: lead => lead.stage === 'new' },
  unpaid: { label: 'Invois belum dibayar', matches: lead => lead.stage === 'awaiting' },
  collected: { label: 'Kutipan disahkan', matches: lead => lead.stage === 'paid' && Boolean(lead.receipt) },
  commission: { label: 'Komisen menunggu semakan', matches: lead => lead.stage === 'paid' && !!lead.receipt && !lead.approval },
}

export function TelcoCampaign({ profile }: { profile: UserProfile }) {
  const [link, setLink] = useState('')
  const [qr, setQr] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function generate() {
    if (!db || busy) return
    setBusy(true)
    setError('')
    try {
      const url = await createReferral(db, profile)
      setQr(await QRCode.toDataURL(url, { width: 300, margin: 4, errorCorrectionLevel: 'M' }))
      setLink(url)
    } catch {
      setError('Pautan ejen gagal dimuatkan.')
    } finally {
      setBusy(false)
    }
  }
  return <section className="workspace-module">
    <div className="module-header"><div><h1>Kempen DMR Telco</h1><p>Pautan pendaftaran dan QR peribadi untuk ejen jualan. Gunakan data simulasi.</p></div></div>
    <div className="data-form pilot-campaign">
      {profile.role === 'sales'
        ? <button className="primary" disabled={busy} onClick={() => void generate()}>{busy ? 'Memuatkan…' : 'Paparkan pautan dan QR ejen'}</button>
        : <p>Ejen jualan boleh menjana pautan dan QR daripada akaun masing-masing.</p>}
      {error && <p role="alert">{error}</p>}
      {link && <><img src={qr} width={300} height={300} alt="Kod QR pendaftaran pelanggan untuk ejen ini" />
        <label>Pautan pendaftaran<input readOnly value={link} onFocus={event => event.target.select()} /></label>
        <div className="pilot-actions"><a href={link} target="_blank" rel="noreferrer">Buka borang</a><a href={qr} download="qr-dmr-telco.png">Muat turun QR</a></div></>}
    </div>
    {telcoStudioUat && profile.orgId === 'dmr-telco-uat' && profile.role === 'sales' && link
      && <TelcoStudioAssets tenant={profile.orgId} link={link} />}
  </section>
}

function CommissionSettings({ profile }: { profile: UserProfile }) {
  const [rate, setRate] = useState<string | null>(null)
  const [status, setStatus] = useState('')
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (!db) return
    return onSnapshot(rateRef(db, profile.orgId), snap => {
      setRate(String((snap.exists() ? Number(snap.get('rateBps')) : defaultRateBps) / 100))
    }, () => setStatus('Kadar komisen gagal dimuatkan.'))
  }, [profile.orgId])
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!db || rate === null || saving || !rate.trim()) return
    setSaving(true)
    setStatus('')
    try {
      await setDoc(rateRef(db, profile.orgId), { rateBps: Math.round(Number(rate) * 100), changedBy: profile.uid, changedAt: serverTimestamp() })
      setStatus('Kadar baharu disimpan untuk bayaran seterusnya.')
    } catch {
      setStatus('Kadar gagal disimpan.')
    } finally {
      setSaving(false)
    }
  }
  return <form className="data-form pilot-settings" onSubmit={save}>
    <label>Kadar komisen ujian (%)<input type="number" required min="0" max="100" step="0.01" disabled={rate === null || saving} value={rate ?? ''} onChange={event => setRate(event.target.value)} /></label>
    <button className="primary" disabled={rate === null || saving}>Simpan kadar</button>
    {status && <span role="status">{status}</span>}
  </form>
}

function formatStamp(stamp?: { at: { toDate(): Date } }) {
  return stamp?.at ? stamp.at.toDate().toLocaleString('ms-MY', { timeZone: 'Asia/Kuala_Lumpur' }) : ''
}

function SaleRecord({ lead, profile, view }: { lead: TelcoLead; profile: UserProfile; view: View }) {
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const documentRef = useRef<HTMLElement>(null)
  const [documentType, setDocumentType] = useState<'quote' | 'invoice' | 'receipt' | null>(null)
  const isSeller = adminRole(profile.role) || profile.role === 'sales'
  const isFinance = financeRole(profile.role)
  const open = !['paid', 'lost'].includes(lead.stage)
  const commissionStatus = lead.cancellation ? 'Dilaras kepada RM0.00' : lead.approval ? 'Diluluskan' : 'Menunggu Semakan'
  const balanceStatus = lead.cancellation ? 'Dibatalkan' : lead.receipt ? 'Dibayar' : lead.stage === 'lost' ? 'Ditutup' : 'Belum dibayar'
  async function run(action: Action, value = '') {
    if (!db || busy) return
    setBusy(true)
    setMessage('')
    setError(false)
    try {
      setMessage(await updateSale(db, profile, lead.key, action, value))
    } catch (problem) {
      setError(true)
      setMessage(problem instanceof Error && !('code' in problem) ? problem.message : 'Tindakan gagal. Semak akses atau muat semula rekod.')
    } finally {
      setBusy(false)
    }
  }
  function formAction(event: FormEvent<HTMLFormElement>, action: Action) {
    event.preventDefault()
    const value = new FormData(event.currentTarget).get('value')
    void run(action, String(value ?? ''))
  }
  const selectedDoc = documentType && lead[documentType]
  return <article className="data-form pilot-record">
    <div className="pilot-record-head"><div><h2>{lead.name}</h2><p>{lead.product} · {lead.caseId}</p></div><span className="stage">{stages[lead.stage]}</span></div>
    <dl className="pilot-details">
      <div><dt>Telefon</dt><dd>{lead.phone}</dd></div>
      <div><dt>Ejen</dt><dd>{lead.agentUid === profile.uid ? 'Anda' : lead.agentUid}</dd></div>
      {lead.quote && <div><dt>Sebut harga</dt><dd>{formatCents(lead.quote.cents)}</dd></div>}
      {lead.invoice && <div><dt>Invois</dt><dd>{balanceStatus}</dd></div>}
      {lead.receipt && <div><dt>Kutipan bersih</dt><dd>{formatCents(lead.cancellation ? 0 : lead.quote?.cents ?? 0)}</dd></div>}
      {isFinance && lead.receipt && <div><dt>Komisen</dt><dd>{formatCents(lead.commissionCents ?? 0)} · {commissionStatus}</dd></div>}
      {lead.followUp && <div><dt>Susulan</dt><dd>{lead.followUp}</dd></div>}
    </dl>
    {view !== 'finance' && isSeller && <div className="pilot-actions">
      <a href={'https://wa.me/' + lead.phone} target="_blank" rel="noreferrer">Buka WhatsApp</a>
      {lead.stage === 'new' && <button type="button" disabled={busy} onClick={() => void run('contact')}>Tanda Dihubungi</button>}
      {lead.stage === 'quoted' && <button type="button" disabled={busy} onClick={() => void run('invoice')}>Jana invois</button>}
      {open && <button type="button" disabled={busy} onClick={() => void run('lose')}>Tanda Tidak Berjaya</button>}
    </div>}
    {view !== 'finance' && isSeller && open && <form className="pilot-inline" onSubmit={event => formAction(event, 'followup')}>
      <label>Tindakan susulan<input name="value" required maxLength={250} defaultValue={lead.followUp} /></label><button disabled={busy}>Simpan susulan</button>
    </form>}
    {view !== 'finance' && isSeller && lead.stage === 'contacted' && <form className="pilot-inline" onSubmit={event => formAction(event, 'quote')}>
      <label>Amaun sebut harga (RM)<input name="value" type="number" min="0.01" max="999999.99" step="0.01" required /></label><button disabled={busy}>Jana sebut harga</button>
    </form>}
    {isFinance && (lead.stage === 'awaiting' || lead.stage === 'paid') && <div className="pilot-actions">
      <button className="primary" disabled={busy} onClick={() => void run('confirm')}>Sahkan bayaran simulasi</button>
      {lead.stage === 'awaiting' && !lead.failure && <button disabled={busy} onClick={() => void run('fail')}>Rekod bayaran gagal</button>}
      {lead.stage === 'paid' && !lead.approval && <button disabled={busy} onClick={() => void run('approve')}>Luluskan komisen</button>}
    </div>}
    {isFinance && lead.stage === 'paid' && <form className="pilot-inline" onSubmit={event => formAction(event, 'cancel')}>
      <label>Sebab pembatalan<input name="value" required maxLength={250} /></label><button disabled={busy}>Batalkan bayaran simulasi</button>
    </form>}
    {(lead.quote || lead.invoice || lead.receipt) && <div className="pilot-actions">
      {lead.quote && <button onClick={() => setDocumentType('quote')}>Lihat sebut harga</button>}
      {lead.invoice && <button onClick={() => setDocumentType('invoice')}>Lihat invois</button>}
      {lead.receipt && <button onClick={() => setDocumentType('receipt')}>Lihat resit</button>}
    </div>}
    {selectedDoc && <section ref={documentRef} className="pilot-document" aria-label="Dokumen simulasi">
      <h3>{documentType === 'quote' ? 'Sebut harga' : documentType === 'invoice' ? 'Invois' : 'Resit'} simulasi</h3>
      <p><b>{selectedDoc.id}</b> · {formatStamp(selectedDoc)}</p>
      <p>{profile.organizationName}</p><p>{lead.name} · {lead.product}</p>
      <p><b>{formatCents(lead.quote?.cents ?? 0)}</b>{documentType !== 'quote' && ' · ' + balanceStatus}</p>
      <div className="pilot-actions"><button onClick={() => { const target = documentRef.current; if (!target) return; target.classList.add('pilot-print-target'); document.body.classList.add('pilot-print'); try { window.print() } finally { document.body.classList.remove('pilot-print'); target.classList.remove('pilot-print-target') } }}>Cetak / Simpan PDF</button><button onClick={() => setDocumentType(null)}>Tutup dokumen</button></div>
    </section>}
    {(lead.failure || lead.receipt || lead.approval || lead.cancellation) && <details>
      <summary>Sejarah bayaran dan komisen</summary>
      <ul>
        {lead.failure && <li>Bayaran simulasi gagal · {formatStamp(lead.failure)}</li>}
        {lead.receipt && <li>Bayaran disahkan · {lead.receipt.id} · {formatStamp(lead.receipt)}</li>}
        {lead.approval && <li>Komisen diluluskan · {formatStamp(lead.approval)}</li>}
        {lead.cancellation && <li>Bayaran dibatalkan dan komisen dilaras · {lead.cancellation.reason} · {formatStamp(lead.cancellation)}</li>}
      </ul>
    </details>}
    {message && <p role={error ? 'alert' : 'status'} className={error ? 'form-alert error' : 'form-alert success'}>{message}</p>}
  </article>
}

export default function TelcoPilot({ profile, view }: { profile: UserProfile; view: View }) {
  const [rows, setRows] = useState<TelcoLead[] | null>(null)
  const [error, setError] = useState(false)
  const [metric, setMetric] = useState<Metric>('all')
  const list = view === 'finance' ? rows?.filter(row => row.invoice) : rows
  const filtered = list?.filter(filters[metric].matches)

  useEffect(() => {
    if (!db) return
    const collection = telcoCollection(db, profile.orgId)
    const source = profile.role === 'sales' ? query(collection, where('agentUid', '==', profile.uid)) : collection
    return onSnapshot(source, snap => {
      setRows(snap.docs.map(entry => ({ key: entry.id, ...entry.data() }) as TelcoLead).sort((a, b) => (b.createdAt?.toDate().getTime() ?? 0) - (a.createdAt?.toDate().getTime() ?? 0)))
      setError(false)
    }, () => { setRows(null); setError(true) })
  }, [profile.orgId, profile.role, profile.uid])

  return <section className="workspace-module">
    <div className="module-header"><div><p className="eyebrow">DMR TELCO · {pilotLabel}</p>
      <h1>{view === 'command' ? 'Pusat Kawalan' : view === 'finance' ? 'Finance' : 'CRM & Prospek'}</h1>
      <p>{profile.organizationName}</p></div></div>
    {view === 'finance' && adminRole(profile.role) && <CommissionSettings profile={profile} />}
    {list && <div className="pilot-metrics" aria-label="Tapis rekod sumber">
      {(Object.keys(filters) as Metric[]).filter(key => key !== 'all' && (view !== 'finance' || !['new', 'notContacted'].includes(key))).map(key => {
        const records = list.filter(filters[key].matches)
        return <button key={key} type="button" aria-pressed={metric === key} onClick={() => setMetric(metric === key ? 'all' : key)}>
          <span>{filters[key].label}</span><strong>{key === 'collected'
            ? formatCents(records.reduce((sum, item) => sum + (item.quote?.cents ?? 0), 0))
            : records.length}</strong>
        </button>
      })}
    </div>}
    {error && <p role="alert">Rekod gagal dimuatkan. Semak akses organisasi.</p>}
    {!error && !list && <p role="status">Memuatkan rekod…</p>}
    {list && <div className="pilot-results">
      <h2>{filters[metric].label} <small>({filtered?.length ?? 0})</small></h2>
      {metric !== 'all' && <button onClick={() => setMetric('all')}>Papar semua rekod</button>}
      {filtered?.length === 0 && <p>Tiada rekod dalam paparan ini.</p>}
    </div>}
    <div className="pilot-records">{filtered?.map(lead => <SaleRecord key={lead.key} lead={lead} profile={profile} view={view} />)}</div>
  </section>
}
