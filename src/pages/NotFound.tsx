import { Link } from '../lib/router'
import { useSEO } from '../lib/seo'
import { ArrowRight, Orbit } from '../components/Icons'

export function NotFoundPage() {
  useSEO('Page Not Found', 'That page drifted past the event horizon. Head back to the BlackHole MarketPlace storefront.')
  return (
    <div className="container" style={{ paddingBlock: '4rem 5rem' }}>
      <div className="state">
        <div className="state__glyph">
          <Orbit />
        </div>
        <h3>Lost past the event horizon</h3>
        <p>The page you were looking for does not exist, or the link has changed. The catalogue is still right here.</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <Link to="/products" className="btn btn--accent">
            Shop all products <ArrowRight />
          </Link>
          <Link to="/" className="btn btn--outline">
            Back home
          </Link>
        </div>
      </div>
    </div>
  )
}
