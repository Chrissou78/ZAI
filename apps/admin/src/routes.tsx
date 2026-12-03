import { Navigate, Route, Routes } from 'react-router-dom'
import { ComingSoon } from './sections/ComingSoon'
import ClaimsPage from './sections/club/ClaimsPage'
import ClubOrdersPage from './sections/club/ClubOrdersPage'
import CollectiblesPage from './sections/club/CollectiblesPage'
import DealsPage from './sections/club/DealsPage'
import PointsPage from './sections/club/PointsPage'
import EventsPage from './sections/main/EventsPage'
import OrdersPage from './sections/main/OrdersPage'
import ProductsPage from './sections/main/ProductsPage'

/*
 * One route per sidebar entry. Each ComingSoon is replaced by the real section
 * as it is moved over.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<ComingSoon titleKey="admin.nav.overview" />} />

      <Route path="/main/products" element={<ProductsPage />} />
      <Route path="/main/orders" element={<OrdersPage />} />
      <Route path="/main/events" element={<EventsPage />} />

      <Route path="/club/claims" element={<ClaimsPage />} />
      <Route path="/club/deals" element={<DealsPage />} />
      <Route path="/club/collectibles" element={<CollectiblesPage />} />
      <Route path="/club/orders" element={<ClubOrdersPage />} />
      <Route path="/club/points" element={<PointsPage />} />
      <Route path="/club/promos" element={<ComingSoon groupKey="admin.nav.club" titleKey="admin.nav.promos" />} />

      <Route path="/content/stories" element={<ComingSoon groupKey="admin.nav.content" titleKey="admin.nav.stories" />} />

      <Route path="/system/checks" element={<ComingSoon groupKey="admin.nav.system" titleKey="admin.nav.checks" />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
