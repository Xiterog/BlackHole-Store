import { Hono } from 'hono'
import { ensureSchema, getSetting } from './schema'
import { adminRoutes } from './routes/admin'
import { publicRoutes } from './routes/public'
import { webhookRoutes } from './routes/webhooks'
import { accountRoutes } from './routes/account'

const app = new Hono<{ Bindings: Env }>()

app.use('*', async (c, next) => {
  try {
    await ensureSchema(c.env)
  } catch (err) {
    console.error('schema init failed', err)
    return c.json({ error: 'Database unavailable. Please try again shortly.' }, 503)
  }
  await next()
})

app.get('/api/health', async (c) => {
  const secret = await getSetting(c.env, 'session_secret')
  return c.json({ ok: true, database: Boolean(c.env.DB), media: Boolean(c.env.FILES), session: Boolean(secret || c.env.SESSION_SECRET) })
})

app.route('/api', publicRoutes)
app.route('/api/account', accountRoutes)
app.route('/api/webhooks', webhookRoutes)
app.route('/api/admin', adminRoutes)
app.route('/api/media', mediaRoutes())

function mediaRoutes() {
  const media = new Hono<{ Bindings: Env }>()
  media.get('/*', async (c) => {
    const key = c.req.path.replace(/^\/api\/media\//, '')
    if (!key || !c.env.FILES) return c.text('Not found', 404)
    try {
      const object = await c.env.FILES.get(key)
      if (!object) return c.text('Not found', 404)
      const headers = new Headers()
      object.writeHttpMetadata(headers)
      headers.set('etag', object.httpEtag)
      headers.set('cache-control', 'public, max-age=31536000, immutable')
      return new Response(object.body as unknown as BodyInit, { headers })
    } catch (err) {
      console.error('media serve failed', key, err)
      return c.text('Image unavailable', 500)
    }
  })
  return media
}

app.all('/api/*', (c) => c.json({ error: 'Endpoint not found' }, 404))

// Client-side routes. Anything else is a real 404, so unknown URLs and the
// unlisted /admin path do not answer 200 or get indexed as pages.
const SPA_ROUTES = new Set([
  '/',
  '/products',
  '/accounts',
  '/capes',
  '/discord',
  '/cart',
  '/checkout',
  '/checkout/return',
  '/pay/manual',
  '/pay/litecoin',
  '/order/success',
  '/track',
  '/sale-proof',
  '/proof',
  '/support',
  '/account',
  '/login',
  '/register',
  '/blackhole',
])

function isSpaRoute(pathname: string): boolean {
  return SPA_ROUTES.has(pathname) || pathname.startsWith('/product/')
}

// Everything that is not an API call is served from the built SPA.
app.all('*', async (c) => {
  if (!c.env.ASSETS) return c.text('Not found', 404)
  const res = await c.env.ASSETS.fetch(c.req.raw)
  // A real file. Redirects from the asset layer (for example /index.html -> /)
  // are not files; they fall through to the SPA shell below.
  if (res.ok || res.status === 304) return res

  const url = new URL(c.req.url)
  const requestedPath = url.pathname
  const known = isSpaRoute(requestedPath)
  const wantsHtml = (c.req.header('accept') ?? '').includes('text/html')

  // A real route always renders, whatever the client's Accept header says
  // (curl, crawlers, link checkers). A missing file such as /favicon.ico is
  // left alone instead of being answered with the SPA shell.
  if (!known && !wantsHtml) return res

  // The asset layer differs by host: locally /index.html is the document and
  // / is unknown, while on the deployed edge /index.html 307s to / and / is the
  // document. Try both so an SPA route never turns into a redirect.
  let page: Response | null = null
  for (const pathname of ['/index.html', '/']) {
    url.pathname = pathname
    const candidate = await c.env.ASSETS.fetch(new Request(url.toString(), c.req.raw))
    if (candidate.ok) {
      page = candidate
      break
    }
  }
  if (!page) return res
  if (known) return page

  // Unknown page: show the SPA's own not-found screen, but with a 404 status.
  return new Response(page.body, { status: 404, headers: page.headers })
})

export default app
