import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';

import VisitorDashboard from './pages/visitor/VisitorDashboard';
import DepartmentDetailPage from './pages/visitor/DepartmentDetailPage';
import MyTokensPage from './pages/visitor/MyTokensPage';
import TokenTrackingPage from './pages/visitor/TokenTrackingPage';

import StaffDashboard from './pages/staff/StaffDashboard';
import StaffQueuePage from './pages/staff/StaffQueuePage';
import StaffHistoryPage from './pages/staff/StaffHistoryPage';

import AdminDashboard from './pages/admin/AdminDashboard';
import AdminDepartmentsPage from './pages/admin/AdminDepartmentsPage';
import AdminStaffPage from './pages/admin/AdminStaffPage';
import AdminTokensPage from './pages/admin/AdminTokensPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="app-shell">
          <Navbar />
          <main className="main-container">
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* Visitor Routes */}
              <Route
                path="/visitor"
                element={
                  <ProtectedRoute allowedRoles={['VISITOR']}>
                    <VisitorDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/visitor/departments/:id"
                element={
                  <ProtectedRoute allowedRoles={['VISITOR']}>
                    <DepartmentDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/visitor/tokens"
                element={
                  <ProtectedRoute allowedRoles={['VISITOR']}>
                    <MyTokensPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/visitor/tokens/:id"
                element={
                  <ProtectedRoute allowedRoles={['VISITOR', 'STAFF', 'ADMIN']}>
                    <TokenTrackingPage />
                  </ProtectedRoute>
                }
              />

              {/* Staff Routes */}
              <Route
                path="/staff"
                element={
                  <ProtectedRoute allowedRoles={['STAFF']}>
                    <StaffDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/staff/queue/:departmentId"
                element={
                  <ProtectedRoute allowedRoles={['STAFF']}>
                    <StaffQueuePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/staff/history/:departmentId"
                element={
                  <ProtectedRoute allowedRoles={['STAFF']}>
                    <StaffHistoryPage />
                  </ProtectedRoute>
                }
              />

              {/* Admin Routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/departments"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminDepartmentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/staff"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminStaffPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/tokens"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminTokensPage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <footer className="footer">
            QueueLess — Smart Queue and Appointment Management System (Academic FSD Prototype)
          </footer>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
