import { Navigate, Route, Routes } from 'react-router-dom'
import { ComingSoon } from './sections/ComingSoon'

/*
 * One route per sidebar entry. Each ComingSoon is replaced by the real section
 * as it is moved over.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<ComingSoon titleKey="admin.nav.overview" />} />

      <Route path="/main/products" element={<ComingSoon groupKey="admin.nav.mainSite" titleKey="admin.nav.products" />} />
      <Route path="/main/orders" element={<ComingSoon groupKey="admin.nav.mainSite" titleKey="admin.nav.orders" />} />
      <Route path="/main/events" element={<ComingSoon groupKey="admin.nav.mainSite" titleKey="admin.nav.events" />} />

      <Route path="/club/claims" element={<ComingSoon groupKey="admin.nav.club" titleKey="admin.nav.claims" />} />
      <Route path="/club/deals" element={<ComingSoon groupKey="admin.nav.club" titleKey="admin.nav.deals" />} />
      <Route path="/club/collectibles" element={<ComingSoon groupKey="admin.nav.club" titleKey="admin.nav.collectibles" />} />
      <Route path="/club/orders" element={<ComingSoon groupKey="admin.nav.club" titleKey="admin.nav.orders" />} />
      <Route path="/club/points" element={<ComingSoon groupKey="admin.nav.club" titleKey="admin.nav.points" />} />
      <Route path="/club/promos" element={<ComingSoon groupKey="admin.nav.club" titleKey="admin.nav.promos" />} />

      <Route path="/content/stories" element={<ComingSoon groupKey="admin.nav.content" titleKey="admin.nav.stories" />} />

      <Route path="/system/checks" element={<ComingSoon groupKey="admin.nav.system" titleKey="admin.nav.checks" />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
