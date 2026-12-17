import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { addDoc, collection, onSnapshot, orderBy, query, runTransaction, serverTimestamp, updateDoc, doc } from 'firebase/firestore'
import { db } from './firebase'
import { useAuth } from './auth'

export type CampaignContentSource = {
  id: string
  title: string
  channel: string
  objective: string
  copy: string
}

type Campaign = { copy?: string; sourceContentId?: string; id: string; name: string; channel: string; objective: string; budget: number; spent: number; status: string; owner: string }
const channels = ['Facebook & Instagram', 'TikTok', 'Google Ads', 'WhatsApp', 'E-mel', 'Pelbagai saluran']
const objectives = ['Prospek', 'Jualan', 'WhatsApp', 'Kesedaran jenama', 'Trafik laman', 'Promosi acara']
const emptyCampaign = { name: '', channel: 'Facebook & Instagram', objective: 'Prospek', budget: '', owner: '' }
const money = new Intl.NumberFormat('ms-MY', { style: 'currency', currency: 'MYR', maximumFractionDigits: 0 })

const studioObjectives: Record<string, string> = {
  'Dapatkan prospek': 'Prospek',
  'Tingkatkan jualan': 'Jualan',
  'Kesedaran jenama': 'Kesedaran jenama',
  'Ajak ke WhatsApp': 'WhatsApp',
  'Promosi acara': 'Promosi acara',
}

export default function MarketingModule({ source }: { source?: CampaignContentSource }) {
  const { profile } = useAuth()
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [form, setForm] = useState(() => source ? {
    ...emptyCampaign,
    name: source.title,
    channel: channels.includes(source.channel) ? source.channel : 'Pelbagai saluran',
    objective: studioObjectives[source.objective] ?? emptyCampaign.objective,
  } : emptyCampaign)
  const [sourceForForm, setSourceForForm] = useState(source)
  const [showForm, setShowForm] = useState(Boolean(source))
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!db || !profile?.orgId) return
    const campaignQuery = query(collection(db, 'tenants', profile.orgId, 'campaigns'), orderBy('updatedAt', 'desc'))
    return onSnapshot(campaignQuery, snapshot => { setCampaigns(snapshot.docs.map(item => ({ id:item.id,...item.data() } as Campaign))); setLoading(false) }, () => { setError('Kempen tidak dapat dimuatkan.'); setLoading(false) })
  }, [profile?.orgId])

  const totalBudget = useMemo(() => campaigns.reduce((sum,item)=>sum+Number(item.budget||0),0),[campaigns])
  const totalSpent = useMemo(() => campaigns.reduce((sum,item)=>sum+Number(item.spent||0),0),[campaigns])

  function closeForm() {
    setShowForm(false)
    setForm(emptyCampaign)
    setSourceForForm(undefined)
  }

  async function saveCampaign(event: FormEvent) {
    event.preventDefault()
    if (!db || !profile || saving) return
    const firestore = db
    const budget = Number(form.budget)
    if (!form.name.trim() || !Number.isFinite(budget) || budget < 0) {
      setError('Masukkan nama kempen dan bajet yang sah.')
      return
    }

    setSaving(true)
    setError('')
    const campaignsRef = collection(firestore, 'tenants', profile.orgId, 'campaigns')
    const campaign = {
      ...form,
      name: form.name.trim(),
      budget,
      spent: 0,
      status: 'Draf',
      tenantId: profile.orgId,
      createdBy: profile.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }
    try {
      if (sourceForForm) {
        const sourceRef = doc(firestore, 'tenants', profile.orgId, 'contentDrafts', sourceForForm.id)
        const campaignRef = doc(campaignsRef)
        await runTransaction(firestore, async transaction => {
          const content = (await transaction.get(sourceRef)).data()
          if (content?.status !== 'Diluluskan' || content.copy !== sourceForForm.copy) {
            throw new Error('source-changed')
          }
          transaction.set(campaignRef, {
            ...campaign,
            sourceContentId: sourceForForm.id,
            copy: sourceForForm.copy,
          })
        })
      } else {
        await addDoc(campaignsRef, campaign)
      }
      closeForm()
    } catch (failure) {
      setError(failure instanceof Error && failure.message === 'source-changed'
        ? 'Kandungan telah berubah atau kelulusannya ditarik balik. Pilih semula dari Content Studio.'
        : 'Kempen gagal disimpan. Semak kebenaran akses dan cuba lagi.')
    } finally {
      setSaving(false)
    }
  }

  async function changeStatus(campaign: Campaign, status: string){if(!db||!profile)return;try{await updateDoc(doc(db,'tenants',profile.orgId,'campaigns',campaign.id),{status,updatedAt:serverTimestamp()})}catch{setError('Status kempen gagal dikemas kini.')}}

  return <section className="workspace-module"><div className="module-header"><div><p className="eyebrow">PERTUMBUHAN & PEMASARAN</p><h1>Marketing Campaigns</h1><p>Rancang kempen, kawal bajet dan hubungkan hasil kepada pipeline jualan.</p></div><button className="primary" disabled={saving} onClick={() => showForm ? closeForm() : setShowForm(true)}>+ Cipta kempen</button></div>
    <div className="module-metrics"><article><span>Jumlah kempen</span><b>{campaigns.length}</b><small>{campaigns.filter(item=>item.status==='Aktif').length} sedang aktif</small></article><article><span>Bajet dirancang</span><b>{money.format(totalBudget)}</b><small>Semua kempen</small></article><article><span>Belanja direkodkan</span><b>{money.format(totalSpent)}</b><small>{totalBudget ? Math.round(totalSpent/totalBudget*100):0}% daripada bajet</small></article><article><span>Baki bajet</span><b>{money.format(Math.max(0,totalBudget-totalSpent))}</b><small>Kawalan perbelanjaan</small></article></div>
    {showForm&&<form className="data-form" onSubmit={saveCampaign}><div className="form-heading"><div><b>Kempen baharu</b><small>Kempen bermula sebagai draf dan tidak membelanjakan wang.</small></div><button type="button" disabled={saving} onClick={closeForm}>×</button></div><div className="form-grid"><label>Nama kempen<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Saluran<select value={form.channel} onChange={e=>setForm({...form,channel:e.target.value})}>{channels.map(item=><option key={item}>{item}</option>)}</select></label><label>Objektif<select value={form.objective} onChange={e=>setForm({...form,objective:e.target.value})}>{objectives.map(item=><option key={item}>{item}</option>)}</select></label><label>Bajet (RM)<input required type="number" min="0" value={form.budget} onChange={e=>setForm({...form,budget:e.target.value})}/></label><label>Pemilik kempen<input value={form.owner} onChange={e=>setForm({...form,owner:e.target.value})} placeholder="Nama staf / agensi"/></label></div>
    {sourceForForm && (
      <div className="generated-copy">
        <label htmlFor="campaign-source-copy">Copywriting dari Content Studio</label>
        <textarea id="campaign-source-copy" readOnly rows={7} value={sourceForForm.copy} />
      </div>
    )}
    <div className="form-actions"><button type="button" disabled={saving} onClick={closeForm}>Batal</button><button className="primary" disabled={saving}>{saving?'Menyimpan…':'Simpan sebagai draf'}</button></div></form>}
    {error&&<div className="form-alert error">{error}</div>}
    <div className="workspace-panel">{loading?<div className="empty-state">Memuatkan kempen…</div>:campaigns.length===0?<div className="empty-state"><b>Belum ada kempen</b><span>Cipta kempen pertama. Semua kempen baharu kekal draf sehingga diaktifkan.</span></div>:<div className="campaign-grid">{campaigns.map(c=><article key={c.id}><div className="campaign-top"><span>{c.channel}</span><select value={c.status} onChange={e=>changeStatus(c,e.target.value)}><option>Draf</option><option>Aktif</option><option>Dijeda</option><option>Selesai</option></select></div><h3>{c.name}</h3><p>Objektif: {c.objective}</p>{c.copy && <details><summary>Copywriting dari Content Studio</summary><p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{c.copy}</p></details>}<div className="budget-line"><span><small>Bajet</small><b>{money.format(Number(c.budget||0))}</b></span><span><small>Belanja</small><b>{money.format(Number(c.spent||0))}</b></span></div><div className="progress"><i style={{width:`${c.budget?Math.min(100,(c.spent/c.budget)*100):0}%`}}/></div><small>Pemilik: {c.owner||'Belum ditugaskan'}</small></article>)}</div>}</div>
  </section>
}
