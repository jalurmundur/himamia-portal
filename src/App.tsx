import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import {
  RequireAdmin,
  RequireApproved,
  RequireAuth,
} from './components/guards/RouteGuards';
import { InternalLayout } from './components/layout/InternalLayout';
import { PublicLayout } from './components/layout/PublicLayout';
import { AuthProvider } from './contexts/AuthContext';
import { PeriodProvider } from './contexts/PeriodContext';
import { AboutPage } from './pages/AboutPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { AdminAuditLogPage } from './pages/admin/AdminAuditLogPage';
import { AdminPeriodsPage } from './pages/admin/AdminPeriodsPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminVerificationPage } from './pages/admin/AdminVerificationPage';
import { AnnouncementsPage } from './pages/AnnouncementsPage';
import { DepartmentDetailPage } from './pages/DepartmentDetailPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { DocumentationPage } from './pages/DocumentationPage';
import { FinanceBillsPage } from './pages/finance/FinanceBillsPage';
import { FinanceExportPage } from './pages/finance/FinanceExportPage';
import { FinanceFundsPage } from './pages/finance/FinanceFundsPage';
import { FinanceLayout } from './pages/finance/FinanceLayout';
import { FinanceOverviewPage } from './pages/finance/FinanceOverviewPage';
import { FinanceTransactionsPage } from './pages/finance/FinanceTransactionsPage';
import { HomePage } from './pages/HomePage';
import { AnnouncementsInternalPage } from './pages/internal/AnnouncementsInternalPage';
import { AttendanceHomePage } from './pages/internal/AttendanceHomePage';
import { AwardsPage } from './pages/internal/AwardsPage';
import { DashboardPage } from './pages/internal/DashboardPage';
import { DepartmentsInternalPage } from './pages/internal/DepartmentsInternalPage';
import { DepartmentWorkspacePage } from './pages/internal/DepartmentWorkspacePage';
import { EventAttendancePage } from './pages/internal/EventAttendancePage';
import { EventDetailPage } from './pages/internal/EventDetailPage';
import { EventsInternalPage } from './pages/internal/EventsInternalPage';
import { LeaveRequestsPage } from './pages/internal/LeaveRequestsPage';
import { NotificationsPage } from './pages/internal/NotificationsPage';
import { ProfilePage } from './pages/internal/ProfilePage';
import { SecretaryPage } from './pages/internal/SecretaryPage';
import { WorkProgramsInternalPage } from './pages/internal/WorkProgramsInternalPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PendingVerificationPage } from './pages/PendingVerificationPage';
import { RegisterPage } from './pages/RegisterPage';
import { WorkProgramsPage } from './pages/WorkProgramsPage';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <PeriodProvider>
          <BrowserRouter>
            <Routes>
              {/* Area Publik */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/tentang" element={<AboutPage />} />
                <Route path="/bidang" element={<DepartmentsPage />} />
                <Route path="/bidang/:slug" element={<DepartmentDetailPage />} />
                <Route path="/program-kerja" element={<WorkProgramsPage />} />
                <Route path="/prestasi" element={<AchievementsPage />} />
                <Route path="/dokumentasi" element={<DocumentationPage />} />
                <Route path="/pengumuman" element={<AnnouncementsPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>

              {/* Area Autentikasi (NIM & Password, tanpa email) */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/daftar" element={<RegisterPage />} />

              {/* Gerbang Menunggu Verifikasi Admin */}
              <Route element={<RequireAuth />}>
                <Route path="/menunggu-verifikasi" element={<PendingVerificationPage />} />
              </Route>

              {/* Area Internal (Wajib Login + Disetujui Admin) */}
              <Route element={<RequireApproved />}>
                <Route element={<InternalLayout />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/kegiatan" element={<EventsInternalPage />} />
                  <Route path="/kegiatan/:id" element={<EventDetailPage />} />
                  <Route path="/absensi" element={<AttendanceHomePage />} />
                  <Route path="/absensi/kegiatan/:id" element={<EventAttendancePage />} />
                  <Route path="/absensi/izin" element={<LeaveRequestsPage />} />

                  {/* Satu Menu Utama Keuangan dengan 7 Submenu */}
                  <Route path="/keuangan" element={<FinanceLayout />}>
                    <Route index element={<FinanceOverviewPage />} />
                    <Route path="kas-utama" element={<FinanceFundsPage mode="main" />} />
                    <Route path="kas-kegiatan" element={<FinanceFundsPage mode="event" />} />
                    <Route path="kas-kegiatan/:eventId" element={<FinanceFundsPage mode="event" />} />
                    <Route path="tagihan" element={<FinanceBillsPage />} />
                    <Route path="pemasukan" element={<FinanceTransactionsPage type="income" />} />
                    <Route path="pengeluaran" element={<FinanceTransactionsPage type="expense" />} />
                    <Route path="laporan" element={<FinanceExportPage />} />
                  </Route>

                  <Route path="/bidang-internal" element={<DepartmentsInternalPage />} />
                  <Route path="/bidang-internal/:slug" element={<DepartmentWorkspacePage />} />
                  <Route path="/program-kerja-internal" element={<WorkProgramsInternalPage />} />
                  <Route path="/awards" element={<AwardsPage />} />
                  <Route path="/administrasi" element={<SecretaryPage />} />
                  <Route path="/pengumuman-internal" element={<AnnouncementsInternalPage />} />
                  <Route path="/notifikasi" element={<NotificationsPage />} />
                  <Route path="/profil" element={<ProfilePage />} />

                  {/* Panel Khusus Admin / Super Admin */}
                  <Route element={<RequireAdmin />}>
                    <Route path="/admin/verifikasi-akun" element={<AdminVerificationPage />} />
                    <Route path="/admin/pengguna" element={<AdminUsersPage />} />
                    <Route path="/admin/periode" element={<AdminPeriodsPage />} />
                    <Route path="/admin/audit-log" element={<AdminAuditLogPage />} />
                  </Route>
                </Route>
              </Route>
            </Routes>
          </BrowserRouter>
        </PeriodProvider>
      </AuthProvider>
    </MotionConfig>
  );
}
