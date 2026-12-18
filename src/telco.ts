import { collection, doc, getDocFromServer, runTransaction, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore'
import type { UserProfile } from './auth'

const pilotTenants: Record<string, string> = {
  'dmrone-business-os-development': 'dmr-telco-uat',
  'dmrone-business-os-dev': 'dmr-telco',
}
export const pilotTenant = pilotTenants[import.meta.env.VITE_FIREBASE_PROJECT_ID] ?? null
export const pilotLabel = pilotTenant === 'dmr-telco-uat' ? 'UAT simulasi' : 'Perintis simulasi'
export const products = ['Pelan mudah alih', 'Internet rumah', 'Internet perniagaan'] as const
export const stages = {
  new: 'Baharu', contacted: 'Dihubungi', quoted: 'Sebut Harga',
  awaiting: 'Menunggu Bayaran', paid: 'Berjaya', lost: 'Tidak Berjaya',
} as const
export type Stage = keyof typeof stages
type RecordStamp = { by: string; at: { toDate(): Date } }
type DocumentStamp = RecordStamp & { id: string }
export type TelcoLead = {
  key: string
  caseId: string
  createdAt: { toDate(): Date }
  name: string
  phone: string
  product: string
  agentUid: string
  referenceCode: string
  stage: Stage
  quote?: DocumentStamp & { cents: number }
  invoice?: DocumentStamp
  followUp?: string
  failure?: RecordStamp
  receipt?: DocumentStamp
  commissionCents?: number
  rateBps?: number
  approval?: RecordStamp
  cancellation?: RecordStamp & { reason: string }
}
export type Referral = { tenant: string; agent: string; code: string }
export const defaultRateBps = 1000
export const telcoCollection = (db: Firestore, tenant: string) => collection(db, 'tenants', tenant, 'telcoLeads')
export const rateRef = (db: Firestore, tenant: string) => doc(db, 'tenants', tenant, 'telcoSettings', 'commission')
export const referralRef = (db: Firestore, tenant: string, agent: string) => doc(db, 'tenants', tenant, 'telcoRefs', agent)
export const adminRole = (role: string) => ['super_admin', 'org_admin'].includes(role)
export const financeRole = (role: string) => adminRole(role) || role === 'finance'
const money = new Intl.NumberFormat('ms-MY', { style: 'currency', currency: 'MYR' })
export const formatCents = (cents: number) => money.format(cents / 100)

export function parseReferral(search: URLSearchParams): Referral | null {
  const tenant = search.get('kempen') ?? ''
  const agent = search.get('ejen') ?? ''
  const code = search.get('ref') ?? ''
  return tenant === pilotTenant && /^[a-zA-Z0-9_-]{1,128}$/.test(agent)
    && /^[a-f0-9]{32}$/.test(code) ? { tenant, agent, code } : null
}

export function normalizePhone(input: string) {
  const digits = input.replace(/[\s()+.-]/g, '')
  const normalized = digits.startsWith('0') ? '60' + digits.slice(1) : digits
  return /^601[0-9]{8,9}$/.test(normalized) ? normalized : null
}

export function parseRinggit(input: string) {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(input)) return null
  const [ringgit, sen = ''] = input.split('.')
  const cents = Number(ringgit) * 100 + Number(sen.padEnd(2, '0'))
  return cents > 0 ? cents : null
}

export async function createReferral(db: Firestore, profile: UserProfile) {
  const ref = referralRef(db, profile.orgId, profile.uid)
  const code = await runTransaction(db, async tx => {
    const snapshot = await tx.get(ref)
    if (snapshot.exists()) return snapshot.get('code') as string
    const generated = crypto.randomUUID().replaceAll('-', '')
    tx.set(ref, { code: generated, createdAt: serverTimestamp() })
    return generated
  })
  const url = new URL(window.location.origin)
  url.search = new URLSearchParams({ kempen: profile.orgId, ejen: profile.uid, ref: code }).toString()
  return url.href
}

export async function registerProspect(db: Firestore, referral: Referral, input: {
  name: string; phone: string; product: string; consent: boolean
}) {
  const phone = normalizePhone(input.phone)
  const name = input.name.trim()
  if (!phone || name.length < 2 || name.length > 100 || !input.consent
    || !(products as readonly string[]).includes(input.product)) throw Error('Semak nama, nombor telefon, produk dan persetujuan.')
  await setDoc(doc(telcoCollection(db, referral.tenant), phone), {
    caseId: 'SIM-' + crypto.randomUUID(), phone, name, product: input.product, consent: true,
    agentUid: referral.agent, referenceCode: referral.code, stage: 'new', createdAt: serverTimestamp(),
  })
}

export type Action = 'contact' | 'followup' | 'quote' | 'invoice' | 'fail' | 'confirm' | 'cancel' | 'approve' | 'lose'

export async function updateSale(db: Firestore, profile: UserProfile, key: string, action: Action, value = '') {
  const ref = doc(telcoCollection(db, profile.orgId), key)
  return runTransaction(db, async tx => {
    const snapshot = await tx.get(ref)
    if (!snapshot.exists()) throw Error('Rekod ini tidak tersedia.')
    const lead = snapshot.data() as TelcoLead
    const stamp = { by: profile.uid, at: serverTimestamp() }
    if (action === 'contact' && lead.stage === 'new') {
      tx.update(ref, { stage: 'contacted' })
    } else if (action === 'followup' && ['new', 'contacted', 'quoted', 'awaiting'].includes(lead.stage)) {
      tx.update(ref, { followUp: value.trim() })
    } else if (action === 'quote' && lead.stage === 'contacted') {
      const cents = parseRinggit(value)
      if (!cents) throw Error('Masukkan amaun sebut harga yang sah.')
      tx.update(ref, { stage: 'quoted', quote: { ...stamp, id: 'Q-' + lead.caseId, cents } })
    } else if (action === 'invoice' && lead.stage === 'quoted') {
      tx.update(ref, { stage: 'awaiting', invoice: { ...stamp, id: 'INV-' + lead.caseId } })
    } else if (action === 'fail' && lead.stage === 'awaiting') {
      if (lead.failure) return 'Bayaran gagal sudah direkodkan.'
      tx.update(ref, { failure: stamp })
    } else if (action === 'confirm') {
      if (lead.receipt) return 'Bayaran ini sudah direkodkan. Tiada kutipan atau resit tambahan.'
      if (lead.stage !== 'awaiting' || !lead.invoice || !lead.quote) throw Error('Invois belum boleh disahkan.')
      const rate = await tx.get(rateRef(db, profile.orgId))
      const rateBps = rate.exists() ? rate.get('rateBps') as number : defaultRateBps
      tx.update(ref, {
        stage: 'paid', receipt: { ...stamp, id: 'RES-' + lead.caseId },
        rateBps, commissionCents: Math.floor(lead.quote.cents * rateBps / 10000),
      })
    } else if (action === 'cancel' && lead.stage === 'paid' && lead.receipt) {
      const reason = value.trim()
      if (!reason || reason.length > 250) throw Error('Masukkan sebab pembatalan.')
      tx.update(ref, { stage: 'lost', cancellation: { ...stamp, reason } })
    } else if (action === 'approve' && lead.stage === 'paid' && lead.receipt && !lead.approval) {
      tx.update(ref, { approval: stamp })
    } else if (action === 'lose' && ['new', 'contacted', 'quoted', 'awaiting'].includes(lead.stage)) {
      tx.update(ref, { stage: 'lost' })
    } else {
      throw Error('Tindakan tidak sah untuk status semasa.')
    }
    return 'Rekod dikemas kini.'
  }).catch(async (error: unknown) => {
    if (action === 'confirm' && financeRole(profile.role)) {
      // A concurrent writer can finalize the receipt before the rules evaluate this transaction.
      const current = await getDocFromServer(ref)
      if (current.get('receipt')) return 'Bayaran ini sudah direkodkan. Tiada kutipan atau resit tambahan.'
    }
    throw error
  })
}
