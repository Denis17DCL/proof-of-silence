import { chain } from '../../lib/networks.js'
import { useRouter } from 'next/router'
import { useState, useEffect, useRef } from 'react'
import { address, explorer } from '../../lib/contract'
type Metadata = {
  work_title?: string
  reference?: string
  animation_url: string
  name: string
  description: string
  attributes?: { trait_type: string; value: string | number }[]
}
export default function Proof() {
  const { id } = useRouter().query
  const url = '/api/artwork?id=' + id
  const [meta, set] = useState<Metadata>()
  const [error, fail] = useState('')
  const [hash, tx] = useState('')
  const [player, load] = useState('')
  const [verified, report] = useState('')
  const frame = useRef<HTMLIFrameElement>(null)
  useEffect(() => {
    if (!id) return
    const controller = new AbortController()
    const options = { signal: controller.signal }
    set(undefined)
    tx('')
    report('')
    fail('')
    fetch(url, options)
      .then(async (r) => {
        if (!r.ok) throw Error()
        const data: Metadata = await r.json()
        const html = await (await fetch(data.animation_url, options)).text()
        if (controller.signal.aborted) return
        load(
          html +
            '<script>onmessage=()=>{let n=0;for(const v of audio)if(v!==0)n++;parent.postMessage({count:audio.length,n},"*")}<\/script>',
        )
        set(data)
      })
      .catch(() => {
        if (!controller.signal.aborted) fail('Inscription unavailable. Check the edition or retry.')
      })
    fetch(url + '&tx=1', options)
      .then((r) => r.json())
      .then(({ hash }) => {
        if (/^0x[a-f0-9]{64}$/i.test(hash)) tx(hash)
      })
      .catch(() => {})
    function verify(event: MessageEvent) {
      if (!frame.current || frame.current.contentWindow !== event.source) return
      const { count, n } = event.data
      report(
        count === 1323000 && n === 0
          ? '✓ 1,323,000 samples analysed · 0 non-zero · Mathematically verified silence.'
          : 'Verification failed.',
      )
    }
    window.addEventListener('message', verify)
    return () => {
      controller.abort()
      window.removeEventListener('message', verify)
    }
  }, [url, id])
  if (!meta) return <main>{error || 'Reading tokenURI…'}</main>
  return (
    <main className="proof">
      <h1>{meta.name}</h1>
      {meta.work_title && <h3>{meta.work_title}</h3>}
      {meta.reference && <p>Reference · {meta.reference}</p>}
      <small>✓ Inscribed on {chain.name}</small>
      <iframe ref={frame} sandbox="allow-scripts" title="On-chain player" srcDoc={player} />
      <div className="tabs">
        <button
          className="link"
          onClick={() => frame.current?.contentWindow?.postMessage('verify', '*')}
        >
          Verify silence
        </button>
        <a download={'proof-of-silence-' + id + '.html'} href={meta.animation_url}>
          Download artwork ↓
        </a>
        <a href={explorer + (hash ? '/tx/' + hash : '/address/' + address + '#events')}>
          {hash ? 'View inscription' : 'Contract events'} ↗
        </a>
      </div>
      <output>{verified}</output>
      <section>
        <h3>On-chain metadata</h3>
        {meta.attributes?.map((t) => (
          <div className="row" key={t.trait_type}>
            {t.trait_type}
            <strong>{t.value}</strong>
          </div>
        ))}
      </section>
      <details>
        <summary>Description & JSON</summary>
        <p>{meta.description}</p>
        <a href={url}>View raw JSON ↗</a>
      </details>
    </main>
  )
}
