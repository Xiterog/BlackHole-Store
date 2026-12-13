/**
 * Discord order alerts.
 *
 * A bot token + channel id, or a channel webhook URL, is enough. The store
 * posts one message when an order is placed, one when the buyer submits a
 * payment reference for review, and one when the payment is verified. Nothing
 * is sent when Discord is not configured.
 */

export interface DiscordOrderItem {
  name: string
  qty: number
  lineTotal: number
}

export interface DiscordOrder {
  orderNumber: string
  customerName: string
  customerEmail: string
  customerDiscord?: string | null
  total: number
  paymentGateway?: string | null
  paymentStatus?: string
  status?: string
  items: DiscordOrderItem[]
  deliveredCount?: number
  origin?: string
}

export interface DiscordStatus {
  configured: boolean
  via: 'bot' | 'webhook' | null
  channelId: boolean
}

export interface DiscordResult {
  ok: boolean
  skipped?: boolean
  error?: string
}

interface EmbedField {
  name: string
  value: string
  inline?: boolean
}

interface Embed {
  title: string
  description?: string
  color: number
  fields?: EmbedField[]
  footer?: { text: string }
  timestamp?: string
}

function discordStatus(env: Env): DiscordStatus {
  const bot = Boolean(env.DISCORD_BOT_TOKEN && env.DISCORD_CHANNEL_ID)
  if (bot) return { configured: true, via: 'bot', channelId: true }
  if (isWebhookUrl(env.DISCORD_WEBHOOK_URL)) return { configured: true, via: 'webhook', channelId: false }
  return { configured: false, via: null, channelId: false }
}

export function discordConfigured(env: Env): DiscordStatus {
  return discordStatus(env)
}

/** Only a real Discord webhook URL is accepted, so a bad env value cannot post anywhere else. */
function isWebhookUrl(url: string | undefined): boolean {
  if (!url) return false
  try {
    const parsed = new URL(url)
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'discord.com' || parsed.hostname === 'discordapp.com' || parsed.hostname === 'ptb.discord.com' || parsed.hostname === 'canary.discord.com') &&
      parsed.pathname.startsWith('/api/webhooks/')
    )
  } catch {
    return false
  }
}

function money(value: number): string {
  return `৳${Number(value || 0).toLocaleString('en-US')}`
}

function trim(value: string, max = 1000): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}

async function postDiscord(env: Env, embed: Embed, username: string): Promise<DiscordResult> {
  const status = discordStatus(env)
  if (!status.configured) return { ok: false, skipped: true, error: 'Discord is not configured' }

  const payload = JSON.stringify({ username, embeds: [embed], allowed_mentions: { parse: [] } })
  const endpoint =
    status.via === 'bot'
      ? `https://discord.com/api/v10/channels/${encodeURIComponent(String(env.DISCORD_CHANNEL_ID))}/messages`
      : String(env.DISCORD_WEBHOOK_URL)
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (status.via === 'bot') headers.authorization = `Bot ${env.DISCORD_BOT_TOKEN}`

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: payload,
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      const detail = text ? ` ${text.slice(0, 200)}` : ''
      return { ok: false, error: `Discord HTTP ${res.status}.${detail}` }
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: (err as Error).message || 'Network error' }
  }
}

function itemsText(order: DiscordOrder): string {
  return trim(
    order.items.map((item) => `${item.name} × ${item.qty} — ${money(item.lineTotal)}`).join('\n') || '—',
  )
}

function gatewayLabel(gateway: string | null | undefined): string {
  if (!gateway) return '—'
  if (gateway === 'bkash') return 'bKash'
  if (gateway === 'litecoin') return 'Litecoin'
  return gateway.replace(/_/g, ' ')
}

function orderFields(order: DiscordOrder): EmbedField[] {
  const fields: EmbedField[] = [
    { name: 'Items', value: itemsText(order), inline: false },
    { name: 'Total', value: money(order.total), inline: true },
    {
      name: 'Payment',
      value: order.paymentGateway ? order.paymentGateway.replace(/_/g, ' ') : order.paymentStatus ?? 'unpaid',
      inline: true,
    },
  ]
  if (order.customerDiscord) {
    fields.push({ name: 'Discord user', value: trim(order.customerDiscord, 200), inline: true })
  }
  if (order.deliveredCount !== undefined) {
    fields.push({ name: 'Items delivered', value: String(order.deliveredCount), inline: true })
  }
  return fields
}

/** New order placed, payment not verified yet. */
export async function notifyOrderPlaced(env: Env, order: DiscordOrder): Promise<DiscordResult> {
  if (!discordStatus(env).configured) return { ok: false, skipped: true }
  const embed: Embed = {
    title: '🛒 New order placed',
    description: `**${order.orderNumber}** — ${order.customerName}\n${order.customerEmail}`,
    color: 0xf59e0b,
    fields: orderFields(order),
    footer: { text: env.APP_NAME || 'BlackHole MarketPlace' },
    timestamp: new Date().toISOString(),
  }
  return postDiscord(env, embed, env.APP_NAME || 'BlackHole MarketPlace')
}

/** Payment verified and the order is marked paid. */
export async function notifyOrderPaid(env: Env, order: DiscordOrder): Promise<DiscordResult> {
  if (!discordStatus(env).configured) return { ok: false, skipped: true }
  const embed: Embed = {
    title: '✅ Payment verified — order paid',
    description: `**${order.orderNumber}** — ${order.customerName}\n${order.customerEmail}`,
    color: 0x22c55e,
    fields: orderFields(order),
    footer: { text: env.APP_NAME || 'BlackHole MarketPlace' },
    timestamp: new Date().toISOString(),
  }
  return postDiscord(env, embed, env.APP_NAME || 'BlackHole MarketPlace')
}

/**
 * The buyer sent money and submitted the TrxID or txid, so a person must check
 * the bKash statement or the Litecoin wallet before the order is released.
 */
export async function notifyPaymentClaim(
  env: Env,
  order: DiscordOrder & { reference: string },
): Promise<DiscordResult> {
  if (!discordStatus(env).configured) return { ok: false, skipped: true }
  const fields: EmbedField[] = [
    { name: 'Method', value: gatewayLabel(order.paymentGateway), inline: true },
    { name: 'Amount', value: money(order.total), inline: true },
    { name: 'Reference submitted', value: trim(order.reference || '—', 200), inline: false },
    { name: 'Items', value: itemsText(order), inline: false },
  ]
  if (order.customerDiscord) {
    fields.push({ name: 'Discord user', value: trim(order.customerDiscord, 200), inline: true })
  }
  const embed: Embed = {
    title: '💸 Payment to check',
    description: `**${order.orderNumber}** — ${order.customerName}\n${order.customerEmail}`,
    color: 0xfacc15,
    fields,
    footer: { text: `${env.APP_NAME || 'BlackHole MarketPlace'} — check the payment, then mark the order paid` },
    timestamp: new Date().toISOString(),
  }
  return postDiscord(env, embed, env.APP_NAME || 'BlackHole MarketPlace')
}

/** Sent by the admin dashboard to prove the bot can reach the channel. */
export async function notifyTest(env: Env): Promise<DiscordResult> {
  const status = discordStatus(env)
  if (!status.configured) {
    return {
      ok: false,
      error: 'Discord is not configured. Set DISCORD_BOT_TOKEN and DISCORD_CHANNEL_ID, or DISCORD_WEBHOOK_URL.',
    }
  }
  const embed: Embed = {
    title: '🔔 Test alert from your store',
    description:
      'Discord alerts are connected. New orders, submitted payment references and verified payments will appear in this channel.',
    color: 0x3b82f6,
    footer: { text: env.APP_NAME || 'BlackHole MarketPlace' },
    timestamp: new Date().toISOString(),
  }
  return postDiscord(env, embed, env.APP_NAME || 'BlackHole MarketPlace')
}

/** Never lets a Discord outage break checkout or fulfilment. */
export async function safeNotify(fn: () => Promise<DiscordResult>): Promise<void> {
  try {
    const result = await fn()
    if (!result.ok && !result.skipped) console.warn('discord notify failed', result.error)
  } catch (err) {
    console.warn('discord notify failed', err)
  }
}
