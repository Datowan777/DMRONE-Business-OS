import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('deployment configs target the production build', async () => {
  const netlify = await readFile('netlify.toml', 'utf8')
  const firebase = JSON.parse(await readFile('firebase.json', 'utf8'))
  assert.match(netlify, /publish = "dist"/)
  assert.equal(firebase.hosting.public, 'dist')
})

test('environment file contains no committed secrets', async () => {
  const sample = await readFile('.env.example', 'utf8')
  for (const line of sample.trim().split('\n')) assert.match(line, /^[A-Z0-9_]+=$/)
})

test('tenant modules have scoped Firestore rules', async () => {
  const rules = await readFile('firestore.rules', 'utf8')
  assert.match(rules, /match \/leads\/\{leadId\}/)
  assert.match(rules, /match \/campaigns\/\{campaignId\}/)
  assert.match(rules, /match \/contentDrafts\/\{draftId\}/)
  assert.match(rules, /request\.resource\.data\.tenantId == tenantId/)
})
