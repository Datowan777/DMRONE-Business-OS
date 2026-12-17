import { useEffect, useRef, useState } from 'react'

const size = 1080
const margin = 88
const contentWidth = size - margin * 2

type PosterSource = { title: string; product: string; offer: string }
type PosterText = { title: string; product: string; offer: string; callToAction: string }

function textLines(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = []
  let line = ''
  for (const word of text.trim().split(/\s+/u)) {
    const joined = line ? line + ' ' + word : word
    if (ctx.measureText(joined).width <= width) {
      line = joined
      continue
    }
    if (line) lines.push(line)
    line = ''
    for (const letter of word) {
      if (line && ctx.measureText(line + letter).width > width) {
        lines.push(line)
        line = ''
      }
      line += letter
    }
  }
  if (line) lines.push(line)
  return lines
}

function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  y: number,
  color: string,
  maxSize: number,
  minSize: number,
  maxLines: number,
  weight: number,
) {
  for (let fontSize = maxSize; fontSize >= minSize; fontSize -= 2) {
    ctx.font = weight + ' ' + fontSize + 'px sans-serif'
    const lines = textLines(ctx, text, contentWidth)
    if (lines.length > maxLines) continue
    ctx.fillStyle = color
    lines.forEach((line, index) => ctx.fillText(line, margin, y + index * fontSize * 1.16))
    return true
  }
  return false
}

function renderPoster(text: PosterText) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Pelayar ini tidak dapat menjana imej poster.')

  ctx.textBaseline = 'top'
  const background = ctx.createLinearGradient(0, 0, size, size)
  background.addColorStop(0, '#071a14')
  background.addColorStop(1, '#175a40')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, size, size)
  ctx.strokeStyle = '#2f8062'
  ctx.lineWidth = 2
  for (const radius of [275, 330, 385]) {
    ctx.beginPath()
    ctx.arc(1050, 48, radius, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.fillStyle = '#56e3a3'
  ctx.fillRect(margin, 171, 132, 5)
  drawText(ctx, 'DMR ONE', 92, '#a6f4d5', 32, 26, 1, 700)
  const fits = [
    drawText(ctx, text.product, 228, '#a6f4d5', 40, 24, 1, 700),
    drawText(ctx, text.title, 310, '#ffffff', 96, 42, 3, 800),
    drawText(ctx, text.offer, 675, '#e0f3e9', 46, 26, 3, 500),
    drawText(ctx, text.callToAction, 914, '#a6f4d5', 54, 28, 1, 800),
  ]
  if (fits.includes(false)) throw new Error('Pendekkan teks supaya muat pada poster.')
  return canvas.toDataURL('image/png')
}

function downloadPoster(dataUrl: string, title: string) {
  const name = title.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const link = document.createElement('a')
  link.download = (name || 'dmr-one-poster') + '.png'
  link.href = dataUrl
  document.body.append(link)
  link.click()
  link.remove()
}

export default function PosterStudio({ source, onClose }: { source: PosterSource; onClose: () => void }) {
  const heading = useRef<HTMLElement>(null)
  const [text, setText] = useState<PosterText>({
    title: source.title.slice(0, 100),
    product: source.product.slice(0, 64),
    offer: (source.offer ?? '').slice(0, 150),
    callToAction: 'Hubungi kami untuk maklumat lanjut',
  })
  const [preview, setPreview] = useState('')
  const [error, setError] = useState('')

  useEffect(() => { heading.current?.focus() }, [])

  useEffect(() => {
    if (!text.title.trim() || !text.callToAction.trim()) {
      setPreview('')
      setError('Isi tajuk dan seruan tindakan untuk menjana poster.')
      return
    }
    try {
      setPreview(renderPoster(text))
      setError('')
    } catch (failure) {
      setPreview('')
      setError(failure instanceof Error ? failure.message : 'Poster gagal dijana.')
    }
  }, [text])

  return (
    <section className="data-form" aria-labelledby="poster-studio-heading">
      <div className="form-heading">
        <div>
          <b ref={heading} tabIndex={-1} id="poster-studio-heading">Poster kempen</b>
          <small>Templat petak DMR ONE · 1080 × 1080 piksel</small>
        </div>
        <button type="button" aria-label="Tutup poster" onClick={onClose}>×</button>
      </div>
      <div className="form-grid">
        <label>Tajuk poster<input maxLength={100} value={text.title} onChange={event => setText({ ...text, title: event.target.value })} /></label>
        <label>Produk atau perkhidmatan<input maxLength={64} value={text.product} onChange={event => setText({ ...text, product: event.target.value })} /></label>
        <label>Tawaran<input maxLength={150} value={text.offer} onChange={event => setText({ ...text, offer: event.target.value })} /></label>
        <label>Seruan tindakan<input maxLength={56} value={text.callToAction} onChange={event => setText({ ...text, callToAction: event.target.value })} /></label>
      </div>
      <div className="generated-copy">
        {error && <p className="form-alert error" role="status">{error}</p>}
        {preview && <img src={preview} alt={'Pratonton poster ' + text.title} width={480} height={480} style={{ maxWidth: '100%', height: 'auto', borderRadius: 8 }} />}
        <button type="button" className="primary" disabled={!preview} onClick={() => downloadPoster(preview, text.title)}>Muat turun PNG</button>
      </div>
    </section>
  )
}
