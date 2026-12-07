import { lazy, Suspense, useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import ProtectedRoute from "./auth/ProtectedRoute.jsx";
import Footer from "./components/Footer.jsx";
import Navbar from "./components/Navbar.jsx";
import { AuthStatusNotice } from "./context/AuthContext.jsx";
import About from "./pages/About.jsx";
import Contact from "./pages/Contact.jsx";
import ComingSoon from "./pages/ComingSoon.jsx";
import Home from "./pages/Home.jsx";
import Properties from "./pages/Properties.jsx";
import AdminLoginPage from "./pages/auth/AdminLoginPage.jsx";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage.jsx";
import LoginPage from "./pages/auth/LoginPage.jsx";
import RegisterPage from "./pages/auth/RegisterPage.jsx";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage.jsx";
const OwnerPropertiesPage = lazy(() => import("./pages/owner/OwnerPropertiesPage.jsx"));
const AddPropertyPage = lazy(() => import("./pages/owner/AddPropertyPage.jsx"));
const EditPropertyPage = lazy(() => import("./pages/owner/EditPropertyPage.jsx"));
import OwnerLayout from "./layouts/OwnerLayout.jsx";
const OwnerDashboard = lazy(() => import("./pages/owner/OwnerDashboard.jsx"));
const OwnerAnalytics = lazy(() => import("./pages/owner/OwnerAnalytics.jsx"));
const OwnerInquiriesPage = lazy(() => import("./pages/owner/OwnerInquiriesPage.jsx"));
const OwnerInquiryDetailsPage = lazy(() => import("./pages/owner/OwnerInquiryDetailsPage.jsx"));
const OwnerProfilePage = lazy(() => import("./pages/owner/OwnerProfilePage.jsx"));
const OwnerSettingsPage = lazy(() => import("./pages/owner/OwnerSettingsPage.jsx"));
const AdminPropertiesPage = lazy(() => import("./pages/admin/AdminPropertiesPage.jsx"));
const AdminPropertyReviewPage = lazy(() => import("./pages/admin/AdminPropertyReviewPage.jsx"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard.jsx"));
const AdminUsersPage = lazy(() => import("./pages/admin/AdminUsersPage.jsx"));
const AdminInquiriesPage = lazy(() => import("./pages/admin/AdminInquiriesPage.jsx"));
const AdminInquiryDetailsPage = lazy(() => import("./pages/admin/AdminInquiryDetailsPage.jsx"));
const AdminAnalyticsPage = lazy(() => import("./pages/admin/AdminAnalyticsPage.jsx"));
const AdminAuditLogsPage = lazy(() => import("./pages/admin/AdminAuditLogsPage.jsx"));
const AdminProfilePage = lazy(() => import("./pages/admin/AdminProfilePage.jsx"));
const AdminSettingsPage = lazy(() => import("./pages/admin/AdminSettingsPage.jsx"));
const CustomerDashboard = lazy(() => import("./pages/customer/CustomerDashboard.jsx"));
const CustomerProfilePage = lazy(() => import("./pages/customer/CustomerProfilePage.jsx"));
const CustomerFavoritesPage = lazy(() => import("./pages/customer/CustomerFavoritesPage.jsx"));
const RecentlyViewedPage = lazy(() => import("./pages/customer/RecentlyViewedPage.jsx"));
const CustomerSettingsPage = lazy(() => import("./pages/customer/CustomerSettingsPage.jsx"));

export default function App() {
  const location = useLocation();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) {
      window.scrollTo(0, 0);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [location.pathname, reduceMotion]);

  return (
    <>
      <Navbar />
      <AuthStatusNotice />
      <main>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: reduceMotion ? 0 : 0.22 }}
          >
            <Suspense fallback={<div className="sr-only" role="status">Loading page…</div>}>
            <Routes location={location}>
              <Route path="/" element={<Home />} />
              <Route path="/properties" element={<Properties />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/register/customer" element={<RegisterPage />} />
              <Route path="/register/owner" element={<RegisterPage accountType="owner" />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/customer/portal" element={<ProtectedRoute allowedRoles={["customer"]}><Navigate to="/customer/dashboard" replace /></ProtectedRoute>} />
              <Route path="/customer/dashboard" element={<ProtectedRoute allowedRoles={["customer"]}><CustomerDashboard /></ProtectedRoute>} />
              <Route path="/customer/profile" element={<ProtectedRoute allowedRoles={["customer"]}><CustomerProfilePage /></ProtectedRoute>} />
              <Route path="/customer/favorites" element={<ProtectedRoute allowedRoles={["customer"]}><CustomerFavoritesPage /></ProtectedRoute>} />
              <Route path="/customer/recently-viewed" element={<ProtectedRoute allowedRoles={["customer"]}><RecentlyViewedPage /></ProtectedRoute>} />
              <Route path="/customer/settings" element={<ProtectedRoute allowedRoles={["customer"]}><CustomerSettingsPage /></ProtectedRoute>} />
              <Route path="/owner" element={<ProtectedRoute allowedRoles={["owner"]}><Navigate to="/owner/dashboard" replace /></ProtectedRoute>} />
              <Route path="/owner/portal" element={<ProtectedRoute allowedRoles={["owner"]}><Navigate to="/owner/dashboard" replace /></ProtectedRoute>} />
              <Route path="/owner/dashboard" element={<ProtectedRoute allowedRoles={["owner"]}><OwnerDashboard /></ProtectedRoute>} />
              <Route path="/owner/analytics" element={<ProtectedRoute allowedRoles={["owner"]}><OwnerAnalytics /></ProtectedRoute>} />
              <Route path="/owner/properties" element={<ProtectedRoute allowedRoles={["owner"]}><OwnerLayout hideHeading><OwnerPropertiesPage /></OwnerLayout></ProtectedRoute>} />
              <Route path="/owner/properties/new" element={<ProtectedRoute allowedRoles={["owner"]}><OwnerLayout hideHeading><AddPropertyPage /></OwnerLayout></ProtectedRoute>} />
              <Route path="/owner/properties/:id/edit" element={<ProtectedRoute allowedRoles={["owner"]}><OwnerLayout hideHeading><EditPropertyPage /></OwnerLayout></ProtectedRoute>} />
              <Route path="/owner/inquiries" element={<ProtectedRoute allowedRoles={["owner"]}><OwnerInquiriesPage /></ProtectedRoute>} />
              <Route path="/owner/inquiries/:id" element={<ProtectedRoute allowedRoles={["owner"]}><OwnerInquiryDetailsPage /></ProtectedRoute>} />
              <Route path="/owner/profile" element={<ProtectedRoute allowedRoles={["owner"]}><OwnerProfilePage /></ProtectedRoute>} />
              <Route path="/owner/settings" element={<ProtectedRoute allowedRoles={["owner"]}><OwnerSettingsPage /></ProtectedRoute>} />
              <Route path="/admin/portal" element={<ProtectedRoute allowedRoles={["admin"]}><Navigate to="/admin/dashboard" replace /></ProtectedRoute>} />
              <Route path="/admin/dashboard" element={<ProtectedRoute allowedRoles={["admin"]}><AdminDashboard /></ProtectedRoute>} />
              <Route path="/admin/users" element={<ProtectedRoute allowedRoles={["admin"]}><AdminUsersPage /></ProtectedRoute>} />
              <Route path="/admin/owners" element={<ProtectedRoute allowedRoles={["admin"]}><AdminUsersPage role="owner" /></ProtectedRoute>} />
              <Route path="/admin/customers" element={<ProtectedRoute allowedRoles={["admin"]}><AdminUsersPage role="customer" /></ProtectedRoute>} />
              <Route path="/admin/properties" element={<ProtectedRoute allowedRoles={["admin"]}><AdminPropertiesPage /></ProtectedRoute>} />
              <Route path="/admin/inquiries" element={<ProtectedRoute allowedRoles={["admin"]}><AdminInquiriesPage /></ProtectedRoute>} />
              <Route path="/admin/inquiries/:id" element={<ProtectedRoute allowedRoles={["admin"]}><AdminInquiryDetailsPage /></ProtectedRoute>} />
              <Route path="/admin/analytics" element={<ProtectedRoute allowedRoles={["admin"]}><AdminAnalyticsPage /></ProtectedRoute>} />
              <Route path="/admin/audit-logs" element={<ProtectedRoute allowedRoles={["admin"]}><AdminAuditLogsPage /></ProtectedRoute>} />
              <Route path="/admin/profile" element={<ProtectedRoute allowedRoles={["admin"]}><AdminProfilePage /></ProtectedRoute>} />
              <Route path="/admin/settings" element={<ProtectedRoute allowedRoles={["admin"]}><AdminSettingsPage /></ProtectedRoute>} />
              <Route path="/admin/properties/pending" element={<ProtectedRoute allowedRoles={["admin"]}><AdminPropertiesPage /></ProtectedRoute>} />
              <Route path="/admin/properties/:id" element={<ProtectedRoute allowedRoles={["admin"]}><AdminPropertyReviewPage /></ProtectedRoute>} />
              <Route path="/unauthorized" element={<ComingSoon kind="unauthorized" />} />
              <Route path="/list-property" element={<ComingSoon kind="listing" />} />
              <Route path="/privacy-policy" element={<ComingSoon kind="privacy" />} />
              <Route path="/terms" element={<ComingSoon kind="terms" />} />
              <Route path="*" element={<ComingSoon />} />
            </Routes>
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />
    </>
  );
}
