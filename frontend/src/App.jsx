import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/authContext';
import { OrderProvider } from './context/orderContext';
import { PrinterProvider } from './context/printerContext';
import RoleRouteGuard from './components/roleRouteGuard';
import ToastContainer from './components/toastContainer';
import CustomerPage from './pages/customer/customerPage';
import MyOrdersPage from './pages/customer/myOrdersPage';
import OrderDetailPage from './pages/customer/orderDetailPage';
import AdminLoginPage from './pages/admin/adminLoginPage';
import AdminPage from './pages/admin/adminPage';
import PrinterLoginPage from './pages/printerMode/printerLoginPage';
import PrinterModePage from './pages/printerMode/printerModePage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <OrderProvider>
          <PrinterProvider>
            <div className="min-h-screen bg-cream text-charcoal">
              <Routes>
                {/* Halaman Utama Publik: Khusus Web Pemesanan Pelanggan (Guest Mode) */}
                <Route path="/" element={<CustomerPage />} />
                <Route path="/orders" element={<MyOrdersPage />} />
                <Route path="/order/:orderId" element={<OrderDetailPage />} />

                {/* Autentikasi & Rute Terbatas Dashboard Admin */}
                <Route path="/admin/login" element={<AdminLoginPage />} />
                <Route
                  path="/admin"
                  element={
                    <RoleRouteGuard requiredRole="ADMIN">
                      <AdminPage />
                    </RoleRouteGuard>
                  }
                />

                {/* Autentikasi & Rute Terbatas Mode Printer (HP Android Toko) */}
                <Route path="/printer-mode/login" element={<PrinterLoginPage />} />
                <Route
                  path="/printer-mode"
                  element={
                    <RoleRouteGuard requiredRole="PRINTER">
                      <PrinterModePage />
                    </RoleRouteGuard>
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              <ToastContainer />
            </div>
          </PrinterProvider>
        </OrderProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
