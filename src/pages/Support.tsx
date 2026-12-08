import { useState } from 'react'
import { api } from '../lib/api'
import { DISCORD_URL } from '../lib/constants'
import { Link } from '../lib/router'
import { useSEO } from '../lib/seo'
import { ArrowRight, Check, Discord, Mail, Lock } from '../components/Icons'

const FAQS = [
  {
    q: 'How fast is delivery?',
    a: 'Capes and Nitro items appear on your order page as soon as we verify your payment. bKash and Litecoin transfers are checked by hand, so allow a few hours. Minecraft account handovers are scheduled with you directly on Discord, often the same day.',
  },
  {
    q: 'Which payment methods can I use?',
    a: 'bKash Send Money or Litecoin (LTC). Send the exact amount to the number or address shown at checkout, then submit the TrxID or txid. We check every transfer by hand before releasing the order. All prices are in BDT; there is no card entry anywhere.',
  },
  {
    q: 'Do you need my Minecraft or Discord password?',
    a: 'Never. We do not log in to your account for any service. If someone claiming to be us asks for a password, stop and report it in our Discord server.',
  },
  {
    q: 'What if the item does not work?',
    a: 'Open a ticket with your order ID and a short description. Invalid Nitro links are replaced, cape files are re-issued, and account issues within 72 hours are covered by replacement or refund after review.',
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
    'Contact BlackHole MarketPlace support for order help, delivery issues, refunds and custom Minecraft or Discord requests.',
  )

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [orderNumber, setOrderNumber] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ticket, setTicket] = useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await api.support({ name, email, subject, message, orderNumber })
      setTicket(res.ticketNumber)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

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
          Real people, real replies. Open a ticket here for anything order-related, or jump into Discord for custom
          items and quick questions.
        </p>
      </header>

      <div className="support-layout">
        <div>
          {ticket ? (
            <div className="support-card text-center">
              <div className="state__glyph" style={{ margin: '0 auto 1rem' }}>
                <Check />
              </div>
              <h2 style={{ fontSize: '1.8rem' }}>Request received</h2>
              <p className="small mt-1">
                Your ticket is <b className="mono">{ticket}</b>. Keep this number — we reply to the email you provided,
                usually within a few hours.
              </p>
              <div className="row mt-2" style={{ justifyContent: 'center' }}>
                <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer" className="btn btn--accent btn--sm">
                  <Discord style={{ width: 14, height: 14 }} /> Ask in Discord
                </a>
                <button className="btn btn--outline btn--sm" onClick={() => setTicket(null)}>
                  Send another request
                </button>
              </div>
            </div>
          ) : (
            <form className="support-card stack stack-1" onSubmit={submit}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="sup-name">Your name</label>
                  <input
                    id="sup-name"
                    className="input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="sup-email">Email</label>
                  <input
                    id="sup-email"
                    className="input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="sup-subject">Subject</label>
                  <input
                    id="sup-subject"
                    className="input"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Nitro link not working"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="sup-order">Order ID (optional)</label>
                  <input
                    id="sup-order"
                    className="input"
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="BH-260101-123456"
                  />
                </div>
                <div className="field span-2">
                  <label htmlFor="sup-message">How can we help?</label>
                  <textarea
                    id="sup-message"
                    className="textarea"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe the issue, what you expected, and anything you have already tried."
                    required
                  />
                </div>
              </div>

              {error && (
                <div className="alert alert--error" role="alert">
                  <Mail />
                  <span>{error}</span>
                </div>
              )}

              <button className="btn btn--accent" type="submit" disabled={loading}>
                {loading ? 'Sending…' : 'Send request'} {!loading && <ArrowRight />}
              </button>
              <p className="form-hint">
                Never include your account password in a support message. We will never ask for it.
              </p>
            </form>
          )}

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
            <Mail />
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
