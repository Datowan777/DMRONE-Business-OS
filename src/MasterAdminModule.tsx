import { useEffect, useState } from 'react'
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore'
import type { UserProfile } from './auth'
import { db } from './firebase'

type Member = {
  id: string
  userId: string
  role: string
  status: string
}

const maxRows = 100
const roleLabels: Record<string, string> = {
  super_admin: 'Super Admin',
  org_admin: 'Pentadbir organisasi',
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
                      <td>{roleLabels[member.role] ?? 'Peranan tidak dikenali'}</td>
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
