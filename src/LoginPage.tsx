import { useState, type FormEvent } from 'react'
import { useAuth } from './auth'

function readableError(error: unknown) {
  const message = error instanceof Error ? error.message : ''
  if (message.includes('invalid-credential')) return 'E-mel atau kata laluan tidak tepat.'
  if (message.includes('too-many-requests')) return 'Terlalu banyak cubaan. Sila tunggu sebentar.'
  if (message.includes('invalid-email')) return 'Format e-mel tidak sah.'
  return 'Log masuk gagal. Sila semak maklumat dan cuba lagi.'
}

export default function LoginPage() {
  const { login, resetPassword, error: accessError } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true); setError(''); setMessage('')
    try { await login(email, password) }
    catch (err) { setError(readableError(err)) }
    finally { setBusy(false) }
  }

  async function reset() {
    if (!email.trim()) { setError('Masukkan e-mel dahulu untuk menetapkan semula kata laluan.'); return }
    setBusy(true); setError(''); setMessage('')
    try { await resetPassword(email); setMessage('Pautan tetapan semula telah dihantar ke e-mel anda.') }
    catch (err) { setError(readableError(err)) }
    finally { setBusy(false) }
  }

  return <main className="login-page">
    <section className="login-brand">
      <div className="login-logo"><span>DMR</span>ONE<small>BUSINESS OS</small></div>
      <div className="login-copy">
        <p className="eyebrow">SATU EKOSISTEM. SEMUA BISNES TERHUBUNG.</p>
        <h1>Urus pemasaran, jualan dan operasi dalam satu pusat kawalan.</h1>
        <p>Platform digital DMR Telco untuk membantu usahawan berkembang dengan sistem yang tersusun, boleh diukur dan selamat.</p>
      </div>
      <div className="login-features"><span>Marketing & CRM</span><span>Commerce & POS</span><span>Finance & HR</span><span>YARCare Connect</span></div>
    </section>
    <section className="login-form-wrap">
      <form className="login-form" onSubmit={submit}>
        <p className="eyebrow">PORTAL SELAMAT DMR ONE</p>
        <h2>Selamat kembali</h2>
        <p>Gunakan akaun yang telah diluluskan oleh pentadbir organisasi.</p>
        <label>E-mel<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="nama@syarikat.com" required /></label>
        <label>Kata laluan<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Masukkan kata laluan" required /></label>
        {(error || accessError) && <div className="form-alert error">{error || accessError}</div>}
        {message && <div className="form-alert success">{message}</div>}
        <button className="login-submit" disabled={busy}>{busy ? 'Memproses…' : 'Log masuk'}</button>
        <button className="forgot" type="button" onClick={reset} disabled={busy}>Lupa kata laluan?</button>
        <small className="login-security">Dilindungi oleh Firebase Authentication dan kawalan akses berasaskan peranan.</small>
      </form>
    </section>
  </main>
}
