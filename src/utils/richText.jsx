/*
  Minimal, safe rich-text renderer for update bodies (no HTML is ever injected).
  Supported: paragraphs (blank line), "## Heading", "- list item", **bold**, _italic_, [text](https://link)
*/
function inline(text, keyBase) {
  const out = []
  const re = /(\*\*[^*]+\*\*|_[^_]+_|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g
  let last = 0
  let m
  let i = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const tok = m[0]
    const k = `${keyBase}-${i++}`
    if (tok.startsWith('**')) out.push(<strong key={k}>{tok.slice(2, -2)}</strong>)
    else if (tok.startsWith('_')) out.push(<em key={k}>{tok.slice(1, -1)}</em>)
    else {
      const [, label, href] = tok.match(/\[([^\]]+)\]\(([^)]+)\)/)
      out.push(<a key={k} href={href} target="_blank" rel="noopener noreferrer" className="text-maroon underline">{label}</a>)
    }
    last = m.index + tok.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function RichText({ text = '', className = '' }) {
  const blocks = text.replace(/\r\n/g, '\n').split(/\n{2,}/).map((b) => b.trim()).filter(Boolean)
  return (
    <div className={className}>
      {blocks.map((b, i) => {
        if (b.startsWith('## ')) return <h3 key={i} className="mt-6 mb-2 font-serif text-2xl font-semibold">{inline(b.slice(3), i)}</h3>
        const lines = b.split('\n')
        if (lines.every((l) => l.trim().startsWith('- '))) {
          return <ul key={i} className="mb-4 list-disc space-y-1 pl-5">{lines.map((l, j) => <li key={j}>{inline(l.trim().slice(2), `${i}-${j}`)}</li>)}</ul>
        }
        return <p key={i} className="mb-4">{lines.map((l, j) => <span key={j}>{j > 0 && <br />}{inline(l, `${i}-${j}`)}</span>)}</p>
      })}
    </div>
  )
}
