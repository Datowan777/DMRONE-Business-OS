import type { TelcoLead } from './telco'

const skuByProduct = new Map([
  ['Pelan mudah alih', 'DMR-TELCO-MOBILE'],
  ['Internet rumah', 'DMR-TELCO-HOME'],
  ['Internet perniagaan', 'DMR-TELCO-BUSINESS'],
])

export function buildPosHandoff(leads: readonly TelcoLead[]) {
  const transactions = new Map()
  for (const lead of leads) {
    const { receipt, invoice, quote, cancellation } = lead
    const sku = skuByProduct.get(lead.product)
    if (!receipt?.id || !invoice?.id || !quote || !sku || !Number.isSafeInteger(quote.cents)
      || quote.cents <= 0 || (lead.stage !== 'paid' && !cancellation)) continue
    const row = {
      sourceId: receipt.id,
      invoiceId: invoice.id,
      customerRef: lead.caseId,
      sku,
      product: lead.product,
      quantity: 1,
      grossSen: quote.cents,
      netSen: cancellation ? 0 : quote.cents,
      status: cancellation ? 'voided' : 'paid',
      paidAt: receipt.at.toDate().toISOString(),
      voidedAt: cancellation?.at.toDate().toISOString() ?? null,
    }
    const existing = transactions.get(receipt.id)
    if (!existing || cancellation) transactions.set(receipt.id, row)
  }
  return { schema: 'dmr-telco-pos-simulation-v1', currency: 'MYR', tenant: 'dmr-telco-uat',
    transactions: [...transactions.values()].sort((a, b) => a.sourceId.localeCompare(b.sourceId)) }
}
