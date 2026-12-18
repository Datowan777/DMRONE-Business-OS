import { useEffect, useState } from 'react'
import { collection, doc, getDocFromServer, onSnapshot, query, where } from 'firebase/firestore'
import QRCode from 'qrcode'
import { db } from './firebase'

export const telcoStudioUat =
  import.meta.env.VITE_FIREBASE_PROJECT_ID === 'dmrone-business-os-development'

type StudioAsset = {
  id: string
  title: string
  product: string
  copy: string
}

function readAsset(id: string, values: Record<string, unknown>): StudioAsset {
  return { id, title: String(values.title ?? ''), product: String(values.product ?? ''), copy: String(values.copy ?? '') }
}

function wrapText(context: CanvasRenderingContext2D, value: string, width: number, maxLines: number) {
  const lines: string[] = []
  let line = ''
  for (const word of value.trim().split(/\s+/)) {
    const next = line ? line + ' ' + word : word
    if (context.measureText(next).width <= width) {
      line = next
      continue
    }
    if (line) lines.push(line)
    line = ''
    for (const char of word) {
      if (context.measureText(line + char).width > width) { lines.push(line); line = '' }
      line += char
    }
  }
  if (line) lines.push(line)
  const shown = lines.slice(0, maxLines)
  if (lines.length > maxLines) {
    let last = shown[maxLines - 1]
    while (context.measureText(last + '…').width > width) last = last.slice(0, -1)
    shown[maxLines - 1] = last + '…'
  }
  return shown
}

async function buildPoster(asset: StudioAsset, link: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1280
  const context = canvas.getContext('2d')
  if (!context) throw Error('Poster tidak dapat dijana.')
  const qr = document.createElement('canvas')
  await QRCode.toCanvas(qr, link, { width: 420, margin: 4, errorCorrectionLevel: 'M' })

  context.fillStyle = '#0c2e25'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#77e2b0'
  context.font = '700 40px system-ui'
  context.fillText('DMR TELCO', 88, 130)
  context.fillStyle = '#fff'
  context.font = '700 68px system-ui'
  wrapText(context, asset.title, 904, 3).forEach((line, index) => context.fillText(line, 88, 260 + index * 77))
  context.font = '500 40px system-ui'
  wrapText(context, asset.product, 904, 2).forEach((line, index) => context.fillText(line, 88, 535 + index * 49))
  context.textAlign = 'center'
  context.font = '600 33px system-ui'
  context.fillText('Imbas untuk daftar minat', 540, 705)
  context.drawImage(qr, 330, 745)
  context.fillStyle = '#b7d7ca'
  context.font = '500 27px system-ui'
  context.fillText('UAT · Bahan simulasi', 540, 1228)
  return canvas.toDataURL('image/png')
}

export default function TelcoStudioAssets({ tenant, link }: { tenant: string; link: string }) {
  const [assets, setAssets] = useState<StudioAsset[]>([])
  const [selected, setSelected] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [poster, setPoster] = useState<{ id: string; title: string; product: string; src: string } | null>(null)
  const asset = assets.find(item => item.id === selected)
  const visiblePoster = asset && poster?.id === asset.id && poster.title === asset.title
    && poster.product === asset.product ? poster : null

  useEffect(() => {
    if (!db) return
    const source = query(collection(db, 'tenants', tenant, 'contentDrafts'),
      where('status', '==', 'Diluluskan'), where('telcoShare', '==', true))
    return onSnapshot(source, snap => {
      setAssets(snap.docs.map(entry => readAsset(entry.id, entry.data())).sort((a, b) => a.title.localeCompare(b.title)))
      setLoaded(true)
    }, () => {
      setAssets([])
      setLoaded(true)
      setFailed(true)
      setMessage('Bahan kempen gagal dimuatkan. Semak akses organisasi.')
    })
  }, [tenant])

  async function run(action: 'preview' | 'download' | 'copy') {
    if (!db || !asset || busy) return
    setBusy(true)
    setFailed(false)
    setMessage('')
    try {
      const entry = await getDocFromServer(doc(db, 'tenants', tenant, 'contentDrafts', asset.id))
      if (entry.get('status') !== 'Diluluskan' || entry.get('telcoShare') !== true) throw Error('unavailable')
      const fresh = readAsset(entry.id, entry.data() ?? {})
      if (action === 'copy') {
        await navigator.clipboard.writeText(fresh.copy + '\n\nDaftar minat: ' + link)
        setMessage('Teks dan pautan ejen disalin.')
      } else {
        const src = await buildPoster(fresh, link)
        setPoster({ id: fresh.id, title: fresh.title, product: fresh.product, src })
        if (action === 'download') {
          const download = document.createElement('a')
          download.href = src
          download.download = 'poster-dmr-telco-uat.png'
          download.click()
        }
      }
    } catch {
      setPoster(null)
      setFailed(true)
      setMessage('Tindakan gagal. Semak sama ada bahan masih diluluskan dan cuba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="data-form pilot-campaign">
    <h2>Bahan kempen AI Content Studio</h2>
    {!loaded && <p role="status">Memuatkan bahan yang diluluskan…</p>}
    {loaded && !assets.length && <p>Tiada bahan diluluskan untuk ejen telco.</p>}
    {assets.length > 0 && <label>Bahan diluluskan<select value={asset?.id ?? ''} onChange={event => {
      setSelected(event.target.value)
      setPoster(null)
      setMessage('')
    }}>
      <option value="">Pilih bahan</option>
      {assets.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
    </select></label>}
    {asset && <>
      <label>Teks kempen dengan pautan ejen<textarea readOnly rows={7} value={asset.copy + '\n\nDaftar minat: ' + link} /></label>
      <div className="pilot-actions">
        <button type="button" disabled={busy} onClick={() => void run('copy')}>Salin teks dan pautan</button>
        <button type="button" disabled={busy} onClick={() => void run('preview')}>Pratonton poster</button>
        <button type="button" disabled={busy} onClick={() => void run('download')}>Muat turun poster PNG</button>
      </div>
    </>}
    {visiblePoster && <img src={visiblePoster.src} width={432} height={512} alt="Poster kempen dengan kod QR ejen" />}
    {message && <p role={failed ? 'alert' : 'status'}>{message}</p>}
  </section>
}
