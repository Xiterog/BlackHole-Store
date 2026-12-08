import { DISCORD_URL, PROOF_URL } from '../lib/constants'
import { Link } from '../lib/router'
import { ArrowUpRight, Discord } from './Icons'
import { BrandMark } from './BrandMark'

export function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__top">
          <div className="footer__brand">
            <BrandMark size={46} className="footer__logo" />
            <strong>BlackHole MarketPlace</strong>
            <em>Your Digital Gaming Store.</em>
            <p>
              A small, hand-run marketplace for Minecraft accounts, cape designs and Discord Nitro. Every order is
              checked by a person, every payment is checked by hand, and nobody on our team will ever ask for your
              password.
            </p>
          </div>

          <div className="footer__col">
            <h4>Shop</h4>
            <ul>
              <li>
                <Link to="/products">All products</Link>
              </li>
              <li>
                <Link to="/accounts">Minecraft accounts</Link>
              </li>
              <li>
                <Link to="/capes">Minecraft capes</Link>
              </li>
              <li>
                <Link to="/discord">Discord items</Link>
              </li>
            </ul>
          </div>

          <div className="footer__col">
            <h4>Orders</h4>
            <ul>
              <li>
                <Link to="/cart">Cart</Link>
              </li>
              <li>
                <Link to="/checkout">Checkout</Link>
              </li>
              <li>
                <Link to="/track">Track an order</Link>
              </li>
              <li>
                <Link to="/support">Support &amp; refunds</Link>
              </li>
            </ul>
          </div>

          <div className="footer__col">
            <h4>Community</h4>
            <ul>
              <li>
                <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer">
                  Discord server
                </a>
              </li>
              <li>
                <a href={PROOF_URL} target="_blank" rel="noopener noreferrer">
                  Sale proof
                </a>
              </li>
              <li>
                <Link to="/proof">Proof &amp; guarantees</Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer__bottom">
          <span>© {new Date().getFullYear()} BlackHole MarketPlace. All product names belong to their owners.</span>
          <span>
            We never ask for Microsoft, Mojang or Discord passwords. Every payment is checked by hand before delivery.
          </span>
          <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer" className="row" style={{ gap: '0.4rem', opacity: 1 }}>
            <Discord style={{ width: 14, height: 14 }} /> Discord <ArrowUpRight style={{ width: 12, height: 12 }} />
          </a>
        </div>
      </div>
    </footer>
  )
}
