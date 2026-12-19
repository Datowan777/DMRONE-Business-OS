import { useEffect, useState } from 'react'
import { onSnapshot } from 'firebase/firestore'
import { db } from './firebase'
import { buildPosHandoff } from './posHandoff'
import { formatCents, telcoCollection, type TelcoLead } from './telco'

export default function TelcoPosHandoff({ tenant }: { tenant: string }) {
  const [leads, setLeads] = useState<TelcoLead[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!db) return
    return onSnapshot(telcoCollection(db, tenant), result => {
      setLeads(result.docs.map(item => item.data() as TelcoLead))
      setFailed(false)
    }, () => { setLeads(null); setFailed(true) })
  }, [tenant])
  const handoff = buildPosHandoff(leads ?? [])
  function download() {
    const blob = new Blob([JSON.stringify(handoff, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'dmr-telco-pos-simulasi.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <section className="workspace-module">
    <div className="module-header"><div><h1>Commerce &amp; POS</h1>
      <p>Semak pemetaan transaksi Telco untuk penyambung POS UAT.</p></div></div>
    {failed && <p role="alert">Transaksi POS gagal dimuatkan.</p>}
    {!failed && !leads && <p role="status">Memuatkan transaksi…</p>}
    {leads && <div className="workspace-panel">
      <div className="workspace-toolbar"><strong>{handoff.transactions.length} transaksi simulasi</strong>
        <button type="button" className="primary" disabled={!handoff.transactions.length} onClick={download}>Eksport JSON POS</button></div>
      <div className="table-wrap"><table><thead><tr><th>Resit</th><th>Rujukan pelanggan</th><th>SKU</th><th>Status</th><th>Jumlah bersih</th></tr></thead>
        <tbody>{handoff.transactions.map(row => <tr key={row.sourceId}>
          <td>{row.sourceId}</td><td>{row.customerRef}</td><td>{row.sku}</td>
          <td>{row.status === 'voided' ? 'Dibatalkan' : 'Dibayar'}</td><td>{formatCents(row.netSen)}</td>
        </tr>)}</tbody></table></div>
      {!handoff.transactions.length && <p>Tiada transaksi yang layak dieksport.</p>}
    </div>}
  </section>
}
