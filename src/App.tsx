import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import { isSupabaseConfigured } from '@/lib/supabase';
import { AdminRoute, ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppLayout } from '@/components/layout/AppLayout';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ProductsPage } from '@/pages/ProductsPage';
import { ProductDetailPage } from '@/pages/ProductDetailPage';
import { MovementsPage } from '@/pages/MovementsPage';
import { AlertsPage } from '@/pages/AlertsPage';
import { CategoriesPage } from '@/pages/CategoriesPage';
import { SuppliersPage } from '@/pages/SuppliersPage';
import { SupplierDetailPage } from '@/pages/SupplierDetailPage';
import { UsersPage } from '@/pages/UsersPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { ConfigMissingPage, NotFoundPage } from '@/pages/SystemPages';

export default function App() {
  if (!isSupabaseConfigured) return <ConfigMissingPage />;

  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="productos" element={<ProductsPage />} />
              <Route path="productos/:id" element={<ProductDetailPage />} />
              <Route path="movimientos" element={<MovementsPage />} />
              <Route path="alertas" element={<AlertsPage />} />
              <Route path="categorias" element={<AdminRoute><CategoriesPage /></AdminRoute>} />
              <Route path="proveedores" element={<AdminRoute><SuppliersPage /></AdminRoute>} />
              <Route path="proveedores/:id" element={<AdminRoute><SupplierDetailPage /></AdminRoute>} />
              <Route path="usuarios" element={<AdminRoute><UsersPage /></AdminRoute>} />
              <Route path="configuracion" element={<SettingsPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
