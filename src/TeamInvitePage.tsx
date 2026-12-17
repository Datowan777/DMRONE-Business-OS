import { useState, type FormEvent } from 'react'
import { createUserWithEmailAndPassword, getIdToken, reload, sendEmailVerification, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth'
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore'
import { auth, db } from './firebase'
import { isInviteRole } from './teamRoles'

export default function TeamInvitePage({ inviteId, user }: { inviteId: string; user: User | null }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState(false)

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setMessage('')
    setProblem(false)
    try { await action() }
    catch {
      setProblem(true)
      setMessage(user
        ? 'Jemputan gagal diterima. Semak pengesahan e-mel, tempoh jemputan dan akaun yang digunakan.'
        : 'Akaun gagal dibuka. Semak e-mel dan kata laluan, atau log masuk jika akaun sudah wujud.')
    } finally { setBusy(false) }
  }

  function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!auth) return
    const firebaseAuth = auth
    void run(async () => {
      await signInWithEmailAndPassword(firebaseAuth, email.trim().toLowerCase(), password)
      setPassword('')
    })
  }

  function register() {
    if (!auth || !email.trim() || password.length < 8) {
      setProblem(true)
      setMessage('Masukkan e-mel jemputan dan kata laluan sekurang-kurangnya 8 aksara.')
      return
    }
    const firebaseAuth = auth
    void run(async () => {
      const credential = await createUserWithEmailAndPassword(firebaseAuth, email.trim().toLowerCase(), password)
      setPassword('')
      await sendEmailVerification(credential.user)
      setMessage('Pautan pengesahan telah dihantar ke e-mel anda.')
    })
  }

  async function acceptInvite() {
    if (!db || !user) return
    const firestore = db
    await reload(user)
    if (!user.emailVerified || !user.email) {
      setMessage('Sahkan alamat e-mel melalui peti masuk sebelum menerima jemputan.')
      return
    }
    await getIdToken(user, true)
    const verifiedEmail = user.email.toLowerCase()
    const ticketRef = doc(firestore, 'team_invitations', inviteId)
    const profileRef = doc(firestore, 'platform_users', user.uid)
    await runTransaction(firestore, async tx => {
      const ticket = (await tx.get(ticketRef)).data()
      const account = await tx.get(profileRef)
      if (!ticket || ticket.email !== verifiedEmail || ticket.status !== 'pending' || !isInviteRole(ticket.role)) {
        throw new Error('Jemputan tidak sah.')
      }
      if (account.exists() && account.data().defaultTenantId !== ticket.tenantId) {
        throw new Error('Akaun sudah dipautkan ke organisasi lain.')
      }
      const memberRef = doc(firestore, 'tenant_memberships', user.uid + '_' + ticket.tenantId)
      if (!account.exists()) {
        tx.set(profileRef, {
          id: user.uid, email: verifiedEmail, displayName: user.displayName || verifiedEmail,
          defaultTenantId: ticket.tenantId, status: 'active',
        })
      }
      tx.set(memberRef, {
        userId: user.uid, tenantId: ticket.tenantId, tenantName: ticket.tenantName,
        role: ticket.role, status: 'active', companyIds: [], branchIds: [], invitationId: inviteId,
      })
      tx.update(ticketRef, { status: 'accepted', acceptedBy: user.uid, acceptedAt: serverTimestamp() })
    })
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    window.location.reload()
  }

  return (
    <main className="login-page">
      <section className="login-brand">
        <div className="login-logo"><span>DMR</span>ONE<small>BUSINESS OS</small></div>
      </section>
      <section className="login-form-wrap">
        <form className="login-form" onSubmit={login}>
          <h2>Jemputan pasukan</h2>
          {user ? (
            <>
              <p>Log masuk sebagai {user.email}. Sahkan e-mel sebelum menerima jemputan.</p>
              <button className="login-submit" type="button" disabled={busy || !db} onClick={() => void run(acceptInvite)}>Terima jemputan</button>
              <button className="forgot" type="button" disabled={busy} onClick={() => void run(async () => {
                await sendEmailVerification(user)
                setMessage('Pautan pengesahan telah dihantar.')
              })}>Hantar e-mel pengesahan</button>
              <button className="forgot" type="button" disabled={busy} onClick={() => void run(async () => { if (auth) await signOut(auth) })}>Tukar akaun</button>
            </>
          ) : (
            <>
              <p>Gunakan alamat e-mel yang menerima jemputan.</p>
              <label>E-mel<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} /></label>
              <label>Kata laluan<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} /></label>
              <button className="login-submit" disabled={busy || !auth}>Log masuk</button>
              <button className="forgot" type="button" disabled={busy || !auth} onClick={register}>Daftar akaun baharu</button>
            </>
          )}
          {message && <div className={problem ? 'form-alert error' : 'form-alert success'} role={problem ? 'alert' : 'status'}>{message}</div>}
          <a href="/">Kembali ke DMR ONE</a>
        </form>
      </section>
    </main>
  )
}
