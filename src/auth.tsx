import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db, firebaseReady } from './firebase'
import type { ModuleKey } from './data'
import { pilotTenant } from './telco'

export type Role = 'super_admin' | 'org_admin' | 'marketing' | 'sales' | 'finance' | 'hr' | 'yarcare' | 'auditor'

export type UserProfile = {
  uid: string
  displayName: string
  email: string
  orgId: string
  organizationName: string
  role: Role
  active: boolean
}

type PlatformUser = {
  id: string
  displayName: string
  email: string
  defaultTenantId: string
  status: 'active' | 'inactive'
}

type TenantMembership = {
  userId: string
  tenantId: string
  tenantName: string
  role: Role
  status: 'active' | 'inactive'
  companyIds: string[]
  branchIds: string[]
}

const roleModules: Record<Role, ModuleKey[]> = {
  super_admin: ['admin', 'command', 'marketing', 'crm', 'studio', 'commerce', 'finance', 'people', 'yarcare'],
  org_admin: ['command', 'marketing', 'crm', 'studio', 'commerce', 'finance', 'people', 'yarcare'],
  marketing: ['command', 'marketing', 'crm', 'studio'],
  sales: ['command', 'crm', 'commerce'],
  finance: ['command', 'commerce', 'finance'],
  hr: ['command', 'people'],
  yarcare: ['command', 'yarcare'],
  auditor: ['command', 'finance', 'yarcare'],
}

type AuthState = {
  user: User | null
  profile: UserProfile | null
  loading: boolean
  error: string
  demoMode: boolean
  allowedModules: ModuleKey[]
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

const demoProfile: UserProfile = {
  uid: 'demo',
  displayName: 'Muhamad Riduwan',
  email: 'demo@dmrone.my',
  orgId: 'dmr-telco',
  organizationName: 'DMR Telco Sdn. Bhd.',
  role: 'super_admin',
  active: true,
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(firebaseReady ? null : demoProfile)
  const [loading, setLoading] = useState(firebaseReady)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!auth || !db) return
    const firestore = db
    return onAuthStateChanged(auth, async currentUser => {
      setLoading(true)
      setError('')
      setUser(currentUser)
      if (!currentUser) {
        setProfile(null)
        setLoading(false)
        return
      }
      try {
        const userSnapshot = await getDoc(doc(firestore, 'platform_users', currentUser.uid))
        if (!userSnapshot.exists()) {
          setProfile(null)
          setError('Akaun telah disahkan tetapi profil akses belum diluluskan oleh pentadbir.')
        } else {
          const platformUser = userSnapshot.data() as PlatformUser
          const membershipId = `${currentUser.uid}_${platformUser.defaultTenantId}`
          const membershipSnapshot = await getDoc(doc(firestore, 'tenant_memberships', membershipId))
          if (!membershipSnapshot.exists()) {
            setProfile(null)
            setError('Profil organisasi belum diberikan kepada akaun ini.')
          } else {
            const membership = membershipSnapshot.data() as TenantMembership
            const active = platformUser.status === 'active' && membership.status === 'active'
            setProfile({
              uid: currentUser.uid,
              displayName: platformUser.displayName,
              email: platformUser.email,
              orgId: membership.tenantId,
              organizationName: membership.tenantName,
              role: membership.role,
              active,
            })
            if (!active) setError('Akaun ini telah dinyahaktifkan. Hubungi pentadbir DMR ONE.')
          }
        }
      } catch {
        setProfile(null)
        setError('Profil akses tidak dapat dibaca. Sila cuba lagi atau hubungi pentadbir.')
      } finally {
        setLoading(false)
      }
    })
  }, [])

  const value = useMemo<AuthState>(() => ({
    user,
    profile,
    loading,
    error,
    demoMode: !firebaseReady,
    allowedModules: profile?.active
      ? profile.role === 'sales' && profile.orgId === pilotTenant
        ? ['command', 'marketing', 'crm', 'commerce']
        : roleModules[profile.role]
      : [],
    login: async (email, password) => {
      if (!auth) return
      setError('')
      await signInWithEmailAndPassword(auth, email.trim(), password)
    },
    logout: async () => { if (auth) await signOut(auth) },
    resetPassword: async email => {
      if (!auth) return
      await sendPasswordResetEmail(auth, email.trim())
    },
  }), [user, profile, loading, error])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
