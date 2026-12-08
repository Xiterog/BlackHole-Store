import { useEffect, useMemo, useState } from 'react'
import { api, type Product } from '../lib/api'
import { DISCORD_URL, PROOF_URL, TAGLINE } from '../lib/constants'
import { money } from '../lib/format'
import { Link } from '../lib/router'
import { useSEO } from '../lib/seo'
import { ProductGrid, ProductSkeletonGrid } from '../components/ProductCard'
import { Reveal } from '../components/Reveal'
import { ErrorState } from '../components/States'
import { ArrowRight, ArrowUpRight, Bolt, Check, Discord, Globe, Lock, Orbit, Shield, Sparkle } from '../components/Icons'

const REASONS = [
  {
    icon: Shield,
    title: 'Payments checked by hand',
    copy: 'Every bKash and Litecoin payment is checked against our own statement or wallet before an order is marked paid. No client-side shortcuts.',
  },
  {
    icon: Bolt,
    title: 'Delivery that respects your time',
    copy: 'Capes and Nitro links land on your order page the moment payment clears. Account handovers are scheduled with you, not queued for days.',
  },
  {
    icon: Lock,
    title: 'No passwords, ever',
    copy: 'We never ask for your Minecraft, Microsoft or Discord credentials. Claim assistance is guidance — you stay in control of your account.',
  },
  {
    icon: Globe,
    title: 'Support that answers',
    copy: 'A real person on Discord, most days within the hour. Replacements and refunds are handled by the same team that sold you the item.',
  },
]

export function HomePage() {
  useSEO(
    'BlackHole MarketPlace',
    'Premium Minecraft accounts, Minecraft capes and Discord Nitro. Instant delivery, manual bKash and Litecoin payments, real Discord support.',
  )

  const [products, setProducts] = useState<Product[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = () => {
    setError(null)
    setProducts(null)
    api
      .products()
      .then((res) => setProducts(res.products))
      .catch((err: Error) => setError(err.message))
  }

  useEffect(load, [])

  const featured = useMemo(() => (products ?? []).filter((p) => p.featured).slice(0, 4), [products])
  const minecraft = useMemo(() => (products ?? []).filter((p) => p.category !== 'discord').slice(0, 4), [products])
  const discord = useMemo(() => (products ?? []).filter((p) => p.category === 'discord'), [products])
  const heroProduct = featured[0] ?? products?.[0]

  const capeCount = (products ?? []).filter((p) => p.category === 'capes').length
  const liveCount = (products ?? []).filter((p) => p.available).length

  return (
    <>
      <section className="container hero">
        <div className="hero__copy">
          <p className="eyebrow">
            <span className="eyebrow__index">Digital goods</span> Dhaka · since 2024
          </p>
          <h1 className="hero__title">
            <span>BLACKHOLE</span>
            <span className="hero__title-italic">MarketPlace</span>
          </h1>
          <p className="hero__tagline">{TAGLINE}</p>
          <p className="hero__lede">
            A curated storefront for the things that make a profile yours — Minecraft accounts, hand-designed capes
            and Discord Nitro. Paid securely, delivered fast, handled by people who actually play.
          </p>
          <div className="hero__actions">
            <Link to="/products" className="btn btn--accent">
              Shop Now <ArrowRight />
            </Link>
            <a href={PROOF_URL} target="_blank" rel="noopener noreferrer" className="btn btn--outline">
              Sale Proof <ArrowUpRight />
            </a>
          </div>
          <ul className="hero__meta">
            <li>
              <strong>{products ? products.length : '11'}</strong>
              <span>Curated products</span>
            </li>
            <li>
              <strong>{products ? liveCount : '—'}</strong>
              <span>In stock now</span>
            </li>
            <li>
              <strong>{products ? capeCount : '7'}</strong>
              <span>Cape designs</span>
            </li>
            <li>
              <strong>24/7</strong>
              <span>Discord support</span>
            </li>
          </ul>
        </div>

        <div className="hero__visual" aria-hidden={!heroProduct}>
          <div className="orbit">
            <span className="orbit__ring orbit__ring--3" />
            <span className="orbit__ring orbit__ring--1" />
            <span className="orbit__ring orbit__ring--2" />
            <span className="orbit__spin">
              <span />
            </span>
            <span className="orbit__spin orbit__spin--reverse">
              <span />
            </span>

            {heroProduct ? (
              <Link to={`/product/${heroProduct.slug}`} className="hero-card" aria-label={heroProduct.name}>
                <span className="hero-card__flag">Featured drop</span>
                <div className="hero-card__media">
                  <img src={heroProduct.image} alt={heroProduct.name} width={640} height={640} />
                </div>
                <div className="hero-card__body">
                  <strong>{heroProduct.name}</strong>
                  <span>{money(heroProduct.price)}</span>
                </div>
              </Link>
            ) : (
              <div className="hero-card">
                <div className="hero-card__media skeleton" />
                <div className="hero-card__body">
                  <strong>Loading drop</strong>
                  <span>—</span>
                </div>
              </div>
            )}

            <div className="orbit__chip">
              <Check /> Payments checked by hand
            </div>
          </div>
        </div>
      </section>

      <div className="marquee" aria-hidden>
        <div className="marquee__track">
          {[0, 1].map((group) => (
            <div key={group} style={{ display: 'flex', gap: '2.5rem' }}>
              <span>Minecraft Accounts</span>
              <span>Minecraft Capes</span>
              <span>Discord Nitro</span>
              <span>Instant Delivery</span>
              <span>Verified Checkout</span>
            </div>
          ))}
        </div>
      </div>

      <section className="section container">
        <div className="section-head">
          <div>
            <p className="eyebrow">
              <span className="eyebrow__index">01</span> Featured this week
            </p>
            <h2>The pieces people keep asking for.</h2>
            <p className="lede">
              Hand-picked from the current drop. Prices in Bangladeshi Taka, no hidden fees at checkout.
            </p>
          </div>
          <Link to="/products" className="link-arrow">
            View all products <ArrowRight style={{ width: 13, height: 13 }} />
          </Link>
        </div>

        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : featured.length ? (
          <ProductGrid products={featured} />
        ) : (
          <ProductSkeletonGrid />
        )}
      </section>

      <section className="section container">
        <div className="section-head">
          <div>
            <p className="eyebrow">
              <span className="eyebrow__index">02</span> Minecraft collection
            </p>
            <h2>Accounts and capes, checked by hand.</h2>
          </div>
          <div className="row" style={{ gap: '1.2rem' }}>
            <Link to="/accounts" className="link-arrow">
              Accounts
            </Link>
            <Link to="/capes" className="link-arrow">
              Capes
            </Link>
          </div>
        </div>

        {minecraft.length ? <ProductGrid products={minecraft} /> : <ProductSkeletonGrid />}

        <div className="collections" style={{ marginTop: '1.15rem' }}>
          <Reveal>
            <article className="collection">
              <div className="collection__art">
                <img
                  src="/images/collection-account.jpg"
                  alt="Minecraft villagers in a mesa village"
                  loading="lazy"
                  style={{ objectPosition: 'center 2%' }}
                />
                <span className="collection__flag">Java Edition · verified login</span>
              </div>
              <div className="collection__body">
                <h3>Full account handover</h3>
                <p>
                  A real account with fresh recovery details, transferred to you on Discord after payment clears. No
                  shared logins, no recycled stock.
                </p>
                <div className="collection__list">
                  <Link to="/product/minecraft-account">
                    Minecraft Account <span>৳800</span>
                  </Link>
                  <Link to="/accounts">
                    Browse accounts <span>↗</span>
                  </Link>
                </div>
              </div>
            </article>
          </Reveal>

          <Reveal delay={100}>
            <article className="collection">
              <div className="collection__art">
                <img
                  src="/images/collection-cape.png"
                  alt="Minecraft player wearing a creeper cape"
                  loading="lazy"
                  style={{ objectPosition: 'center 57%' }}
                />
                <span className="collection__flag">OptiFine · cape mods</span>
              </div>
              <div className="collection__body">
                <h3>Capes with a point of view</h3>
                <p>
                  Seven designs, drawn in-house and tuned for clean edges at every render distance. Setup guidance
                  included with every order.
                </p>
                <div className="collection__list">
                  {['Copper Cape', 'Aurora Cape', 'Purple Heart Cape'].map((name, i) => (
                    <Link key={name} to={['/product/copper-cape', '/product/aurora-cape', '/product/purple-heart-cape'][i]}>
                      {name} <span>{['৳15', '৳15', '৳1,300'][i]}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </article>
          </Reveal>
        </div>
      </section>

      <section className="section container">
        <div className="section-head">
          <div>
            <p className="eyebrow">
              <span className="eyebrow__index">03</span> Discord collection
            </p>
            <h2>Nitro, without the runaround.</h2>
            <p className="lede">
              Gift links and promo links delivered privately to your order page. We never ask for your Discord login.
            </p>
          </div>
          <Link to="/discord" className="link-arrow">
            View Discord items <ArrowRight style={{ width: 13, height: 13 }} />
          </Link>
        </div>

        {discord.length ? (
          <ProductGrid products={discord.slice(0, 3)} columns={3} />
        ) : (
          <ProductSkeletonGrid count={3} />
        )}
      </section>

      <section className="section container">
        <div className="section-head">
          <div>
            <p className="eyebrow">
              <span className="eyebrow__index">04</span> Why choose us
            </p>
            <h2>Small store. Serious standards.</h2>
          </div>
          <p className="lede" style={{ maxWidth: '34ch', textAlign: 'right' }}>
            Four rules we do not break, no matter how big the drop gets.
          </p>
        </div>

        <div className="why">
          {REASONS.map((reason, i) => {
            const Icon = reason.icon
            return (
              <Reveal key={reason.title} delay={i * 80}>
                <div className="why__item">
                  <span className="why__num">0{i + 1}</span>
                  <span className="why__icon">
                    <Icon />
                  </span>
                  <h3>{reason.title}</h3>
                  <p>{reason.copy}</p>
                </div>
              </Reveal>
            )
          })}
        </div>
      </section>

      <section className="section container">
        <Reveal>
          <div className="proof-band">
            <div>
              <p className="eyebrow eyebrow--light">
                <span className="eyebrow__index">05</span> Customer sale proof
              </p>
              <h2 style={{ marginTop: '1rem' }}>Receipts, not promises.</h2>
              <p>
                Every completed sale is verifiable. Our public Trustify profile keeps a running record of transactions
                and deliveries — check it before you buy, not after.
              </p>
            </div>
            <div className="proof-band__side">
              <div className="proof-band__stats">
                <div>
                  <strong>100%</strong>
                  <span>Verified checkouts</span>
                </div>
                <div>
                  <strong>1:1</strong>
                  <span>Human support</span>
                </div>
              </div>
              <a href={PROOF_URL} target="_blank" rel="noopener noreferrer" className="btn btn--accent">
                View Sale Proof <ArrowUpRight />
              </a>
              <Link to="/proof" className="btn btn--ghost-light btn--sm">
                How proof works
              </Link>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="section container section--flush" style={{ paddingTop: 0 }}>
        <Reveal>
          <div className="discord-panel">
            <Discord className="discord-panel__glyph" />
            <div>
              <p className="eyebrow">
                <span className="eyebrow__index">06</span> Discord support
              </p>
              <h2 style={{ marginTop: '0.9rem' }}>Something custom? Ask us directly.</h2>
              <p>
                Custom cape requests, bulk Nitro, a specific account profile — open a ticket in our server and a real
                person will reply. Support is free, and it is the fastest way to reach us.
              </p>
            </div>
            <div className="discord-panel__actions">
              <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer" className="btn btn--accent">
                <Discord style={{ width: 15, height: 15 }} /> Join Discord
              </a>
              <Link to="/support" className="btn btn--outline btn--sm">
                Support form
              </Link>
              <span className="mono" style={{ fontSize: '0.52rem', opacity: 0.5, textAlign: 'center' }}>
                Typically replies within the hour
              </span>
            </div>
          </div>
        </Reveal>
      </section>

      <div className="container" style={{ paddingBottom: '1rem' }}>
        <div className="row" style={{ justifyContent: 'center', gap: '2.2rem', opacity: 0.55 }}>
          <span className="mono" style={{ fontSize: '0.55rem' }}>
            <Sparkle style={{ width: 11, height: 11, display: 'inline', marginRight: 6 }} />
            Hand-checked stock
          </span>
          <span className="mono" style={{ fontSize: '0.55rem' }}>
            <Orbit style={{ width: 12, height: 12, display: 'inline', marginRight: 6 }} />
            bKash · Litecoin
          </span>
          <span className="mono" style={{ fontSize: '0.55rem' }}>
            <Check style={{ width: 11, height: 11, display: 'inline', marginRight: 6 }} />
            Replacement cover
          </span>
        </div>
      </div>
    </>
  )
}
