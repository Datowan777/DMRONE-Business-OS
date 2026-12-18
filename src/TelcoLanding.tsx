import { useState, type FormEvent } from 'react'
import { db } from './firebase'
import { pilotLabel, products, registerProspect, type Referral } from './telco'

export default function TelcoLanding({ referral }: { referral: Referral | null }) {
  const [status, setStatus] = useState('')
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!db || !referral || saving || done) return
    const form = new FormData(event.currentTarget)
    setSaving(true)
    setStatus('')
    try {
      await registerProspect(db, referral, {
        name: String(form.get('name')), phone: String(form.get('phone')),
        product: String(form.get('product')), consent: form.get('consent') === 'on',
      })
      setDone(true)
    } catch (error) {
      setStatus(error instanceof Error && error.message.startsWith('Semak nama')
        ? error.message : 'Pendaftaran gagal. Nombor ini mungkin sudah didaftarkan atau pautan ejen tidak sah.')
    } finally {
      setSaving(false)
    }
  }

  return <main className="pilot-landing">
    <div className="brand"><span>DMR</span><b>ONE</b><small>DMR TELCO</small></div>
    <h1>Daftar minat pelan telco</h1>
    <p>{pilotLabel}. Gunakan maklumat simulasi sahaja.</p>
    {!db || !referral ? <p role="alert">Pautan ejen tidak sah. Dapatkan pautan daripada ejen anda.</p>
      : done ? <p role="status">Pendaftaran berjaya. Maklumat telah dihantar kepada ejen.</p>
      : <form className="data-form" onSubmit={submit}>
        <label>Nama penuh<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
        <label>Nombor telefon<input name="phone" type="tel" required maxLength={24} autoComplete="tel" placeholder="01X-XXXXXXX" /></label>
        <label>Produk diminati<select name="product" required>{products.map(product => <option key={product}>{product}</option>)}</select></label>
        <label>Kod rujukan ejen<input value={referral.code} readOnly /></label>
        <label className="pilot-consent"><input name="consent" type="checkbox" required /> Saya bersetuju maklumat ini dihantar kepada ejen untuk dihubungi mengenai produk pilihan.</label>
        {status && <p role="alert">{status}</p>}
        <button className="primary" disabled={saving}>{saving ? 'Menghantar…' : 'Daftar minat'}</button>
      </form>}
  </main>
}
