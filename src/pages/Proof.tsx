import { DISCORD_URL, PROOF_URL } from '../lib/constants'
import { Link } from '../lib/router'
import { useSEO } from '../lib/seo'
import { ArrowUpRight, Check, Discord, Lock, Shield, Sparkle } from '../components/Icons'

const STEPS = [
  {
    title: 'Pick your item',
    copy: 'Browse live stock. Availability shown on each card is the real database value, not a marketing prop.',
  },
  {
    title: 'Send the payment',
    copy: 'bKash Send Money or Litecoin to the number or address shown at checkout. There is no card step, so card data never exists on this site.',
  },
  {
    title: 'We check it ourselves',
    copy: 'You submit the TrxID or txid, and our team matches it against our own bKash statement or Litecoin wallet. Only then is the order marked paid.',
  },
  {
    title: 'Delivery, on record',
    copy: 'Instant items land on your order page. Account handovers are scheduled on Discord and logged against the order.',
  },
]

export function ProofPage() {
  useSEO(
    'Sale Proof & Guarantees',
    'See verified BlackHole MarketPlace sales on Trustify and read exactly how our checkout, delivery and replacement policy work.',
  )

  return (
    <>
      <section className="container proof-hero">
        <div>
          <p className="eyebrow">
            <span className="eyebrow__index">Sale proof</span> Public receipts
          </p>
          <h1>
            Proof, <em>in public.</em>
          </h1>
          <p>
            Anyone can write "1000+ happy customers" on a landing page. We would rather show you the ledger. Our
            Trustify profile records completed sales, and every order in this store is tied to a payment reference we
            check by hand.
          </p>
          <div className="hero__actions">
            <a href={PROOF_URL} target="_blank" rel="noopener noreferrer" className="btn btn--accent">
              Open Sale Proof <ArrowUpRight />
            </a>
            <Link to="/products" className="btn btn--outline">
              Browse the catalogue
            </Link>
          </div>
          <div className="proof-stats">
            <div>
              <strong>11</strong>
              <span>Live products</span>
            </div>
            <div>
              <strong>2</strong>
              <span>Payment rails</span>
            </div>
            <div>
              <strong>72h</strong>
              <span>Replacement cover</span>
            </div>
          </div>
        </div>

        <div className="proof-visual">
          <img src="/images/aurora-cape.svg" alt="Aurora cape artwork from the current drop" width={800} height={800} />
        </div>
      </section>

      <section className="section container">
        <div className="section-head">
          <div>
            <p className="eyebrow">
              <span className="eyebrow__index">01</span> How it works
            </p>
            <h2>Four steps. No shortcuts.</h2>
          </div>
        </div>
        <div className="why">
          {STEPS.map((step, i) => (
            <div className="why__item" key={step.title}>
              <span className="why__num">0{i + 1}</span>
              <span className="why__icon">
                {i === 0 ? <Sparkle /> : i === 1 ? <Lock /> : i === 2 ? <Shield /> : <Check />}
              </span>
              <h3>{step.title}</h3>
              <p>{step.copy}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section container">
        <div className="section-head">
          <div>
            <p className="eyebrow">
              <span className="eyebrow__index">02</span> Where to look
            </p>
            <h2>Two public places to check.</h2>
          </div>
        </div>
        <div className="proof-links">
          <a href={PROOF_URL} target="_blank" rel="noopener noreferrer" className="proof-link-card">
            <span>Trustify profile</span>
            <h3>Sale proof</h3>
            <p>Completed transactions, recorded on a third-party profile. Opens in a new tab.</p>
            <span className="link-arrow" style={{ alignSelf: 'flex-start', marginTop: '0.6rem' }}>
              trustify.fun <ArrowUpRight style={{ width: 13, height: 13 }} />
            </span>
          </a>
          <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer" className="proof-link-card">
            <span>Community</span>
            <h3>Discord server</h3>
            <p>Talk to buyers, ask for a vouch, or request a custom item in the open rather than in DMs.</p>
            <span className="link-arrow" style={{ alignSelf: 'flex-start', marginTop: '0.6rem' }}>
              Join Discord <Discord style={{ width: 15, height: 15 }} />
            </span>
          </a>
        </div>
      </section>

      <section className="section container">
        <div className="deets">
          <div>
            <p className="eyebrow">
              <span className="eyebrow__index">03</span> Our word
            </p>
            <h2 style={{ fontSize: 'clamp(2rem, 3.6vw, 3rem)', marginTop: '0.9rem' }}>
              What we do, and what we never do.
            </h2>
          </div>
          <div className="grid-products" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            <div className="support-note">
              <Check />
              <div>
                <b>We deliver what the page says</b>
                <p>Every listing is checked against real stock before it goes live. If it sells out, the card says so.</p>
              </div>
            </div>
            <div className="support-note">
              <Shield />
              <div>
                <b>We verify every payment</b>
                <p>The browser never decides that a payment succeeded. Our team checks the statement or wallet first.</p>
              </div>
            </div>
            <div className="support-note">
              <Lock />
              <div>
                <b>We never ask for passwords</b>
                <p>No Microsoft, Mojang or Discord credentials. Anyone who asks for them is not us.</p>
              </div>
            </div>
            <div className="support-note">
              <Sparkle />
              <div>
                <b>We never publish fake reviews</b>
                <p>No invented testimonials, no purchased star ratings. The proof link is the only claim we make.</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
