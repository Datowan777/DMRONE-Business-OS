import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, test } from 'node:test'
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, query, runTransaction, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore'

const tenant = process.env.DMR_TELCO_TEST_TENANT ?? 'dmr-telco-uat'
const otherTenant = 'sim-organisasi-lain'
const phone = '601100000812'
const caseId = 'SIM-00000000-0000-4000-8000-000000000812'
const code = 'abcdef0123456789abcdef0123456789'
const users = { owner: 'sim-pemilik', agentA: 'sim-ejen-a', agentB: 'sim-ejen-b', finance: 'sim-finance', other: 'sim-luar' }
let env
const member = (db, uid, org = tenant) => doc(db, 'tenant_memberships', uid + '_' + org)
const lead = db => doc(db, 'tenants', tenant, 'telcoLeads', phone)
const company = (db, type, id) => doc(db, 'tenants', tenant, type, id)
const client = uid => env.authenticatedContext(uid, { email: uid + '@example.com', email_verified: true }).firestore()
const stamp = uid => ({ by: uid, at: serverTimestamp() })

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-dmrone-pilot',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  })
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore()
    for (const [uid, org] of [['sim-super', tenant], [users.other, otherTenant]]) {
      await setDoc(member(db, uid, org), { userId: uid, tenantId: org, role: 'super_admin', status: 'active' })
    }
  })
})
after(async () => { await env?.cleanup() })

test('jemputan dan akses Pemilik, dua Ejen Jualan, dan Finance', async () => {
  const superDb = client('sim-super')
  for (const [uid, role] of [[users.owner, 'org_admin'], [users.agentA, 'sales'], [users.agentB, 'sales'], [users.finance, 'finance']]) {
    const email = uid + '@example.com'
    const data = { tenantId: tenant, tenantName: 'DMR Telco (UAT)', email, role, status: 'pending', createdBy: 'sim-super', createdAt: serverTimestamp() }
    await assertSucceeds(setDoc(doc(superDb, 'team_invitations', uid), data))
    await assertFails(getDoc(doc(client(users.other), 'team_invitations', uid)))
    const unverified = env.authenticatedContext(uid, { email, email_verified: false }).firestore()
    await assertFails(getDoc(doc(unverified, 'team_invitations', uid)))
    const db = client(uid)
    const accept = () => runTransaction(db, async tx => {
      const invite = doc(db, 'team_invitations', uid)
      assert.equal((await tx.get(invite)).data().status, 'pending')
      const profile = doc(db, 'platform_users', uid)
      assert.equal((await tx.get(profile)).exists(), false)
      tx.set(profile, { id: uid, email, displayName: uid, defaultTenantId: tenant, status: 'active' })
      tx.set(member(db, uid), { userId: uid, tenantId: tenant, tenantName: data.tenantName, role, status: 'active', companyIds: [], branchIds: [], invitationId: uid })
      tx.update(invite, { status: 'accepted', acceptedBy: uid, acceptedAt: serverTimestamp() })
    })
    await assertSucceeds(accept())
    const entry = await getDoc(member(db, uid))
    assert.equal(entry.get('role'), role)
    await assert.rejects(accept)
  }
})

test('pendaftaran awam, penugasan kepada Ejen A, pendua dan pengasingan organisasi', async () => {
  const agentA = client(users.agentA)
  const agentB = client(users.agentB)
  const guest = env.unauthenticatedContext().firestore()
  await assertSucceeds(setDoc(company(agentA, 'telcoRefs', users.agentA), { code, createdAt: serverTimestamp() }))
  await assertFails(setDoc(company(agentB, 'telcoRefs', users.agentA), { code, createdAt: serverTimestamp() }))
  const create = { name: 'Pelanggan Simulasi 812', phone, caseId, product: 'Pelan mudah alih', consent: true, agentUid: users.agentA, referenceCode: code, stage: 'new', createdAt: serverTimestamp() }
  await assertFails(setDoc(lead(guest), { ...create, consent: false }))
  await assertFails(setDoc(lead(guest), { ...create, referenceCode: '00000000000000000000000000000000' }))
  await assertSucceeds(setDoc(lead(guest), create))
  await assertFails(setDoc(lead(guest), create))
  await assertFails(getDoc(lead(guest)))
  assert.equal((await assertSucceeds(getDoc(lead(agentA)))).get('agentUid'), users.agentA)
  await assertFails(getDoc(lead(agentB)))
  await assertFails(getDoc(lead(client(users.other))))
  await assertFails(getDocs(collection(agentA, 'tenants', tenant, 'telcoLeads')))
  const own = (db, uid) => getDocs(query(collection(db, 'tenants', tenant, 'telcoLeads'), where('agentUid', '==', uid)))
  assert.equal((await own(agentA, users.agentA)).size, 1)
  assert.equal((await own(agentB, users.agentB)).size, 0)
  await assertFails(updateDoc(lead(agentB), { stage: 'contacted' }))
})

test('sebut harga, invois, gagal, pengesahan serentak, dan pelarasan komisen', async () => {
  const sales = client(users.agentA)
  const finance = client(users.finance)
  const owner = client(users.owner)
  const setting = db => company(db, 'telcoSettings', 'commission')
  await assertFails(setDoc(setting(finance), { changedBy: users.finance, changedAt: serverTimestamp(), rateBps: 1250 }))
  await assertSucceeds(setDoc(setting(owner), { changedBy: users.owner, changedAt: serverTimestamp(), rateBps: 1250 }))
  await assertSucceeds(updateDoc(lead(sales), { stage: 'contacted', }).then(() => updateDoc(lead(sales), { followUp: 'Hubungi esok' })))
  await assertSucceeds(updateDoc(lead(sales), { stage: 'quoted', quote: { ...stamp(users.agentA), id: 'Q-' + caseId, cents: 8055 } }))
  await assertSucceeds(updateDoc(lead(sales), { stage: 'awaiting', invoice: { ...stamp(users.agentA), id: 'INV-' + caseId } }))
  await assertSucceeds(updateDoc(lead(finance), { failure: stamp(users.finance) }))
  const failed = (await getDoc(lead(finance))).data()
  assert.equal(failed.stage, 'awaiting')
  assert.equal(failed.receipt, undefined)
  const payment = { stage: 'paid', receipt: { ...stamp(users.finance), id: 'RES-' + caseId }, rateBps: 1250, commissionCents: 1006 }
  await assertFails(updateDoc(lead(sales), { ...payment, receipt: { ...payment.receipt, by: users.agentA } }))
  await assertFails(updateDoc(lead(finance), { ...payment, commissionCents: 9999 }))
  const confirm = () => runTransaction(finance, async tx => {
    if ((await tx.get(lead(finance))).get('receipt')) return 'already'
    tx.update(lead(finance), payment)
    return 'confirmed'
  }).catch(async error => {
    if ((await getDoc(lead(finance))).get('receipt')) return 'already'
    throw error
  })
  assert.deepEqual((await Promise.all([confirm(), confirm()])).sort(), ['already', 'confirmed'])
  assert.equal(await confirm(), 'already')
  const paid = (await getDoc(lead(finance))).data()
  assert.equal(paid.stage, 'paid')
  assert.equal(paid.receipt.id, 'RES-' + caseId)
  assert.equal(paid.commissionCents, 1006)
  await assertSucceeds(updateDoc(lead(finance), { approval: stamp(users.finance) }))
  await assertSucceeds(updateDoc(lead(finance), { stage: 'lost', cancellation: { ...stamp(users.finance), reason: 'Pembatalan simulasi' } }))
  assert.equal(await confirm(), 'already')
  const cancelled = (await getDoc(lead(finance))).data()
  assert.equal(cancelled.stage, 'lost')
  assert.equal(cancelled.receipt.id, paid.receipt.id)
  assert.ok(cancelled.approval.at)
  assert.equal(cancelled.cancellation.reason, 'Pembatalan simulasi')
  await assertFails(updateDoc(lead(finance), { approval: stamp(users.finance) }))
})

test('bahan Studio terhad kepada bahan yang diluluskan untuk ejen organisasi sendiri', async () => {
  const owner = client(users.owner)
  const sales = client(users.agentA)
  const outside = client(users.other)
  const studio = db => collection(db, 'tenants', tenant, 'contentDrafts')
  const asset = db => doc(studio(db), 'sim-poster-diluluskan')
  const base = { tenantId: tenant, title: 'Pelan mudah alih ujian', product: 'DMR Telco', copy: 'Daftar minat.', status: 'Draf' }
  await assertFails(setDoc(asset(owner), { ...base, telcoShare: true }))
  await assertSucceeds(setDoc(asset(owner), base))
  await assertFails(getDoc(asset(sales)))
  await assertSucceeds(updateDoc(asset(owner), { status: 'Diluluskan' }))
  await assertFails(getDoc(asset(sales)))
  await assertSucceeds(updateDoc(asset(owner), { telcoShare: true }))
  const shared = query(studio(sales), where('status', '==', 'Diluluskan'), where('telcoShare', '==', true))
  assert.equal((await assertSucceeds(getDocs(shared))).size, 1)
  await assertFails(getDocs(studio(sales)))
  await assertFails(getDoc(asset(outside)))
  await assertFails(updateDoc(asset(sales), { copy: 'Teks diubah' }))
  await assertFails(updateDoc(asset(owner), { status: 'Arkib' }))
  await assertSucceeds(updateDoc(asset(owner), { status: 'Arkib', telcoShare: false }))
  await assertFails(getDoc(asset(sales)))
  assert.equal((await assertSucceeds(getDocs(shared))).size, 0)
})
