import { useEffect, useState } from 'react'
import { api, type Product } from '../lib/api'
import { useCart } from '../lib/cart'
import { CATEGORY_LABELS, money, usdt } from '../lib/format'
import { Link, useRouter } from '../lib/router'
import { useSEO } from '../lib/seo'
import { ProductCard } from '../components/ProductCard'
import { EmptyState, ErrorState } from '../components/States'
import { ArrowRight, Bolt, CartIcon, Check, Lock, Minus, Plus, Shield } from '../components/Icons'

export function ProductPage({ slug }: { slug: string }) {
  const [product, setProduct] = useState<Product | null>(null)
  const [related, setRelated] = useState<Product[]>([])
  const [error, setError] = useState<string | null>(null)
  const [qty, setQty] = useState(1)
  const { add } = useCart()
  const { navigate } = useRouter()

  useSEO(
    product ? product.name : 'Product',
    product
      ? `${product.name} — ${money(product.price)} at BlackHole MarketPlace. ${product.description.slice(0, 120)}`
      : 'Product details at BlackHole MarketPlace.',
  )

  const load = () => {
    setProduct(null)
    setError(null)
    api
      .product(slug)
      .then((res) => {
        setProduct(res.product)
        setRelated(res.related)
        setQty(1)
      })
      .catch((err: Error) => setError(err.message))
  }

  useEffect(load, [slug])

  if (error) {
    return (
      <div className="container" style={{ paddingBlock: '3rem' }}>
        <ErrorState
          title="Product unavailable"
          message={error}
          onRetry={load}
        />
        <div className="text-center mt-3">
          <Link to="/products" className="link-arrow">
            Back to all products
          </Link>
        </div>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="container pdp" aria-busy>
        <div className="skeleton" style={{ aspectRatio: '1/1', borderRadius: 24 }} />
        <div className="stack stack-1">
          <div className="skeleton" style={{ height: 16, width: '35%' }} />
          <div className="skeleton" style={{ height: 48, width: '80%' }} />
          <div className="skeleton" style={{ height: 24, width: '30%' }} />
          <div className="skeleton" style={{ height: 100, width: '100%' }} />
          <div className="skeleton" style={{ height: 56, width: '100%' }} />
        </div>
      </div>
    )
  }

  const soldOut = !product.available
  const maxQty = Math.min(10, product.stock || 1)

  const addToCart = () => add(product, qty)
  const buyNow = () => {
    add(product, qty)
    navigate('/checkout')
  }

  return (
    <>
      <div className="container">
        <nav className="breadcrumb" aria-label="Breadcrumb" style={{ paddingTop: '1.4rem' }}>
          <Link to="/">Home</Link>
          <span className="sep">/</span>
          <Link to={`/${product.category}`}>
            {product.category === 'accounts' ? 'Accounts' : product.category === 'capes' ? 'Capes' : 'Discord'}
          </Link>
          <span className="sep">/</span>
          <span>{product.name}</span>
        </nav>
      </div>

      <section className="container pdp">
        <div className="pdp__gallery">
          <div className="pdp__frame">
            <img src={product.image} alt={product.name} width={800} height={800} />
            <span className="pdp__frame-note">
              {product.delivery === 'instant' ? 'Instant digital delivery' : 'Personal handover'}
            </span>
          </div>
          <div className="pdp__thumbs">
            <span>{CATEGORY_LABELS[product.category] ?? 'Digital item'}</span>
            <span>·</span>
            <span>Own design</span>
            <span>·</span>
            <span>BDT pricing</span>
          </div>
        </div>

        <div className="pdp__info">
          <p className="eyebrow">
            <span className="eyebrow__index">{CATEGORY_LABELS[product.category] ?? 'Digital item'}</span>
          </p>
          <h1>{product.name}</h1>

          <div className="pdp__price-row">
            <span className="pdp__price">{money(product.price)}</span>
            <span className="pdp__currency">BDT · one-time</span>
            {product.usdt && <span className="pdp__usdt">≈ {usdt(product.usdt.amount)}</span>}
            <span className="pdp__badge">{soldOut ? 'Sold out' : `${product.stock} in stock`}</span>
          </div>

          <p className="pdp__description">{product.description}</p>

          <ul className="pdp__features">
            {product.features.map((feature) => (
              <li key={feature}>
                <Check /> {feature}
              </li>
            ))}
          </ul>

          <div className="pdp__buy">
            <div className="pdp__buy-row">
              <div className="qty" aria-label="Quantity">
                <button onClick={() => setQty((v) => Math.max(1, v - 1))} aria-label="Decrease quantity">
                  <Minus style={{ width: 13, height: 13 }} />
                </button>
                <span>{qty}</span>
                <button onClick={() => setQty((v) => Math.min(maxQty, v + 1))} aria-label="Increase quantity">
                  <Plus style={{ width: 13, height: 13 }} />
                </button>
              </div>
              <button className="btn btn--outline" onClick={addToCart} disabled={soldOut}>
                <CartIcon style={{ width: 15, height: 15 }} /> Add to cart
              </button>
            </div>
            <button className="btn btn--accent btn--block" onClick={buyNow} disabled={soldOut}>
              {soldOut ? 'Currently sold out' : 'Buy now'} <ArrowRight />
            </button>
            <ul className="pdp__trust">
              <li>
                <Shield /> Payment checked by hand before delivery
              </li>
              <li>
                <Bolt /> {product.delivery === 'instant' ? 'Delivered to your order page' : 'Handover scheduled on Discord'}
              </li>
              <li>
                <Lock /> We never ask for your account password
              </li>
            </ul>
          </div>

          <div className="pdp__note">
            <Shield style={{ width: 17, height: 17, flex: 'none', color: 'var(--orange)' }} />
            <div>
              <strong>Delivery &amp; safety</strong>
              {product.deliveryNote}
            </div>
          </div>

          <p className="small mt-2">
            Need this bundled or customised?{' '}
            <Link to="/support" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>
              Send a support request
            </Link>{' '}
            or message us on Discord.
          </p>
        </div>
      </section>

      <section className="section container">
        <div className="section-head">
          <div>
            <p className="eyebrow">
              <span className="eyebrow__index">More</span> From the same shelf
            </p>
            <h2>You might also like.</h2>
          </div>
          <Link to={`/${product.category}`} className="link-arrow">
            View collection <ArrowRight style={{ width: 13, height: 13 }} />
          </Link>
        </div>
        {related.length ? (
          <div className="grid-products">
            {related.slice(0, 4).map((item, i) => (
              <ProductCard key={item.id} product={item} index={i} />
            ))}
          </div>
        ) : (
          <EmptyState title="More coming soon" description="This collection is being restocked. Check back shortly." />
        )}
      </section>
    </>
  )
}
