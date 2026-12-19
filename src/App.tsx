import TelcoPosHandoff from './TelcoPosHandoff'
import TelcoPilot, { TelcoCampaign } from './TelcoPilot'
import TelcoLanding from './TelcoLanding'
import { pilotTenant, parseReferral, adminRole, financeRole } from './telco'
import TeamInvitePage from './TeamInvitePage'
import MasterAdminModule from './MasterAdminModule'
import { useMemo, useState } from 'react'
import { firebaseReady } from './firebase'
import { activity, leads, modules, type ModuleKey } from './data'
import { useAuth } from './auth'
import LoginPage from './LoginPage'
import CRMModule from './CRMModule'
import MarketingModule, { type CampaignContentSource } from './MarketingModule'
import ContentStudioModule from './ContentStudioModule'

const money = new Intl.NumberFormat('ms-MY', { style: 'currency', currency: 'MYR', maximumFractionDigits: 0 })

function Icon({ name }: { name: string }) {
  const paths: Record<string, React.ReactNode> = {
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    arrow: <><path d="m9 18 6-6-6-6" /></>,
    spark: <><path d="m12 3 1.4 4.2L18 9l-4.6 1.8L12 15l-1.4-4.2L6 9l4.6-1.8L12 3Z" /><path d="m19 15 .7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7L19 15Z" /></>,
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

function Metric({ label, value, note, tone }: { label: string; value: string; note: string; tone: string }) {
  return <article className="metric">
    <div className={`metric-mark ${tone}`} />
    <span>{label}</span>
    <strong>{value}</strong>
    <small>{note}</small>
  </article>
}

function Dashboard() {
  const totalPipeline = useMemo(() => leads.reduce((sum, lead) => sum + lead.value, 0), [])
  return <>
    <section className="hero">
      <div>
        <p className="eyebrow">RABU, 16 DISEMBER 2026</p>
        <h1>Selamat malam, Datowan.</h1>
        <p>Ini nadi perniagaan anda—daripada prospek pertama hingga hasil diterima.</p>
      </div>
      <button className="primary"><Icon name="spark" /> Tanya DMR AI</button>
    </section>

    <section className="metrics">
      <Metric label="Hasil bulan ini" value="RM84,290" note="↑ 18.4% berbanding bulan lalu" tone="green" />
      <Metric label="Nilai pipeline" value={money.format(totalPipeline + 13800)} note="27 peluang sedang aktif" tone="gold" />
      <Metric label="Prospek baharu" value="186" note="↑ 34 daripada minggu lalu" tone="blue" />
      <Metric label="Kadar penukaran" value="21.8%" note="Sasaran 2027: 28%" tone="purple" />
    </section>

    <div className="content-grid">
      <section className="panel performance">
        <div className="panel-head"><div><span>Prestasi jualan</span><strong>RM84,290</strong></div><button>30 hari⌄</button></div>
        <div className="chart" aria-label="Carta prestasi jualan">
          {[42, 58, 51, 72, 63, 84, 78, 92, 88, 110, 105, 127].map((h, i) => <div key={i} className="bar-wrap"><div className="bar" style={{ height: `${h}px` }} /><small>{['J','F','M','A','M','J','J','O','S','O','N','D'][i]}</small></div>)}
        </div>
        <div className="channel-row"><span><i className="dot fb" />Meta Ads <b>RM34.2k</b></span><span><i className="dot wa" />WhatsApp <b>RM28.8k</b></span><span><i className="dot yc" />YARCare <b>RM21.3k</b></span></div>
      </section>

      <section className="panel attention">
        <div className="panel-title"><div><span>Perlu perhatian</span><small>Keutamaan hari ini</small></div><b>4</b></div>
        {[
          ['7 prospek belum disusuli', 'Lebih 24 jam', 'Susuli'],
          ['Kempen hampir capai bajet', 'Ramadan SME · 87%', 'Semak'],
          ['3 invois tertunggak', 'Jumlah RM4,780', 'Kutip'],
          ['2 permohonan subsidi', 'Menunggu semakan', 'Nilai'],
        ].map(([title, sub, action]) => <div className="attention-row" key={title}><div><strong>{title}</strong><small>{sub}</small></div><button>{action}</button></div>)}
      </section>
    </div>

    <section className="panel pipeline">
      <div className="panel-title"><div><span>Pipeline peluang</span><small>Prospek terkini merentas semua saluran</small></div><button className="link">Lihat semua <Icon name="arrow" /></button></div>
      <div className="table-wrap"><table><thead><tr><th>Usahawan / Syarikat</th><th>Sumber</th><th>Peringkat</th><th>Nilai</th><th>Pemilik</th></tr></thead><tbody>
        {leads.map(lead => <tr key={lead.name}><td><b>{lead.name}</b></td><td>{lead.source}</td><td><span className="stage">{lead.stage}</span></td><td>{money.format(lead.value)}</td><td>{lead.owner}</td></tr>)}
      </tbody></table></div>
    </section>

    <section className="panel activity">
      <div className="panel-title"><div><span>Aktiviti langsung</span><small>Pergerakan terkini seluruh organisasi</small></div><span className="live"><i /> LANGSUNG</span></div>
      <div className="activity-list">{activity.map(([title, desc, time]) => <div key={title}><span className="activity-icon">✓</span><p><b>{title}</b><small>{desc}</small></p><time>{time}</time></div>)}</div>
    </section>
  </>
}

function ModulePlaceholder({ active }: { active: ModuleKey }) {
  const module = modules.find(item => item.key === active)!
  const copy: Record<ModuleKey, string> = {
    admin: '', command: '', marketing: 'Rancang, terbit dan ukur kempen merentas Meta, TikTok dan Google.', crm: 'Satukan prospek, WhatsApp, tugasan susulan dan pipeline jualan.', studio: 'Jana copywriting, poster, video pendek dan variasi kempen menggunakan AI.', commerce: 'Urus POS, katalog, inventori, pesanan, vendor dan marketplace.', finance: 'Pantau invois, pembayaran, komisen, e-Invois dan prestasi kewangan.', people: 'Urus staf, kehadiran, tugasan, prestasi, cuti dan penggajian.', yarcare: 'Hubungkan usahawan layak kepada subsidi, program dan proses kelulusan YARCare.'
  }
  return <section className="module-page"><span className="module-badge">{module.short}</span><p className="eyebrow">DMR ONE MODULE</p><h1>{module.label}</h1><p>{copy[active]}</p><div className="coming"><Icon name="spark" /><div><b>Modul asas sudah dipetakan</b><span>Aliran kerja, kawalan akses dan integrasi API akan diaktifkan secara berfasa menuju pelancaran 2027.</span></div></div></section>
}

export default function App() {
  const { user, profile, loading, demoMode, allowedModules, logout } = useAuth()
  const [selectedModule, setActive] = useState<ModuleKey>('command')
  const [open, setOpen] = useState(false)
  const [campaignSource, setCampaignSource] = useState<{ uid: string; orgId: string; content: CampaignContentSource } | null>(null)
  const search = new URLSearchParams(window.location.search)
  if (pilotTenant && search.has('kempen')) return <TelcoLanding referral={parseReferral(search)} />
  if (loading) return <main className="auth-loading"><div className="loader" /><b>DMR ONE</b><span>Mengesahkan akses selamat…</span></main>
  const inviteId = new URLSearchParams(window.location.hash.slice(1)).get('jemputan')
  if (inviteId && /^[A-Za-z0-9]{20}$/.test(inviteId)) return <TeamInvitePage inviteId={inviteId} user={user} />
  if (!demoMode && (!user || !profile || !profile.active)) return <LoginPage />
  const active = allowedModules.includes(selectedModule) ? selectedModule : 'command'
  const usePilot = profile && profile.orgId === pilotTenant && ['super_admin', 'org_admin', 'sales', 'finance'].includes(profile.role)
  const view = active === 'finance' || (active === 'commerce' && profile?.role === 'finance')
    ? 'finance' : active === 'command' ? 'command' : 'crm'
  const currentSource = campaignSource && profile && campaignSource.uid === profile.uid && campaignSource.orgId === profile.orgId
    ? campaignSource.content
    : undefined

  function openCampaign(content: CampaignContentSource) {
    if (!profile || !allowedModules.includes('marketing')) return
    setCampaignSource({ uid: profile.uid, orgId: profile.orgId, content })
    setActive('marketing')
    setOpen(false)
  }

  const visibleModules = modules.filter(item => allowedModules.includes(item.key))
  const displayName = profile?.displayName || 'Pengguna DMR ONE'
  const initials = displayName.split(' ').slice(0, 2).map(word => word[0]).join('').toUpperCase()
  const roleLabel = profile?.role.replace('_', ' ').replace(/\b\w/g, value => value.toUpperCase()) || 'Demo'
  return <div className="app-shell">
    <aside className={open ? 'open' : ''}>
      <div className="brand"><span>DMR</span><b>ONE</b><small>BUSINESS OS</small></div>
      <nav>{visibleModules.map(item => <button key={item.key} className={active === item.key ? 'active' : ''} onClick={() => { setActive(item.key); setCampaignSource(null); setOpen(false) }}><i>{item.short}</i><span>{item.label}</span></button>)}</nav>
      <div className="system-status"><i className={firebaseReady ? 'online' : ''} /><div><b>{firebaseReady ? 'Sistem disambungkan' : 'Mod demonstrasi'}</b><small>{firebaseReady ? 'Firebase aktif' : 'Firebase belum dikonfigurasi'}</small></div></div>
      <div className="user"><span>{initials}</span><div><b>{displayName}</b><small>{roleLabel} · {profile?.organizationName}</small></div><button title="Log keluar" onClick={logout}>↗</button></div>
    </aside>
    {open && <button className="scrim" aria-label="Tutup menu" onClick={() => setOpen(false)} />}
    <main>
      <header><button className="menu" aria-label="Buka menu" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="menu" /></button><div className="search"><Icon name="search" /><input aria-label="Cari" placeholder="Cari prospek, invois, kempen..." /></div><button className="create"><Icon name="plus" /> Cipta baharu</button><button className="icon-btn"><Icon name="bell" /><i /></button></header>
      <div className="page">{active === 'admin' && profile?.role === 'super_admin' && profile.active ? <MasterAdminModule key={profile.uid + ':' + profile.orgId} profile={profile} /> : usePilot && active === 'commerce' && profile.orgId === 'dmr-telco-uat' && financeRole(profile.role)
          ? <TelcoPosHandoff key={profile.uid + ':' + profile.orgId} tenant={profile.orgId} />
          : usePilot && ['command', 'crm', 'finance', 'commerce'].includes(active)
          ? <TelcoPilot key={profile.uid + ':' + profile.orgId + ':' + view} profile={profile} view={view} />
          : usePilot && active === 'marketing' && (profile.role === 'sales' || (adminRole(profile.role) && !currentSource))
            ? <><TelcoCampaign key={profile.uid + ':' + profile.orgId} profile={profile} />{adminRole(profile.role) && <MarketingModule key={profile.orgId} />}</>
            : active === 'admin' || active === 'command' ? <Dashboard /> : active === 'crm' ? <CRMModule /> : active === 'marketing' ? <MarketingModule key={currentSource?.id ?? 'manual'} source={currentSource} /> : active === 'studio' ? <ContentStudioModule onCreateCampaign={openCampaign} /> : <ModulePlaceholder active={active} />}</div>
    </main>
  </div>
}
