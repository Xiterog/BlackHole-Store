import { useCart } from '../lib/cart'
import { CATEGORY_LABELS, money } from '../lib/format'
import { Link } from '../lib/router'
import { useSEO } from '../lib/seo'
import { EmptyState } from '../components/States'
import { ArrowRight, CartIcon, Lock, Minus, Plus, Shield } from '../components/Icons'

export function CartPage() {
  useSEO('Shopping Cart', 'Review your BlackHole MarketPlace cart and continue to a secure bKash or Litecoin checkout.')

  const { lines, subtotal, count, setQty, remove, clear } = useCart()

  if (!lines.length) {
    return (
      <div className="container" style={{ paddingBlock: '3rem 4rem' }}>
        <div className="page-head" style={{ borderBottom: 0, paddingBottom: '1rem' }}>
          <nav className="breadcrumb">
            <Link to="/">Home</Link>
            <span className="sep">/</span>
            <span>Cart</span>
          </nav>
          <h1>Your cart</h1>
        </div>
        <EmptyState
          title="Your cart is empty"
          description="Digital goods here are delivered instantly, so there is no reason to wait. Browse the current drop and add something you like."
          glyph={<CartIcon />}
          action={
            <Link to="/products" className="btn btn--accent">
              Shop Now <ArrowRight />
            </Link>
          }
        />
      </div>
    )
  }

  return (
    <div className="container">
      <header className="page-head">
        <nav className="breadcrumb">
          <Link to="/">Home</Link>
          <span className="sep">/</span>
          <span>Cart</span>
        </nav>
        <div className="page-head--row">
          <h1>Your cart</h1>
          <button className="text-link" onClick={clear} style={{ opacity: 0.55 }}>
            Clear cart
          </button>
        </div>
      </header>

      <div className="cart-layout">
        <div>
          <div className="cart-list">
            {lines.map((line) => (
              <div className="cart-line" key={line.id}>
                <Link to={`/product/${line.slug}`} className="cart-line__media">
                  <img src={line.image} alt={line.name} width={176} height={176} />
                </Link>
                <div className="cart-line__info">
                  <span>{CATEGORY_LABELS[line.category] ?? 'Digital item'}</span>
                  <h3>
                    <Link to={`/product/${line.slug}`}>{line.name}</Link>
                  </h3>
                  <span>Unit price {money(line.price)}</span>
                </div>
                <div className="cart-line__controls">
                  <div className="qty">
                    <button onClick={() => setQty(line.id, line.qty - 1)} aria-label={`Decrease ${line.name}`}>
                      <Minus style={{ width: 12, height: 12 }} />
                    </button>
                    <span>{line.qty}</span>
                    <button onClick={() => setQty(line.id, line.qty + 1)} aria-label={`Increase ${line.name}`}>
                      <Plus style={{ width: 12, height: 12 }} />
                    </button>
                  </div>
                  <span className="cart-line__price">{money(line.price * line.qty)}</span>
                  <button className="cart-line__remove" onClick={() => remove(line.id)}>
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="row between mt-3">
            <Link to="/products" className="link-arrow">
              ← Continue shopping
            </Link>
            <span className="mono" style={{ fontSize: '0.55rem', opacity: 0.5 }}>
              {count} {count === 1 ? 'item' : 'items'} · Digital delivery
            </span>
          </div>
        </div>

        <aside className="summary">
          <h2>Order summary</h2>
          <div className="summary__row">
            <span>Subtotal</span>
            <span>{money(subtotal)}</span>
          </div>
          <div className="summary__row">
            <span>Delivery</span>
            <span>Digital · ৳0</span>
          </div>
          <div className="summary__row summary__row--total">
            <span>Total</span>
            <span>{money(subtotal)}</span>
          </div>
          <Link to="/checkout" className="btn btn--accent btn--block">
            Checkout <ArrowRight />
          </Link>
          <p className="summary__note">
            <Lock />
            You pay directly with bKash Send Money or a Litecoin transfer. We never see or store card details, and we
            never ask for account passwords.
          </p>
          <p className="summary__note">
            <Shield />
            Orders are marked paid only after a person matches your TrxID or txid against our bKash statement or
            Litecoin wallet.
          </p>
        </aside>
      </div>
    </div>
  )
}
