// Minimal Cloudflare bindings used by the Worker (kept local so the frontend
// and worker can share one TypeScript project without DOM/Worker lib clashes).

// Export the binding shapes so adapter layers (api/, worker/turso, worker/vercel-media)
// can import them as a module without breaking the script-level Env global used by
// the Worker files.
export interface D1Meta {
  duration?: number
  changes?: number
  last_row_id?: number
}

export interface D1Result<T = Record<string, unknown>> {
  results: T[]
  success: boolean
  meta: D1Meta
}

export interface D1PreparedStatement {
  sql: string
  args: unknown[]
  bind(...values: unknown[]): D1PreparedStatement
  first<T = Record<string, unknown>>(column?: string): Promise<T | null>
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>
  run(): Promise<D1Result>
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement
  batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>
  exec(query: string): Promise<{ count: number }>
}

export interface R2ObjectBody {
  body: ReadableStream
  httpEtag: string
  writeHttpMetadata(headers: Headers): void
}

export interface R2Bucket {
  put(key: string, value: ArrayBuffer | ReadableStream | string, options?: Record<string, unknown>): Promise<unknown>
  get(key: string): Promise<R2ObjectBody | null>
  delete(key: string): Promise<void>
}

export interface Env {
  DB: D1Database
  FILES?: R2Bucket
  ASSETS?: { fetch(request: Request): Promise<Response> }
  APP_NAME?: string
  APP_ORIGIN?: string
  SESSION_SECRET?: string
  PAYMENTS_MODE?: string
  SSLCOMMERZ_STORE_ID?: string
  SSLCOMMERZ_STORE_PASSWORD?: string
  SSLCOMMERZ_SANDBOX?: string
  AAMARPAY_STORE_ID?: string
  AAMARPAY_SIGNATURE_KEY?: string
  AAMARPAY_SANDBOX?: string
  RESEND_API_KEY?: string
  RESEND_FROM?: string
  DISCORD_BOT_TOKEN?: string
  DISCORD_CHANNEL_ID?: string
  DISCORD_WEBHOOK_URL?: string
  LTC_ADDRESS?: string
  USD_BDT_RATE?: string
  LTC_USD_RATE?: string
  USDT_BDT_RATE?: string
  LTC_CONFIRMATIONS?: string
  LTC_EXPLORER_API?: string
  DROPLO_API_KEY?: string
  DROPLO_BASE_URL?: string
  BKASH_NUMBER?: string
  SUPPORT_EMAIL?: string
  ADMIN_EMAIL?: string
  ADMIN_PASSWORD?: string
  ADMIN_SETUP_TOKEN?: string
}
