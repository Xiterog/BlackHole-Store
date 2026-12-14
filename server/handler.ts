// Vercel Function: single Hono entry behind a Turso-backed `Env` shim.
//
// Bundled by esbuild into api/index.mjs (see `build:api` in package.json), so
// the deployed function is one self-contained file with no relative imports.
//
// - /api/* calls land here and route through worker/index.ts unchanged.
// - The SPA (Vite output in dist/) is served by Vercel static hosting with a
//   catch-all rewrite in vercel.json, so this function never sees non-API
//   requests.
// - On the deployed edge `process.env.NODE_ENV` is "production"; we only
//   refuse to start when Turso credentials are missing there.

import { Hono } from 'hono'
import { adaptTurso } from '../worker/turso'
import { mediaStore } from '../worker/vercel-media'

export const config = { runtime: 'nodejs' }

const hasTurso = Boolean(process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN)

function envFor(): any {
  const db = hasTurso
    ? adaptTurso(process.env.TURSO_DATABASE_URL!, process.env.TURSO_AUTH_TOKEN!)
    : null
  return {
    DB: db,
    FILES: mediaStore(db),
    ASSETS: null,
    APP_NAME: process.env.APP_NAME ?? 'BlackHole MarketPlace',
    APP_ORIGIN: process.env.APP_ORIGIN ?? null,
    SESSION_SECRET: process.env.SESSION_SECRET ?? null,
    PAYMENTS_MODE: process.env.PAYMENTS_MODE ?? 'manual',
    BKASH_NUMBER: process.env.BKASH_NUMBER ?? null,
    LTC_ADDRESS: process.env.LTC_ADDRESS ?? null,
    USD_BDT_RATE: process.env.USD_BDT_RATE ?? '134',
    LTC_USD_RATE: process.env.LTC_USD_RATE ?? null,
    USDT_BDT_RATE: process.env.USDT_BDT_RATE ?? '124',
    LTC_CONFIRMATIONS: process.env.LTC_CONFIRMATIONS ?? '1',
    LTC_EXPLORER_API: process.env.LTC_EXPLORER_API ?? null,
    DROPLO_API_KEY: process.env.DROPLO_API_KEY ?? null,
    DROPLO_BASE_URL: process.env.DROPLO_BASE_URL ?? 'https://blackhole.droplo.online',
    SUPPORT_EMAIL: process.env.SUPPORT_EMAIL ?? null,
    SSLCOMMERZ_STORE_ID: process.env.SSLCOMMERZ_STORE_ID ?? null,
    SSLCOMMERZ_STORE_PASSWORD: process.env.SSLCOMMERZ_STORE_PASSWORD ?? null,
    SSLCOMMERZ_SANDBOX: process.env.SSLCOMMERZ_SANDBOX ?? 'true',
    AAMARPAY_STORE_ID: process.env.AAMARPAY_STORE_ID ?? null,
    AAMARPAY_SIGNATURE_KEY: process.env.AAMARPAY_SIGNATURE_KEY ?? null,
    AAMARPAY_SANDBOX: process.env.AAMARPAY_SANDBOX ?? 'true',
    RESEND_API_KEY: process.env.RESEND_API_KEY ?? null,
    RESEND_FROM: process.env.RESEND_FROM ?? null,
    DISCORD_BOT_TOKEN: process.env.DISCORD_BOT_TOKEN ?? null,
    DISCORD_CHANNEL_ID: process.env.DISCORD_CHANNEL_ID ?? null,
    DISCORD_WEBHOOK_URL: process.env.DISCORD_WEBHOOK_URL ?? null,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL ?? null,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD ?? null,
    ADMIN_SETUP_TOKEN: process.env.ADMIN_SETUP_TOKEN ?? null,
  }
}

async function fetchHandler(req: Request): Promise<Response> {
  if (!hasTurso && process.env.NODE_ENV === 'production') {
    return new Response(
      JSON.stringify({ error: 'Database is not configured. Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.' }),
      {
        status: 503,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      },
    )
  }
  const worker = await import('../worker/index')
  const app = worker.default as Hono
  return app.fetch(req, envFor())
}

export default { fetch: fetchHandler }
