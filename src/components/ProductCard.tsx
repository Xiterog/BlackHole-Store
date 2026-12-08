import type { CSSProperties } from 'react'
import type { Product } from '../lib/api'
import { useCart } from '../lib/cart'
import { money, usdt } from '../lib/format'
import { Link } from '../lib/router'
import { useReveal } from '../lib/useReveal'
import { CartIcon, Plus } from './Icons'

export function ProductCard({ product, index = 0 }: { product: Product; index?: number }) {
  const { add } = useCart()
  const revealRef = useReveal<HTMLElement>()
  const soldOut = !product.available

  return (
    <article
      ref={revealRef}
      className="pcard"
      data-reveal
      style={{ '--reveal-delay': `${Math.min(index, 6) * 55}ms` } as CSSProperties}
    >
      <Link to={`/product/${product.slug}`} className="pcard__media" aria-label={product.name}>
        <img src={product.image} alt={product.name} loading="lazy" width={640} height={640} />
        <span className="pcard__tag">
          {product.category === 'accounts' ? 'Account' : product.category === 'capes' ? 'Cape' : 'Discord'}
        </span>
        <span className={`pcard__stock ${soldOut ? 'is-out' : ''}`}>{soldOut ? 'Sold out' : 'In stock'}</span>
      </Link>
      <div className="pcard__body">
        <div className="pcard__head">
          <h3>
            <Link to={`/product/${product.slug}`}>{product.name}</Link>
          </h3>
          <span className="pcard__price">
            {money(product.price)}
            {product.usdt && <em className="pcard__usdt">≈ {usdt(product.usdt.amount)}</em>}
          </span>
        </div>
        <p className="pcard__sub">
          <Plus style={{ width: 11, height: 11 }} />
          {product.category === 'capes'
            ? 'Cape texture + setup guide'
            : product.category === 'discord'
              ? 'Delivered to your order page'
              : 'Guided account handover'}
        </p>
        <div className="pcard__foot">
          <span className="pcard__delivery">{product.delivery === 'instant' ? 'Instant' : 'Personal'} delivery</span>
          <button
            className="pcard__add"
            disabled={soldOut}
            onClick={() => add(product)}
            aria-label={`Add ${product.name} to cart`}
          >
            <CartIcon style={{ width: 13, height: 13 }} />
            {soldOut ? 'Sold out' : 'Add'}
          </button>
        </div>
      </div>
    </article>
  )
}

export function ProductGrid({ products, columns = 4 }: { products: Product[]; columns?: 3 | 4 }) {
  return (
    <div className={`grid-products ${columns === 3 ? 'grid-products--three' : ''}`}>
      {products.map((product, index) => (
        <ProductCard key={product.id} product={product} index={index} />
      ))}
    </div>
  )
}

export function ProductSkeletonGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="grid-products" aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <div className="skeleton skeleton-card" key={i} />
      ))}
    </div>
  )
}
