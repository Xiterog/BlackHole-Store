import { useEffect } from 'react'

const BRAND = 'BlackHole MarketPlace'

function setMeta(name: string, content: string, property = false) {
  const selector = property ? `meta[property="${name}"]` : `meta[name="${name}"]`
  let tag = document.head.querySelector<HTMLMetaElement>(selector)
  if (!tag) {
    tag = document.createElement('meta')
    if (property) tag.setAttribute('property', name)
    else tag.setAttribute('name', name)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
}

export function useSEO(title: string, description: string) {
  useEffect(() => {
    document.title = title === BRAND ? `${BRAND} — Your Digital Gaming Store` : `${title} — ${BRAND}`
    setMeta('description', description)
    setMeta('og:title', title, true)
    setMeta('og:description', description, true)
    setMeta('og:type', 'website', true)
  }, [title, description])
}
