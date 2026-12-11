import { CartProvider } from './lib/cart'
import { RouterProvider, usePathname } from './lib/router'
import { Nav } from './components/Nav'
import { Footer } from './components/Footer'
import { HomePage } from './pages/Home'
import { ShopPage } from './pages/Shop'
import { ProductPage } from './pages/Product'
import { CartPage } from './pages/Cart'
import { CheckoutPage } from './pages/Checkout'
import { ManualPayPage } from './pages/ManualPay'
import { OrderSuccessPage } from './pages/OrderSuccess'
import { TrackPage } from './pages/Track'
import { ProofPage } from './pages/Proof'
import { SupportPage } from './pages/Support'
import { AdminPage } from './pages/Admin'
import { AccountPage } from './pages/Account'
import { NotFoundPage } from './pages/NotFound'

function Routes() {
  const path = usePathname()

  if (path === '/' || path === '') return <HomePage />
  if (path === '/products') return <ShopPage category="all" />
  if (path === '/accounts') return <ShopPage category="accounts" />
  if (path === '/capes') return <ShopPage category="capes" />
  if (path === '/discord') return <ShopPage category="discord" />
  if (path.startsWith('/product/')) {
    const slug = decodeURIComponent(path.slice('/product/'.length))
    return <ProductPage slug={slug} />
  }
  if (path === '/cart') return <CartPage />
  if (path === '/checkout') return <CheckoutPage />
  if (path === '/pay/manual' || path === '/pay/litecoin') return <ManualPayPage />
  if (path === '/order/success' || path === '/checkout/return') return <OrderSuccessPage />
  if (path === '/track') return <TrackPage />
  if (path === '/sale-proof' || path === '/proof') return <ProofPage />
  if (path === '/support') return <SupportPage />
  if (path === '/account' || path === '/login' || path === '/register') return <AccountPage />
  // The dashboard is unlisted: it is reachable only at /blackhole.
  if (path === '/blackhole') return <AdminPage />
  return <NotFoundPage />
}

function Layout() {
  const path = usePathname()

  if (path === '/blackhole') {
    return (
      <main>
        <Routes />
      </main>
    )
  }

  return (
    <div className="app">
      <Nav />
      <main>
        <Routes />
      </main>
      <Footer />
    </div>
  )
}

export default function App() {
  return (
    <RouterProvider>
      <CartProvider>
        <Layout />
      </CartProvider>
    </RouterProvider>
  )
}
