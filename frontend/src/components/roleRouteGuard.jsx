import { Navigate } from 'react-router-dom';
import { useAuthContext } from '../context/authContext';

export default function RoleRouteGuard({ requiredRole, children }) {
  const { isAdminAuthenticated, isPrinterAuthenticated } = useAuthContext();

  if (requiredRole === 'ADMIN' && !isAdminAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  if (requiredRole === 'PRINTER' && !isPrinterAuthenticated) {
    return <Navigate to="/printer-mode/login" replace />;
  }

  return children;
}
