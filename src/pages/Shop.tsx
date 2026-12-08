import { useEffect, useRef, useState } from 'react'
import { api, type Product } from '../lib/api'
import { Link } from '../lib/router'
import { useSEO } from '../lib/seo'
import { ProductGrid, ProductSkeletonGrid } from '../components/ProductCard'
import { EmptyState, ErrorState } from '../components/States'
import { ArrowRight, ChevronDown, SearchIcon } from '../components/Icons'

const CATEGORY_META: Record<string, { title: string; description: string; seo: string }> = {
  all: {
    title: 'All Products',
    description:
      'The full BlackHole catalogue — Minecraft accounts, hand-drawn capes and Discord Nitro, all priced in BDT and paid by bKash or Litecoin.',
    seo: 'Shop Minecraft accounts, capes and Discord Nitro',
  },
  accounts: {
    title: 'Minecraft Accounts',
    description:
      'Verified Minecraft: Java Edition accounts with fresh recovery details and a guided handover on Discord after payment clears.',
    seo: 'Buy verified Minecraft accounts in Bangladesh',
  },
  capes: {
    title: 'Minecraft Capes',
    description:
      'Seven original cape designs, tuned for OptiFine and cape mods. Delivered instantly with setup guidance — no account access needed.',
    seo: 'Buy Minecraft capes — OptiFine ready designs',
  },
  discord: {
    title: 'Discord Items',
    description:
      'Nitro gift links and promo links delivered privately to your order page. Claim assistance available, never a password request.',
    seo: 'Buy Discord Nitro gift links and promos',
  },
}

const SORTS = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'name', label: 'Name A–Z' },
  { value: 'newest', label: 'Newest' },
]

export function ShopPage({ category = 'all' }: { category?: string }) {
  const meta = CATEGORY_META[category] ?? CATEGORY_META.all
  useSEO(meta.title, `${meta.description} BlackHole MarketPlace — Your Digital Gaming Store.`)

  const [products, setProducts] = useState<Product[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [sort, setSort] = useState('featured')
  const requestId = useRef(0)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 280)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    const id = ++requestId.current
    setError(null)
    setProducts(null)
    api
      .products({ category: category === 'all' ? undefined : category, q: debounced || undefined, sort })
      .then((res) => {
        if (id === requestId.current) setProducts(res.products)
      })
      .catch((err: Error) => {
        if (id === requestId.current) setError(err.message)
      })
  }, [category, debounced, sort])

  const chips = [
    { key: 'all', label: 'All', to: '/products' },
    { key: 'accounts', label: 'Accounts', to: '/accounts' },
    { key: 'capes', label: 'Capes', to: '/capes' },
    { key: 'discord', label: 'Discord', to: '/discord' },
  ]

  return (
    <>
      <header className="page-head">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span className="sep">/</span>
            {category === 'all' ? (
              <span>All products</span>
            ) : (
              <>
                <Link to="/products">Products</Link>
                <span className="sep">/</span>
                <span>{meta.title}</span>
              </>
            )}
          </nav>
          <div className="page-head--row">
            <div>
              <h1>{meta.title}</h1>
              <p>{meta.description}</p>
            </div>
            <div className="row" style={{ gap: '0.5rem' }}>
              <span className="mono" style={{ fontSize: '0.55rem', opacity: 0.5 }}>
                Prices in BDT
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="container">
        <div className="shop-bar">
          <div className="chips" role="tablist" aria-label="Filter by category">
            {chips.map((chip) => (
              <Link
                key={chip.key}
                to={chip.to}
                className={`chip ${category === chip.key ? 'is-active' : ''}`}
                role="tab"
                aria-selected={category === chip.key}
              >
                {chip.label}
              </Link>
            ))}
          </div>

          <div className="shop-tools">
            <label className="search-field">
              <SearchIcon />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search products"
                aria-label="Search products"
              />
            </label>
            <span className="select-field">
              <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort products">
                {SORTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </span>
          </div>
        </div>

        <div className="shop-meta">
          <span>
            {products ? `${products.length} ${products.length === 1 ? 'product' : 'products'}` : 'Loading catalogue'}
          </span>
          <span>{debounced ? `Results for “${debounced}”` : 'Every item checked by hand'}</span>
        </div>

        {error ? (
          <ErrorState message={error} onRetry={() => setSort((s) => s)} />
        ) : !products ? (
          <ProductSkeletonGrid count={8} />
        ) : products.length === 0 ? (
          <EmptyState
            title="Nothing matches that yet"
            description="Try a different search term or clear the filters to see the full catalogue."
            action={
              <Link to="/products" className="btn btn--outline btn--sm">
                View all products <ArrowRight />
              </Link>
            }
          />
        ) : (
          <div style={{ paddingBottom: '3rem' }}>
            <ProductGrid products={products} />
          </div>
        )}
      </div>
    </>
  )
}
