import { useEffect, useState } from 'react'
import { DISCORD_URL, PROOF_URL } from '../lib/constants'
import { useCart } from '../lib/cart'
import { Link, usePathname } from '../lib/router'
import { CartIcon, Check, Discord, SearchIcon } from './Icons'
import { BrandMark } from './BrandMark'

const LINKS = [
  { to: '/products', label: 'Shop All' },
  { to: '/accounts', label: 'Accounts' },
  { to: '/capes', label: 'Capes' },
  { to: '/discord', label: 'Discord' },
  { to: '/track', label: 'Track Order' },
  { to: '/support', label: 'Support' },
]

export function Nav() {
  const { count, justAdded } = useCart()
  const path = usePathname()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setOpen(false)
  }, [path])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <>
      <div className="ticker" aria-hidden>
        <div className="ticker__track">
          {[0, 1].map((group) => (
            <div key={group} style={{ display: 'flex', gap: '3.5rem' }}>
              <span>bKash &amp; Litecoin accepted</span>
              <span>Instant digital delivery</span>
              <span>No account passwords ever requested</span>
              <span>Human support on Discord</span>
              <span>Est. 2024 — Dhaka, Bangladesh</span>
            </div>
          ))}
        </div>
      </div>

      <header className="nav">
        <div className="container nav__inner">
          <Link to="/" className="brand" aria-label="BlackHole MarketPlace home">
            <BrandMark />
            <span className="brand__text">
              <strong>BLACKHOLE</strong>
              <em>MARKETPLACE</em>
            </span>
          </Link>

          <nav className="nav__links" aria-label="Primary">
            {LINKS.map((link) => (
              <Link key={link.to} to={link.to} className={path === link.to ? 'is-active' : ''}>
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="nav__actions">
            <a className="nav__proof" href={PROOF_URL} target="_blank" rel="noopener noreferrer">
              Sale Proof
            </a>
            <Link to="/account" className="nav__proof">
              Account
            </Link>
            <Link to="/products" className="icon-btn" aria-label="Search products">
              <SearchIcon />
            </Link>
            <Link to="/cart" className="cart-btn" aria-label={`Cart, ${count} items`}>
              <CartIcon style={{ width: 15, height: 15 }} />
              Cart
              <span className="cart-btn__count">{count}</span>
            </Link>
            <button
              className={`burger ${open ? 'is-open' : ''}`}
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>

      <div className={`mobile-menu ${open ? 'is-open' : ''}`} aria-hidden={!open}>
        <nav aria-label="Mobile">
          <Link to="/products" onClick={() => setOpen(false)}>
            Shop All <span>↗</span>
          </Link>
          {LINKS.slice(1).map((link) => (
            <Link key={link.to} to={link.to} onClick={() => setOpen(false)}>
              {link.label}
              <span>↗</span>
            </Link>
          ))}
          <Link to="/account" onClick={() => setOpen(false)}>
            Register/Login <span>↗</span>
          </Link>
          <a href={PROOF_URL} target="_blank" rel="noopener noreferrer">
            Sale Proof <span>Trustify ↗</span>
          </a>
        </nav>
        <div className="mobile-menu__foot">
          <a className="btn btn--outline" href={DISCORD_URL} target="_blank" rel="noopener noreferrer">
            <Discord style={{ width: 15, height: 15 }} /> Join our Discord
          </a>
          <Link to="/cart" className="btn btn--accent" onClick={() => setOpen(false)}>
            <CartIcon style={{ width: 15, height: 15 }} /> View cart ({count})
          </Link>
        </div>
      </div>

      <div className={`toast ${justAdded ? 'is-visible' : ''}`} role="status" aria-live="polite">
        <Check />
        <span>{justAdded ? `${justAdded} added to cart` : ''}</span>
      </div>
    </>
  )
}
