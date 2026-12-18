import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { addDoc, collection, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from './firebase'
import { useAuth } from './auth'
import { telcoStudioUat } from './TelcoStudioAssets'
import type { CampaignContentSource } from './MarketingModule'

type ContentDraft = {
  id: string
  title: string
  product: string
  audience: string
  objective: string
  channel: string
  tone: string
  offer: string
  copy: string
  status: string
  telcoShare?: boolean
}

const objectives = ['Dapatkan prospek', 'Tingkatkan jualan', 'Kesedaran jenama', 'Ajak ke WhatsApp', 'Promosi acara']
const channels = ['Facebook & Instagram', 'TikTok', 'WhatsApp', 'E-mel', 'Poster digital']
const tones = ['Profesional', 'Mesra', 'Bersemangat', 'Eksklusif', 'Ringkas & terus']
const emptyBrief = { title: '', product: '', audience: '', objective: objectives[0], channel: channels[0], tone: tones[0], offer: '' }

function generateCopy(brief: typeof emptyBrief) {
  const hook = brief.tone === 'Eksklusif'
    ? `Peluang istimewa untuk ${brief.audience || 'usahawan yang mahu berkembang'}.`
    : brief.tone === 'Bersemangat'
      ? 'Sudah bersedia bawa bisnes anda ke tahap seterusnya?'
      : `${brief.audience || 'Usahawan Malaysia'}, mudahkan langkah anda hari ini.`
  const offer = brief.offer ? `\n\nTawaran: ${brief.offer}` : ''
  return `${hook}\n\n${brief.product || 'Penyelesaian perniagaan DMR ONE'} membantu anda mengurus pemasaran, prospek dan operasi dengan lebih tersusun. Fokus kempen ini ialah ${brief.objective.toLowerCase()} melalui ${brief.channel}.${offer}\n\nHubungi kami sekarang untuk maklumat lanjut.\n\n#DMRONE #BisnesDigital #UsahawanMalaysia`
}

export default function ContentStudioModule({ onCreateCampaign }: { onCreateCampaign: (content: CampaignContentSource) => void }) {
  const { profile } = useAuth()
  const [drafts, setDrafts] = useState<ContentDraft[]>([])
  const [brief, setBrief] = useState(emptyBrief)
  const [generated, setGenerated] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const canShareTelco = telcoStudioUat && profile?.orgId === 'dmr-telco-uat'

  useEffect(() => {
    if (!db || !profile?.orgId) return
    const draftQuery = query(collection(db, 'tenants', profile.orgId, 'contentDrafts'), orderBy('updatedAt', 'desc'))
    return onSnapshot(draftQuery, snapshot => {
      setDrafts(snapshot.docs.map(item => ({ id: item.id, ...item.data() } as ContentDraft)))
      setLoading(false)
    }, () => { setError('Draf kandungan tidak dapat dimuatkan.'); setLoading(false) })
  }, [profile?.orgId])

  const approved = useMemo(() => drafts.filter(item => item.status === 'Diluluskan').length, [drafts])

  function prepareDraft(event: FormEvent) {
    event.preventDefault()
    setGenerated(generateCopy(brief))
  }

  async function saveDraft() {
    if (!db || !profile || !generated) return
    setSaving(true); setError('')
    try {
      await addDoc(collection(db, 'tenants', profile.orgId, 'contentDrafts'), {
        ...brief, copy: generated, status: 'Draf', tenantId: profile.orgId,
        createdBy: profile.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      })
      setBrief(emptyBrief); setGenerated(''); setShowForm(false)
    } catch { setError('Draf gagal disimpan. Semak kebenaran akses.') }
    finally { setSaving(false) }
  }

  async function changeStatus(item: ContentDraft, status: string) {
    if (!db || !profile) return
    try { await updateDoc(doc(db, 'tenants', profile.orgId, 'contentDrafts', item.id), { status, updatedAt: serverTimestamp(), ...(status !== 'Diluluskan' && item.telcoShare ? { telcoShare: false } : {}) }) }
    catch { setError('Status kandungan gagal dikemas kini.') }
  }

  async function shareTelco(item: ContentDraft, telcoShare: boolean) {
    if (!db || !profile || !canShareTelco) return
    setError('')
    try {
      await updateDoc(doc(db, 'tenants', profile.orgId, 'contentDrafts', item.id), { telcoShare, updatedAt: serverTimestamp() })
    } catch { setError('Edaran bahan telco gagal dikemas kini. Semak status kelulusan.') }
  }

  return <section className="workspace-module">
    <div className="module-header"><div><p className="eyebrow">KREATIF & KANDUNGAN</p><h1>AI Content Studio</h1><p>Sediakan brief, jana draf copywriting dan kawal kelulusan sebelum digunakan dalam kempen.</p></div><button className="primary" onClick={() => setShowForm(!showForm)}>+ Kandungan baharu</button></div>
    <div className="module-metrics"><article><span>Jumlah kandungan</span><b>{drafts.length}</b><small>Semua saluran</small></article><article><span>Masih draf</span><b>{drafts.filter(item => item.status === 'Draf').length}</b><small>Belum untuk diterbitkan</small></article><article><span>Diluluskan</span><b>{approved}</b><small>Sedia dipindah ke kempen</small></article><article><span>Saluran aktif</span><b>{new Set(drafts.map(item => item.channel)).size}</b><small>Liputan kandungan</small></article></div>
    {showForm && <form className="data-form studio-form" onSubmit={prepareDraft}><div className="form-heading"><div><b>Brief kandungan</b><small>Hasil kekal draf dan tidak diterbitkan secara automatik.</small></div><button type="button" onClick={() => { setShowForm(false); setGenerated('') }}>×</button></div><div className="form-grid">
      <label>Nama kandungan<input required value={brief.title} onChange={e => setBrief({...brief,title:e.target.value})} placeholder="Contoh: Pelancaran POS 2027" /></label>
      <label>Produk / perkhidmatan<input required value={brief.product} onChange={e => setBrief({...brief,product:e.target.value})} placeholder="Contoh: DMR ONE POS" /></label>
      <label>Sasaran audiens<input required value={brief.audience} onChange={e => setBrief({...brief,audience:e.target.value})} placeholder="Contoh: Pemilik kedai makan" /></label>
      <label>Objektif<select value={brief.objective} onChange={e => setBrief({...brief,objective:e.target.value})}>{objectives.map(item => <option key={item}>{item}</option>)}</select></label>
      <label>Saluran<select value={brief.channel} onChange={e => setBrief({...brief,channel:e.target.value})}>{channels.map(item => <option key={item}>{item}</option>)}</select></label>
      <label>Nada bahasa<select value={brief.tone} onChange={e => setBrief({...brief,tone:e.target.value})}>{tones.map(item => <option key={item}>{item}</option>)}</select></label>
      <label className="wide-field">Tawaran / tindakan<input value={brief.offer} onChange={e => setBrief({...brief,offer:e.target.value})} placeholder="Contoh: Demo percuma dan konsultasi 30 minit" /></label>
    </div><div className="form-actions"><button type="button" onClick={() => { setBrief(emptyBrief); setGenerated('') }}>Kosongkan</button><button className="primary">Jana draf</button></div>
    {generated && <div className="generated-copy"><div><b>Pratonton copywriting</b><span>Boleh disunting sebelum disimpan.</span></div><textarea aria-label="Copywriting" value={generated} onChange={e => setGenerated(e.target.value)} rows={9} /><button type="button" className="primary" disabled={saving} onClick={saveDraft}>{saving ? 'Menyimpan…' : 'Simpan sebagai draf'}</button></div>}
    </form>}
    {error && <div className="form-alert error">{error}</div>}
    <div className="workspace-panel">{loading ? <div className="empty-state">Memuatkan kandungan…</div> : drafts.length === 0 ? <div className="empty-state"><b>Belum ada kandungan</b><span>Cipta brief pertama untuk membina pustaka copywriting DMR ONE.</span></div> : <div className="content-library">{drafts.map(item => <article key={item.id}><div className="content-card-top"><span>{item.channel}</span><select value={item.status} onChange={e => changeStatus(item,e.target.value)}><option>Draf</option><option>Semakan</option><option>Diluluskan</option><option>Arkib</option></select></div><h3>{item.title}</h3><small>{item.product} · {item.audience}</small><p>{item.copy}</p><div className="content-meta"><span>{item.objective}</span><span>{item.tone}</span></div>
      {item.status === 'Diluluskan' && (
        <div className="form-actions">
          <button type="button" onClick={() => onCreateCampaign(item)}>Guna dalam kempen</button>
          {canShareTelco && <button type="button" onClick={() => void shareTelco(item, !item.telcoShare)}>
            {item.telcoShare ? 'Hentikan edaran kepada ejen' : 'Edar kepada ejen telco'}
          </button>}
        </div>
      )}
    </article>)}</div>}</div>
  </section>
}
