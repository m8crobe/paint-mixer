import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { buildCatalog, fallbackCatalog, type Match } from './colorNames'
import { useMessages } from './preferences'

const CatalogContext = createContext(fallbackCatalog)

async function loadCatalog() {
  const offline = document.getElementById('color-names')?.textContent
  if (offline) return buildCatalog(offline)
  const response = await fetch('./color-names-3fbb7b5.txt')
  if (!response.ok) throw new Error('Color catalog unavailable')
  return buildCatalog(await response.text())
}

export function ColorNamesProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState(fallbackCatalog)
  useEffect(() => {
    loadCatalog()
      .then(setCatalog)
      .catch(() => setCatalog(fallbackCatalog))
  }, [])
  return <CatalogContext.Provider value={catalog}>{children}</CatalogContext.Provider>
}
export function useColorNames() {
  return useContext(CatalogContext).find
}

export function SimilarColors({ match }: { match: Match }) {
  const { t } = useMessages()
  if (!match.similar.length) return null
  return (
    <details className="similar">
      <summary>
        {t('similar')}
        <span className="similar-chips" aria-hidden="true">
          {match.similar.map((c) => (
            <i key={c.hex} style={{ background: c.hex }} />
          ))}
        </span>
        <ChevronDown size={14} />
      </summary>
      {match.similar.map((c) => (
        <div key={c.hex}>
          <i style={{ background: c.hex }} />
          <span lang="en">{c.en}</span>
          <span className="similar-hex">{c.hex}</span>
        </div>
      ))}
    </details>
  )
}
