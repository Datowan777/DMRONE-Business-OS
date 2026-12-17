import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { addDoc, collection, onSnapshot, orderBy, query, serverTimestamp, updateDoc, doc, where } from 'firebase/firestore'
import { db } from './firebase'
import { useAuth } from './auth'

type Lead = {
  id: string
  name: string
  company: string
  phone: string
  email: string
  source: string
  stage: string
  value: number
  assignedTo: string
}

const stages = ['Prospek baharu', 'Dihubungi', 'Demo dijadualkan', 'Sebutharga', 'Menang', 'Tidak berjaya']
const sources = ['Facebook Ads', 'Instagram', 'TikTok', 'Google Ads', 'WhatsApp', 'YARCare', 'Rujukan', 'Lain-lain']
const emptyLead = { name: '', company: '', phone: '', email: '', source: 'WhatsApp', stage: 'Prospek baharu', value: '', assignedTo: '' }
const money = new Intl.NumberFormat('ms-MY', { style: 'currency', currency: 'MYR', maximumFractionDigits: 0 })

export default function CRMModule() {
  const { profile } = useAuth()
  const [leads, setLeads] = useState<Lead[]>([])
  const [form, setForm] = useState(emptyLead)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('Semua')

  useEffect(() => {
    if (!db || !profile?.orgId) return
    const leadsRef = collection(db, 'tenants', profile.orgId, 'leads')
    const leadQuery = profile.role === 'sales'
      ? query(leadsRef, where('assignedTo', '==', profile.uid))
      : query(leadsRef, orderBy('updatedAt', 'desc'))
    return onSnapshot(leadQuery, snapshot => {
      setLeads(snapshot.docs.map(item => ({ id: item.id, ...item.data() } as Lead)))
      setLoading(false)
    }, () => { setError('Data prospek tidak dapat dimuatkan.'); setLoading(false) })
  }, [profile?.orgId, profile?.role, profile?.uid])

  const visibleLeads = filter === 'Semua' ? leads : leads.filter(lead => lead.stage === filter)
  const pipeline = useMemo(() => leads.filter(lead => !['Menang', 'Tidak berjaya'].includes(lead.stage)).reduce((sum, lead) => sum + Number(lead.value || 0), 0), [leads])
  const won = useMemo(() => leads.filter(lead => lead.stage === 'Menang').reduce((sum, lead) => sum + Number(lead.value || 0), 0), [leads])

  async function saveLead(event: FormEvent) {
    event.preventDefault()
    if (!db || !profile) return
    setSaving(true); setError('')
    try {
      await addDoc(collection(db, 'tenants', profile.orgId, 'leads'), {
        ...form,
        assignedTo: profile.role === 'sales' ? profile.uid : form.assignedTo,
        value: Number(form.value || 0),
        tenantId: profile.orgId,
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      setForm(emptyLead); setShowForm(false)
    } catch { setError('Prospek gagal disimpan. Semak kebenaran akses dan cuba lagi.') }
    finally { setSaving(false) }
  }

  async function moveStage(lead: Lead, stage: string) {
    if (!db || !profile) return
    try { await updateDoc(doc(db, 'tenants', profile.orgId, 'leads', lead.id), { stage, updatedAt: serverTimestamp() }) }
    catch { setError('Status prospek gagal dikemas kini.') }
  }

  return <section className="workspace-module">
    <div className="module-header"><div><p className="eyebrow">JUALAN & HUBUNGAN PELANGGAN</p><h1>CRM & Prospek</h1><p>Jejak setiap peluang daripada sumber pertama sehingga jualan ditutup.</p></div><button className="primary" onClick={() => setShowForm(!showForm)}>+ Tambah prospek</button></div>
    <div className="module-metrics"><article><span>Jumlah prospek</span><b>{leads.length}</b><small>Semua saluran</small></article><article><span>Pipeline aktif</span><b>{money.format(pipeline)}</b><small>Belum ditutup</small></article><article><span>Jualan menang</span><b>{money.format(won)}</b><small>Nilai direkodkan</small></article><article><span>Kadar menang</span><b>{leads.length ? Math.round((leads.filter(item => item.stage === 'Menang').length / leads.length) * 100) : 0}%</b><small>Daripada semua prospek</small></article></div>
    {showForm && <form className="data-form" onSubmit={saveLead}><div className="form-heading"><div><b>Prospek baharu</b><small>Maklumat boleh dikemas kini kemudian.</small></div><button type="button" onClick={() => setShowForm(false)}>×</button></div><div className="form-grid">
      <label>Nama penuh<input required value={form.name} onChange={e => setForm({...form,name:e.target.value})} /></label>
      <label>Syarikat / perniagaan<input value={form.company} onChange={e => setForm({...form,company:e.target.value})} /></label>
      <label>No. telefon<input required value={form.phone} onChange={e => setForm({...form,phone:e.target.value})} placeholder="01X-XXXXXXX" /></label>
      <label>E-mel<input type="email" value={form.email} onChange={e => setForm({...form,email:e.target.value})} /></label>
      <label>Sumber<select value={form.source} onChange={e => setForm({...form,source:e.target.value})}>{sources.map(item => <option key={item}>{item}</option>)}</select></label>
      <label>Nilai peluang (RM)<input type="number" min="0" value={form.value} onChange={e => setForm({...form,value:e.target.value})} /></label>
      {profile?.role !== 'sales' && <label>Ditugaskan kepada<input value={form.assignedTo} onChange={e => setForm({...form,assignedTo:e.target.value})} placeholder="UID ejen" /></label>}
    </div><div className="form-actions"><button type="button" onClick={() => setShowForm(false)}>Batal</button><button className="primary" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan prospek'}</button></div></form>}
    {error && <div className="form-alert error">{error}</div>}
    <div className="workspace-panel"><div className="workspace-toolbar"><div className="filter-tabs">{['Semua', ...stages].map(item => <button key={item} className={filter === item ? 'active' : ''} onClick={() => setFilter(item)}>{item}</button>)}</div><span>{visibleLeads.length} rekod</span></div>
      {loading ? <div className="empty-state">Memuatkan prospek…</div> : visibleLeads.length === 0 ? <div className="empty-state"><b>Belum ada prospek</b><span>Tambah prospek pertama untuk memulakan pipeline jualan.</span></div> : <div className="crm-list">{visibleLeads.map(lead => <article key={lead.id}><div className="lead-avatar">{lead.name.slice(0,2).toUpperCase()}</div><div className="lead-main"><b>{lead.name}</b><span>{lead.company || 'Perniagaan belum dinyatakan'} · {lead.phone}</span></div><span className="source-tag">{lead.source}</span><select value={lead.stage} onChange={e => moveStage(lead,e.target.value)}>{stages.map(stage => <option key={stage}>{stage}</option>)}</select><strong>{money.format(Number(lead.value || 0))}</strong><small>{lead.assignedTo || 'Belum ditugas'}</small></article>)}</div>}
    </div>
  </section>
}
