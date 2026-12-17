import { useEffect, useState, type FormEvent } from 'react'
import { addDoc, collection, doc, limit, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore'
import type { UserProfile } from './auth'
import { db } from './firebase'
import { teamRoles, inviteRoles, isTeamRole, isInviteRole, type InviteRole } from './teamRoles'

type Member = {
  id: string
  userId: string
  role: string
  status: string
}

const maxRows = 100
const roleLabels: Record<string, string> = {
  super_admin: 'Super Admin',
  org_admin: 'Pemilik',
  marketing: 'Pemasaran',
  sales: 'Jualan',
  finance: 'Kewangan',
  hr: 'Sumber manusia',
  yarcare: 'YARCare',
  auditor: 'Juruaudit',
}

export default function MasterAdminModule({ profile }: { profile: UserProfile }) {
  const [members, setMembers] = useState<Member[] | null>(null)
  const [error, setError] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<InviteRole>('sales')
  const [link, setLink] = useState('')
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [failure, setFailure] = useState(false)

  async function createInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!db || pending || !email.trim()) return
    setPending(true)
    setFeedback('')
    setLink('')
    try {
      const invitation = await addDoc(collection(db, 'team_invitations'), {
        tenantId: profile.orgId, tenantName: profile.organizationName,
        email: email.trim().toLowerCase(), role, status: 'pending',
        createdAt: serverTimestamp(), createdBy: profile.uid,
      })
      setLink(window.location.origin + '/#jemputan=' + invitation.id)
      setEmail('')
      setFailure(false)
      setFeedback('Jemputan tersedia selama 7 hari. Kongsi pautan dengan penerima.')
    } catch {
      setFailure(true)
      setFeedback('Jemputan gagal disediakan. Semak kebenaran akses dan cuba lagi.')
    } finally {
      setPending(false)
    }
  }

  async function updateRole(member: Member, newRole: string) {
    if (!db || pending || !isTeamRole(newRole) || member.role === newRole) return
    setPending(true)
    setFeedback('')
    try {
      await updateDoc(doc(db, 'tenant_memberships', member.id), { role: newRole })
      setFailure(false)
      setFeedback('Peranan pengguna dikemas kini.')
    } catch {
      setFailure(true)
      setFeedback('Peranan gagal diubah. Semak kebenaran akses.')
    } finally {
      setPending(false)
    }
  }

  useEffect(() => {
    if (!db) return
    const membershipQuery = query(
      collection(db, 'tenant_memberships'),
      where('tenantId', '==', profile.orgId),
      limit(maxRows + 1),
    )
    return onSnapshot(membershipQuery, snapshot => {
      setMembers(snapshot.docs.map(entry => {
        const data = entry.data()
        return { id: entry.id, userId: data.userId, role: data.role, status: data.status }
      }))
      setError(false)
    }, () => {
      setMembers(null)
      setError(true)
    })
  }, [profile.orgId])

  return (
    <section className="workspace-module">
      <div className="module-header">
        <div>
          <h1>Master Admin</h1>
          <p>{profile.organizationName} · Semakan akses pengguna</p>
        </div>
      </div>
      {db && (
        <form className="data-form" onSubmit={createInvite}>
          <div className="form-heading"><b>Jemput pengguna</b></div>
          <div className="form-grid">
            <label>E-mel penerima<input type="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} /></label>
            <label>Peranan<select value={role} onChange={event => {
              if (isInviteRole(event.target.value)) setRole(event.target.value)
            }}>{inviteRoles.map(value => <option key={value} value={value}>{roleLabels[value]}</option>)}</select></label>
          </div>
          <div className="form-actions"><button className="primary" disabled={pending}>Sediakan pautan jemputan</button></div>
          {link && <label>Pautan jemputan<input readOnly value={link} onFocus={event => event.target.select()} style={{ width: '100%' }} /></label>}
        </form>
      )}
      {feedback && <div className={failure ? 'form-alert error' : 'form-alert success'} role={failure ? 'alert' : 'status'}>{feedback}</div>}
      <div className="workspace-panel">
        {!db && <div className="empty-state">Senarai pengguna tersedia apabila Firebase disambungkan.</div>}
        {db && error && <div className="empty-state" role="alert">Senarai pengguna gagal dimuatkan. Semak akses organisasi.</div>}
        {db && !error && members === null && <div className="empty-state" role="status">Memuatkan pengguna…</div>}
        {members?.length === 0 && <div className="empty-state">Belum ada pengguna untuk organisasi ini.</div>}
        {members && members.length > 0 && (
          <>
            <div className="workspace-toolbar">
              <strong>Pengguna organisasi</strong>
              <small>{members.length > maxRows ? '100 rekod pertama' : members.length + ' rekod'}</small>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th scope="col">Pengguna</th><th scope="col">Peranan</th><th scope="col">Status</th></tr></thead>
                <tbody>
                  {members.slice(0, maxRows).map(member => (
                    <tr key={member.id}>
                      <td>{member.userId === profile.uid ? profile.displayName + ' (anda)' : member.userId}</td>
                      <td>{member.userId !== profile.uid && isTeamRole(member.role) ? (
                        <select aria-label={'Peranan pengguna ' + member.userId} value={member.role} disabled={pending}
                          onChange={event => void updateRole(member, event.target.value)}>
                          {teamRoles.map(value => <option key={value} value={value}>{roleLabels[value]}</option>)}
                        </select>
                      ) : roleLabels[member.role] ?? 'Peranan tidak dikenali'}</td>
                      <td>{member.status === 'active' ? 'Aktif' : member.status === 'inactive' ? 'Tidak aktif' : 'Tidak diketahui'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
