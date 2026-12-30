import { createBrowserRouter, Navigate } from 'react-router-dom'
import NotFoundPage from './pages/NotFoundPage'
import AppRedirectPage from './pages/AppRedirectPage'
import useAuthStore from './store/authStore'
import useTrackingAuthStore from './store/trackingAuthStore'
import useAdminAuthStore from './store/adminAuthStore'

// Layouts
import AppLayout from './components/layout/AppLayout'
import AuthLayout from './components/layout/AuthLayout'
import TrackingLayout from './components/layout/TrackingLayout'
import AdminLayout from './components/layout/AdminLayout'

// Pages Auth
import LoginPage from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage'

// Pages Tracking
import TrackingLoginPage from './pages/tracking/TrackingLoginPage'
import TrackingAnalysesPage from './pages/tracking/TrackingAnalysesPage'
import TrackingHistoriquePage from './pages/tracking/TrackingHistoriquePage'
import TrackingQRCodesPage from './pages/tracking/TrackingQRCodesPage'
import TrackingCalendrierPage from './pages/tracking/TrackingCalendrierPage'
import TrackingSettingsPage from './pages/tracking/TrackingSettingsPage'

// Pages Admin
import AdminLoginPage from './pages/admin/AdminLoginPage'
import AdminDashboardPage from './pages/admin/AdminDashboardPage'
import AdminUsersPage from './pages/admin/AdminUsersPage'
import AdminUserDetailPage from './pages/admin/AdminUserDetailPage'
import AdminReferralsPage from './pages/admin/AdminReferralsPage'
import AdminReferrerDetailPage from './pages/admin/AdminReferrerDetailPage'
import AdminBannersPage from './pages/admin/AdminBannersPage'
import AdminSettingsPage from './pages/admin/AdminSettingsPage'
import AdminPushPage from './pages/admin/AdminPushPage'
import AdminReportPage from './pages/admin/AdminReportPage'
import AdminActivationPage from './pages/admin/AdminActivationPage'
import AdminPaymentsPage from './pages/admin/AdminPaymentsPage'
import AdminProductsTrackerPage from './pages/admin/AdminProductsTrackerPage'

// Pages App
import DashboardPage from './pages/DashboardPage'
import DocumentsPage from './pages/DocumentsPage'
import DocumentFormPage from './pages/DocumentFormPage'
import ExpenseFormPage from './pages/ExpenseFormPage'
import RevenueFormPage from './pages/RevenueFormPage'
import ClientsPage from './pages/ClientsPage'
import StockPage from './pages/StockPage'
import SuppliersPage from './pages/SuppliersPage'
import SupplierDetailPage from './pages/SupplierDetailPage'
import StockHistoryPage from './pages/StockHistoryPage'
import ProductDetailPage from './pages/ProductDetailPage'
import ClientDetailPage from './pages/ClientDetailPage'
import ExpensesPage from './pages/ExpensesPage'
import RevenuePage from './pages/RevenuePage'
import HistoryPage from './pages/HistoryPage'
import StatsPage from './pages/StatsPage'
import SubscriptionPage from './pages/SubscriptionPage'
import CheckoutPage from './pages/CheckoutPage'
import SettingsPage from './pages/SettingsPage'
import ProfilePage from './pages/ProfilePage'
import PersonalProfilePage from './pages/PersonalProfilePage'
import CompanyProfilePage from './pages/CompanyProfilePage'
import TeamPage from './pages/TeamPage'
import InviteTeamPage from './pages/InviteTeamPage'
import MemberPermissionsPage from './pages/MemberPermissionsPage'
import JoinCompanyPage from './pages/JoinCompanyPage'
import ActivityPage from './pages/ActivityPage'
import CompaniesPage from './pages/CompaniesPage'
import ConsolidatedPage from './pages/ConsolidatedPage'
import FaqPage from './pages/FaqPage'
import TermsPage from './pages/TermsPage'
import ContactPage from './pages/ContactPage'
import ReferralPage from './pages/ReferralPage'
import ProgressPage from './pages/ProgressPage'
import JoinInvitationPage from './pages/JoinInvitationPage'

// Route protégée app Budget Pilot
function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuthStore()
  return isAuthenticated ? children : <Navigate to="/login" replace />
}

// Route publique (redirige si déjà connecté)
function PublicRoute({ children }) {
  const { isAuthenticated } = useAuthStore()
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : children
}

// Route publique tracking (redirige si déjà connecté tracking)
function TrackingPublicRoute({ children }) {
  const { isTrackingAuthenticated } = useTrackingAuthStore()
  return isTrackingAuthenticated ? <Navigate to="/tracking/analyses" replace /> : children
}

// Route protégée tracking (redirige vers login si non connecté)
function ProtectedTrackingRoute({ children }) {
  const { isTrackingAuthenticated } = useTrackingAuthStore()
  return isTrackingAuthenticated ? children : <Navigate to="/tracking/login" replace />
}

// Route publique admin (redirige si déjà connecté)
function AdminPublicRoute({ children }) {
  const { isAdminAuthenticated } = useAdminAuthStore()
  return isAdminAuthenticated ? <Navigate to="/admin/dashboard" replace /> : children
}

// Page réservée au compte dev (l'admin est renvoyé au dashboard)
function DevOnlyRoute({ children }) {
  const role = useAdminAuthStore((s) => s.adminUser?.role)
  return role === 'dev' ? children : <Navigate to="/admin/dashboard" replace />
}

// Route protégée admin
function ProtectedAdminRoute({ children }) {
  const { isAdminAuthenticated } = useAdminAuthStore()
  return isAdminAuthenticated ? children : <Navigate to="/admin/login" replace />
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Navigate to="/dashboard" replace />,
  },
  {
    path: '/',
    element: (
      <PublicRoute>
        <AuthLayout />
      </PublicRoute>
    ),
    children: [
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
    ],
  },
  // Login et Register gèrent leur propre layout plein écran
  {
    path: '/login',
    element: (
      <PublicRoute>
        <LoginPage />
      </PublicRoute>
    ),
  },
  // Lien d'invitation : publique, on voit l'invitation avant de se connecter
  { path: '/join', element: <JoinInvitationPage /> },
  // Register gère ses propres étapes plein écran
  {
    path: '/register',
    element: (
      <PublicRoute>
        <RegisterPage />
      </PublicRoute>
    ),
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'history', element: <HistoryPage /> },
      { path: 'stats', element: <StatsPage /> },
      { path: 'subscription', element: <SubscriptionPage /> },
      { path: 'subscription/checkout', element: <CheckoutPage /> },
      { path: 'referral', element: <ReferralPage /> },
      { path: 'progress', element: <ProgressPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'profile', element: <ProfilePage /> },
      { path: 'profile/personal', element: <PersonalProfilePage /> },
      { path: 'profile/company', element: <CompanyProfilePage /> },
      { path: 'companies', element: <CompaniesPage /> },
      { path: 'join-company', element: <JoinCompanyPage /> },
      { path: 'team/:id', element: <TeamPage /> },
      { path: 'team/:id/invite', element: <InviteTeamPage /> },
      { path: 'team/:id/members/:memberId/permissions', element: <MemberPermissionsPage /> },
      { path: 'team/:id/activity', element: <ActivityPage /> },
      { path: 'consolidated', element: <ConsolidatedPage /> },
      { path: 'faq', element: <FaqPage /> },
      { path: 'terms', element: <TermsPage /> },
      { path: 'contact', element: <ContactPage /> },
      { path: 'documents', element: <DocumentsPage /> },
      { path: 'documents/new', element: <DocumentFormPage /> },
      { path: 'documents/:id/edit', element: <DocumentFormPage /> },
      { path: 'clients', element: <ClientsPage /> },
      { path: 'suppliers', element: <SuppliersPage /> },
      { path: 'suppliers/:id', element: <SupplierDetailPage /> },
      { path: 'stock', element: <StockPage /> },
      { path: 'stock/history', element: <StockHistoryPage /> },
      { path: 'stock/:id', element: <ProductDetailPage /> },
      { path: 'clients/:id', element: <ClientDetailPage /> },
      { path: 'expenses', element: <ExpensesPage /> },
      { path: 'expenses/new', element: <ExpenseFormPage /> },
      { path: 'expenses/:id/edit', element: <ExpenseFormPage /> },
      { path: 'revenues/new', element: <RevenueFormPage /> },
      { path: 'revenues/:id/edit', element: <RevenueFormPage /> },
      { path: 'revenues', element: <RevenuePage /> },
      // TODO: Ajouter les autres routes (revenues, stats, settings, etc.)
    ],
  },

  // ── Routes Tracking Getdenis ───────────────────────────────────────────────
  {
    path: '/tracking/login',
    element: (
      <TrackingPublicRoute>
        <TrackingLoginPage />
      </TrackingPublicRoute>
    ),
  },
  {
    path: '/tracking',
    element: (
      <ProtectedTrackingRoute>
        <TrackingLayout />
      </ProtectedTrackingRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/tracking/analyses" replace /> },
      { path: 'analyses',    element: <TrackingAnalysesPage /> },
      { path: 'historique',  element: <TrackingHistoriquePage /> },
      { path: 'calendrier',  element: <TrackingCalendrierPage /> },
      { path: 'qrcodes',     element: <TrackingQRCodesPage /> },
      { path: 'parametres',  element: <TrackingSettingsPage /> },
    ],
  },

  // ── Lien universel d'installation — parrainage & Meta Ads ────────────────
  // /app?ref=CODE → redirige vers Play Store (Android), App Store (iOS) ou site web (desktop)
  {
    path: '/app',
    element: <AppRedirectPage />,
  },
  // Rétrocompatibilité : anciens liens /app/ref/CODE
  {
    path: '/app/ref/:code',
    element: <AppRedirectPage />,
  },

  // Catch-all — page 404
  {
    path: '*',
    element: <NotFoundPage />,
  },

  // ── Routes Admin Budget Pilot ──────────────────────────────────────────────
  {
    path: '/admin/login',
    element: (
      <AdminPublicRoute>
        <AdminLoginPage />
      </AdminPublicRoute>
    ),
  },
  {
    path: '/admin',
    element: (
      <ProtectedAdminRoute>
        <AdminLayout />
      </ProtectedAdminRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/admin/dashboard" replace /> },
      { path: 'dashboard',    element: <AdminDashboardPage /> },
      { path: 'users',        element: <AdminUsersPage /> },
      { path: 'users/:id',    element: <AdminUserDetailPage /> },
      { path: 'referrals',         element: <AdminReferralsPage /> },
      { path: 'referrals/:id',     element: <AdminReferrerDetailPage /> },
      { path: 'banners',      element: <AdminBannersPage /> },
      { path: 'settings',     element: <AdminSettingsPage /> },
      { path: 'activation',   element: <DevOnlyRoute><AdminActivationPage /></DevOnlyRoute> },
      { path: 'push',         element: <DevOnlyRoute><AdminPushPage /></DevOnlyRoute> },
      { path: 'report',       element: <DevOnlyRoute><AdminReportPage /></DevOnlyRoute> },
      { path: 'payments-access', element: <DevOnlyRoute><AdminPaymentsPage /></DevOnlyRoute> },
      { path: 'products-tracker', element: <DevOnlyRoute><AdminProductsTrackerPage /></DevOnlyRoute> },
    ],
  },
])
