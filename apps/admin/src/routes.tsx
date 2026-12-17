import { Navigate, Route, Routes } from 'react-router-dom'
import Overview from './sections/Overview'
import ClaimsPage from './sections/club/ClaimsPage'
import ClubOrdersPage from './sections/club/ClubOrdersPage'
import CollectiblesPage from './sections/club/CollectiblesPage'
import DealsPage from './sections/club/DealsPage'
import PointsPage from './sections/club/PointsPage'
import PromosPage from './sections/club/PromosPage'
import AdminsPage from './sections/system/AdminsPage'
import ChecksPage from './sections/system/ChecksPage'
import StoriesPage from './sections/content/StoriesPage'
import EventsPage from './sections/main/EventsPage'
import OrdersPage from './sections/main/OrdersPage'
import SkiRequestsPage from './sections/main/SkiRequestsPage'
import ProductsPage from './sections/main/ProductsPage'

/*
 * One route per sidebar entry. Each ComingSoon is replaced by the real section
 * as it is moved over.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Overview />} />

      <Route path="/main/products" element={<ProductsPage />} />
      <Route path="/main/orders" element={<OrdersPage />} />
      <Route path="/main/ski-requests" element={<SkiRequestsPage />} />
      <Route path="/main/events" element={<EventsPage />} />

      <Route path="/club/claims" element={<ClaimsPage />} />
      <Route path="/club/deals" element={<DealsPage />} />
      <Route path="/club/collectibles" element={<CollectiblesPage />} />
      <Route path="/club/orders" element={<ClubOrdersPage />} />
      <Route path="/club/points" element={<PointsPage />} />
      <Route path="/club/promos" element={<PromosPage />} />

      <Route path="/content/stories" element={<StoriesPage />} />

      <Route path="/system/checks" element={<ChecksPage />} />
      <Route path="/system/admins" element={<AdminsPage />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
