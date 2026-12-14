import { DISCORD_URL } from '../lib/constants'
import { Link } from '../lib/router'
import { useSEO } from '../lib/seo'
import { ArrowRight, Check, Discord, Lock } from '../components/Icons'

const FAQS = [
  {
    q: 'How fast is delivery?',
    a: 'Capes and Nitro items appear on your order page as soon as your payment is confirmed. bKash and Litecoin payments are checked automatically, usually in a minute or two. Minecraft account handovers are scheduled with you directly on Discord, often the same day.',
  },
  {
    q: 'Which payment methods can I use?',
    a: 'bKash or Litecoin (LTC). You pay on the secure bKash page, or send the exact LTC amount to the address shown at checkout. We check the payment on our side before releasing the order. All prices are in BDT; there is no card entry anywhere.',
  },
  {
    q: 'Do you need my Minecraft or Discord password?',
    a: 'Never. We do not log in to your account for any service. If someone claiming to be us asks for a password, stop and report it in our Discord server.',
  },
  {
    q: 'What if the item does not work?',
    a: 'Tell us in our Discord server with your order ID and a short description. Invalid Nitro links are replaced, cape files are re-issued, and account issues within 72 hours are covered by replacement or refund after review.',
  },
  {
    q: 'Can I get a custom cape?',
    a: 'Yes. Custom requests are handled in our Discord server. Send a reference and the palette you want, and we will quote you before any payment.',
  },
  {
    q: 'How do refunds work?',
    a: 'Because digital goods are delivered instantly, refunds are reviewed case by case. If the delivery failed or the item was not as described, we refund to the original payment method once we confirm the payment.',
  },
]

export function SupportPage() {
  useSEO(
    'Support',
    'Contact BlackHole MarketPlace support on Discord for order help, delivery issues, refunds and custom Minecraft or Discord requests.',
  )

  return (
    <div className="container">
      <header className="page-head">
        <nav className="breadcrumb">
          <Link to="/">Home</Link>
          <span className="sep">/</span>
          <span>Support</span>
        </nav>
        <h1>Support &amp; requests</h1>
        <p>
          All support happens in our Discord server. Open a ticket there for anything order-related, or ask a quick
          question in the chat.
        </p>
      </header>

      <div className="support-layout">
        <div>
          <div className="support-card">
            <Discord style={{ width: 34, height: 34, color: 'var(--orange)' }} />
            <h2 style={{ fontSize: '1.9rem', marginTop: '0.9rem' }}>Contact us on Discord</h2>
            <p style={{ marginTop: '0.5rem' }}>
              Order help, delivery issues, refunds and custom requests: join the server and open a ticket. A real
              person answers.
            </p>
            <div className="row mt-2">
              <a
                href={DISCORD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--accent"
              >
                <Discord style={{ width: 16, height: 16 }} /> Join the Discord server
              </a>
            </div>
            <p className="small mt-2">
              Server link: <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer" className="mono">{DISCORD_URL}</a>
            </p>
            <p className="form-hint">Never include your account password in a message. We will never ask for it.</p>
          </div>

          <section className="section" style={{ paddingBottom: 0 }}>
            <div className="section-head">
              <div>
                <p className="eyebrow">
                  <span className="eyebrow__index">FAQ</span> Common questions
                </p>
                <h2 style={{ fontSize: 'clamp(1.8rem, 3vw, 2.4rem)' }}>Before you write in.</h2>
              </div>
            </div>
            <div className="faq">
              {FAQS.map((item) => (
                <details key={item.q}>
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </section>
        </div>

        <aside className="support-cards">
          <div className="support-card" style={{ background: 'var(--ink)', color: 'var(--cream)' }}>
            <Discord style={{ width: 30, height: 30, color: 'var(--orange)' }} />
            <h2 style={{ fontSize: '1.6rem', marginTop: '0.9rem' }}>Fastest route: Discord</h2>
            <p style={{ fontSize: '0.83rem', opacity: 0.7, marginTop: '0.5rem' }}>
              Custom capes, bulk Nitro, account questions. Open a ticket in the server and a real person replies.
            </p>
            <a
              href={DISCORD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn--accent btn--block"
              style={{ marginTop: '1rem' }}
            >
              <Discord style={{ width: 15, height: 15 }} /> Join Discord
            </a>
          </div>

          <div className="support-note">
            <ArrowRight />
            <div>
              <b>Support hours</b>
              <p>Most days 10:00–02:00 (BST). Tickets left overnight are answered the next morning.</p>
            </div>
          </div>

          <div className="support-note">
            <Lock />
            <div>
              <b>Security reminder</b>
              <p>
                We will never ask for your Microsoft, Mojang or Discord password. Treat any such request as fraud,
                even if it looks like it came from us.
              </p>
            </div>
          </div>

          <div className="support-note">
            <Check />
            <div>
              <b>Refund policy</b>
              <p>Failed deliveries are refunded or replaced after a short review. Digital goods already delivered are non-returnable.</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
