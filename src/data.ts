export type ModuleKey = 'command' | 'marketing' | 'crm' | 'studio' | 'commerce' | 'finance' | 'people' | 'yarcare' | 'admin'

export const modules: Array<{ key: ModuleKey; label: string; short: string }> = [
  { key: 'command', label: 'Pusat Kawalan', short: 'PK' },
  { key: 'marketing', label: 'Marketing', short: 'MK' },
  { key: 'crm', label: 'CRM & Prospek', short: 'CR' },
  { key: 'studio', label: 'AI Content Studio', short: 'AI' },
  { key: 'commerce', label: 'Commerce & POS', short: 'CO' },
  { key: 'finance', label: 'Finance', short: 'FN' },
  { key: 'people', label: 'People & HR', short: 'HR' },
  { key: 'yarcare', label: 'YARCare Connect', short: 'YC' },
  { key: 'admin', label: 'Master Admin', short: 'MA' },
]

export const leads = [
  { name: 'Aina Frozen Food', source: 'Facebook Ads', stage: 'Demo dijadualkan', value: 1299, owner: 'Nadia' },
  { name: 'Zafran Auto Spa', source: 'WhatsApp', stage: 'Sebutharga dihantar', value: 3499, owner: 'Hakim' },
  { name: 'Dapur Kak Ana', source: 'YARCare', stage: 'Semakan subsidi', value: 599, owner: 'Aiman' },
  { name: 'Klinik Ihsan', source: 'Google Ads', stage: 'Prospek baharu', value: 4999, owner: 'Nadia' },
]

export const activity = [
  ['Kempen Ramadan SME', '12 prospek baharu', '8 min lalu'],
  ['Aina Frozen Food', 'Demo POS dijadualkan', '24 min lalu'],
  ['Finance', 'Invois DMR-2027-018 dibayar', '1 jam lalu'],
  ['AI Studio', '3 visual iklan dijana', '2 jam lalu'],
]
