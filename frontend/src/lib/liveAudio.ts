// Capture micro en continu, découpée en extraits WAV 16 kHz mono (pour l'analyse Gemini).

export type LiveCapture = { stop(): void }

export async function startCapture(opts: {
  chunkMs: number
  /** true = ignorer l'audio (ex. pendant que l'app lit les consignes à voix haute) */
  skip: () => boolean
  onChunk: (wavBase64: string, level: number) => void
}): Promise<LiveCapture> {
  const stream = await navigator.mediaDevices.getUserMedia({
    // Pas de réduction de bruit : les bruits ambiants (cris, chocs) comptent aussi
    audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true },
  })
  const ctx = new AudioContext()
  const src = ctx.createMediaStreamSource(stream)
  const proc = ctx.createScriptProcessor(4096, 1, 1)
  let buffers: Float32Array[] = []
  proc.onaudioprocess = (e) => {
    if (!opts.skip()) buffers.push(new Float32Array(e.inputBuffer.getChannelData(0)))
  }
  src.connect(proc)
  proc.connect(ctx.destination)

  const timer = window.setInterval(() => {
    if (!buffers.length) return
    const pcm = downsample(concat(buffers), ctx.sampleRate, 16000)
    buffers = []
    opts.onChunk(toBase64(encodeWav(pcm, 16000)), rms(pcm))
  }, opts.chunkMs)

  return {
    stop() {
      clearInterval(timer)
      proc.disconnect()
      src.disconnect()
      stream.getTracks().forEach((t) => t.stop())
      ctx.close().catch(() => {})
    },
  }
}

function concat(parts: Float32Array[]) {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0))
  let o = 0
  for (const p of parts) {
    out.set(p, o)
    o += p.length
  }
  return out
}

function downsample(input: Float32Array, from: number, to: number) {
  if (from === to) return input
  const ratio = from / to
  const out = new Float32Array(Math.floor(input.length / ratio))
  for (let i = 0; i < out.length; i++) {
    const start = Math.floor(i * ratio)
    const end = Math.min(input.length, Math.floor((i + 1) * ratio))
    let sum = 0
    for (let j = start; j < end; j++) sum += input[j]
    out[i] = sum / Math.max(1, end - start)
  }
  return out
}

function rms(pcm: Float32Array) {
  let s = 0
  for (let i = 0; i < pcm.length; i++) s += pcm[i] * pcm[i]
  return Math.sqrt(s / Math.max(1, pcm.length))
}

function encodeWav(pcm: Float32Array, rate: number) {
  const buf = new ArrayBuffer(44 + pcm.length * 2)
  const v = new DataView(buf)
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF')
  v.setUint32(4, 36 + pcm.length * 2, true)
  str(8, 'WAVE')
  str(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true) // PCM
  v.setUint16(22, 1, true) // mono
  v.setUint32(24, rate, true)
  v.setUint32(28, rate * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  str(36, 'data')
  v.setUint32(40, pcm.length * 2, true)
  for (let i = 0; i < pcm.length; i++) {
    const x = Math.max(-1, Math.min(1, pcm[i]))
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true)
  }
  return new Uint8Array(buf)
}

function toBase64(bytes: Uint8Array) {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
