import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { addDoc, collection, onSnapshot, orderBy, query, serverTimestamp, updateDoc, doc } from 'firebase/firestore'
import { db } from './firebase'
import { useAuth } from './auth'

type Campaign = { id: string; name: string; channel: string; objective: string; budget: number; spent: number; status: string; owner: string }
const channels = ['Facebook & Instagram', 'TikTok', 'Google Ads', 'WhatsApp', 'E-mel', 'Pelbagai saluran']
const objectives = ['Prospek', 'Jualan', 'WhatsApp', 'Kesedaran jenama', 'Trafik laman']
const emptyCampaign = { name: '', channel: 'Facebook & Instagram', objective: 'Prospek', budget: '', owner: '' }
const money = new Intl.NumberFormat('ms-MY', { style: 'currency', currency: 'MYR', maximumFractionDigits: 0 })

export default function MarketingModule() {
  const { profile } = useAuth()
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [form, setForm] = useState(emptyCampaign)
  const [showForm, setShowForm] = useState(false)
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

  async function saveCampaign(event: FormEvent) {
    event.preventDefault(); if(!db||!profile)return
    setSaving(true);setError('')
    try { await addDoc(collection(db,'tenants',profile.orgId,'campaigns'),{...form,budget:Number(form.budget||0),spent:0,status:'Draf',tenantId:profile.orgId,createdBy:profile.uid,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});setForm(emptyCampaign);setShowForm(false) }
    catch { setError('Kempen gagal disimpan. Semak kebenaran akses.') }
    finally { setSaving(false) }
  }

  async function changeStatus(campaign: Campaign, status: string){if(!db||!profile)return;try{await updateDoc(doc(db,'tenants',profile.orgId,'campaigns',campaign.id),{status,updatedAt:serverTimestamp()})}catch{setError('Status kempen gagal dikemas kini.')}}

  return <section className="workspace-module"><div className="module-header"><div><p className="eyebrow">PERTUMBUHAN & PEMASARAN</p><h1>Marketing Campaigns</h1><p>Rancang kempen, kawal bajet dan hubungkan hasil kepada pipeline jualan.</p></div><button className="primary" onClick={()=>setShowForm(!showForm)}>+ Cipta kempen</button></div>
    <div className="module-metrics"><article><span>Jumlah kempen</span><b>{campaigns.length}</b><small>{campaigns.filter(item=>item.status==='Aktif').length} sedang aktif</small></article><article><span>Bajet dirancang</span><b>{money.format(totalBudget)}</b><small>Semua kempen</small></article><article><span>Belanja direkodkan</span><b>{money.format(totalSpent)}</b><small>{totalBudget ? Math.round(totalSpent/totalBudget*100):0}% daripada bajet</small></article><article><span>Baki bajet</span><b>{money.format(Math.max(0,totalBudget-totalSpent))}</b><small>Kawalan perbelanjaan</small></article></div>
    {showForm&&<form className="data-form" onSubmit={saveCampaign}><div className="form-heading"><div><b>Kempen baharu</b><small>Kempen bermula sebagai draf dan tidak membelanjakan wang.</small></div><button type="button" onClick={()=>setShowForm(false)}>×</button></div><div className="form-grid"><label>Nama kempen<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Saluran<select value={form.channel} onChange={e=>setForm({...form,channel:e.target.value})}>{channels.map(item=><option key={item}>{item}</option>)}</select></label><label>Objektif<select value={form.objective} onChange={e=>setForm({...form,objective:e.target.value})}>{objectives.map(item=><option key={item}>{item}</option>)}</select></label><label>Bajet (RM)<input required type="number" min="0" value={form.budget} onChange={e=>setForm({...form,budget:e.target.value})}/></label><label>Pemilik kempen<input value={form.owner} onChange={e=>setForm({...form,owner:e.target.value})} placeholder="Nama staf / agensi"/></label></div><div className="form-actions"><button type="button" onClick={()=>setShowForm(false)}>Batal</button><button className="primary" disabled={saving}>{saving?'Menyimpan…':'Simpan sebagai draf'}</button></div></form>}
    {error&&<div className="form-alert error">{error}</div>}
    <div className="workspace-panel">{loading?<div className="empty-state">Memuatkan kempen…</div>:campaigns.length===0?<div className="empty-state"><b>Belum ada kempen</b><span>Cipta kempen pertama. Semua kempen baharu kekal draf sehingga diaktifkan.</span></div>:<div className="campaign-grid">{campaigns.map(c=><article key={c.id}><div className="campaign-top"><span>{c.channel}</span><select value={c.status} onChange={e=>changeStatus(c,e.target.value)}><option>Draf</option><option>Aktif</option><option>Dijeda</option><option>Selesai</option></select></div><h3>{c.name}</h3><p>Objektif: {c.objective}</p><div className="budget-line"><span><small>Bajet</small><b>{money.format(Number(c.budget||0))}</b></span><span><small>Belanja</small><b>{money.format(Number(c.spent||0))}</b></span></div><div className="progress"><i style={{width:`${c.budget?Math.min(100,(c.spent/c.budget)*100):0}%`}}/></div><small>Pemilik: {c.owner||'Belum ditugaskan'}</small></article>)}</div>}</div>
  </section>
}
