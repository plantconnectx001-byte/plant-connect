import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { LoginForm } from "@/components/auth/LoginForm";
import { AppLayout } from "@/components/layout/AppLayout";
import { TechnicianDashboard } from "@/pages/dashboard/TechnicianDashboard";
import { SupervisorDashboard } from "@/pages/dashboard/SupervisorDashboard";
import { ManagerDashboard } from "@/pages/dashboard/ManagerDashboard";
import { AdminDashboard } from "@/pages/dashboard/AdminDashboard";
import { ChecklistList } from "@/pages/checklists/ChecklistList";
import { ChecklistForm } from "@/pages/checklists/ChecklistForm";
import { ChecklistView } from "@/pages/checklists/ChecklistView";
import { ManagerChecklists } from "@/pages/checklists/ManagerChecklists";
import { Logbook } from "@/pages/logbook/Logbook";
import { Submissions } from "@/pages/submissions/Submissions";
import { SubmissionPreview } from "@/pages/submissions/SubmissionPreview";
import { Issues } from "@/pages/issues/Issues";
import { UserManagement } from "@/pages/users/UserManagement";
import { Locations } from "@/pages/locations/Locations";
import { Equipment } from "@/pages/equipment/Equipment";
import { ActivityLog as OriginalActivityLog } from "@/pages/activity-log/ActivityLog";
import { ActivityLogbook } from "@/pages/logbook/ActivityLogbook";
import { SupervisorLogbook } from "@/pages/logbook/SupervisorLogbook";
import { Settings } from "@/pages/settings/Settings";
import { ChecklistLibrary } from "@/pages/checklist-library/ChecklistLibrary";
import { ChecklistEditor } from "@/pages/checklist-library/ChecklistEditor";
import { ChecklistAssignments } from "@/pages/checklist-library/ChecklistAssignments";
import ChecklistSubmissions from "@/pages/checklist-submissions/ChecklistSubmissions";
import { TeamManagement } from "@/pages/team/TeamManagement";
import { ActivityLog } from "@/pages/activity-log/ActivityLog";
import { TeamStructure } from "@/pages/admin/TeamStructure";
import { UserProfile } from "@/pages/profile/UserProfile";
import { DeactivatedUser } from "@/pages/auth/DeactivatedUser";
import { ResetPassword } from "@/pages/auth/ResetPassword";
import { Analytics } from "@/pages/analytics/Analytics";
import { Reports } from "@/pages/reports/Reports";
import { ManagerReports } from "@/pages/reports/ManagerReports";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  console.log('[Route] ProtectedRoute render', { pathname: location.pathname, isLoading, hasUser: !!user });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    console.log('[Route] ProtectedRoute no user -> redirect to /login', { from: location.pathname });
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  console.log('[Route] ProtectedRoute authorized, rendering children');
  return <AppLayout>{children}</AppLayout>;
};

const LoginRoute = () => {
  const { user, isLoading } = useAuth();
  const location = useLocation() as any;

  console.log('[Route] LoginRoute render', { isLoading, hasUser: !!user, from: location?.state?.from?.pathname });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (user) {
    const redirectTo = location?.state?.from?.pathname || "/dashboard";
    console.log('[Route] LoginRoute has user -> redirect', { redirectTo });
    return <Navigate to={redirectTo} replace />;
  }

  return <LoginForm />;
};

const DashboardRouter = () => {
  const { user } = useAuth();
  
  if (!user) return null;
  
  console.log('[Route] DashboardRouter select by role', { role: user.role });
  switch (user.role) {
    case 'technician':
      return <TechnicianDashboard />;
    case 'supervisor':
      return <SupervisorDashboard />;
    case 'manager':
      return <ManagerDashboard />;
    case 'admin':
      return <AdminDashboard />;
    default:
      console.warn('[Route] Unknown role, redirecting to /404', { role: (user as any).role });
      return <Navigate to="/404" replace />;
  }
};

const ChecklistsRouter = () => {
  const { user } = useAuth();
  
  if (!user) return null;
  
  console.log('[Route] ChecklistsRouter select by role', { role: user.role });
  switch (user.role) {
    case 'supervisor':
    case 'manager':
    case 'admin':
      return <ChecklistList />;
    default:
      console.warn('[Route] Unknown role, redirecting to /404', { role: (user as any).role });
      return <Navigate to="/404" replace />;
  }
};

const LogbookRouter = () => {
  const { user } = useAuth();
  
  if (!user) return null;
  
  console.log('[Route] LogbookRouter select by role', { role: user.role });
  switch (user.role) {
    case 'technician':
      return <ActivityLogbook />;
    case 'supervisor':
      return <ActivityLogbook />;
  
    default:
      console.warn('[Route] Unknown role, redirecting to /404', { role: (user as any).role });
      return <Navigate to="/404" replace />;
  }
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/login" element={<LoginRoute />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route 
              path="/dashboard" 
              element={
                <ProtectedRoute>
                  <DashboardRouter />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/checklists" 
              element={
                <ProtectedRoute>
                  <ChecklistsRouter />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/checklists/:id/execute" 
              element={
                <ProtectedRoute>
                  <ChecklistForm />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/checklists/:id/view" 
              element={
                <ProtectedRoute>
                  <ChecklistView />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/manager-checklists" 
              element={
                <ProtectedRoute>
                  <ManagerChecklists />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/logbook" 
              element={
                <ProtectedRoute>
                  <LogbookRouter />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/submissions" 
              element={
                <ProtectedRoute>
                  <Submissions />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/submissions/:id" 
              element={
                <ProtectedRoute>
                  <SubmissionPreview />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/issues" 
              element={
                <ProtectedRoute>
                  <Issues />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/users" 
              element={
                <ProtectedRoute>
                  <UserManagement />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/reports" 
              element={
                <ProtectedRoute>
                  <Reports />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/manager-reports" 
              element={
                <ProtectedRoute>
                  <ManagerReports />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/analytics" 
              element={
                <ProtectedRoute>
                  <Analytics />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/locations" 
              element={
                <ProtectedRoute>
                  <Locations />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/equipment" 
              element={
                <ProtectedRoute>
                  <Equipment />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/checklist-library" 
              element={
                <ProtectedRoute>
                  <ChecklistLibrary />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/checklist-library/new" 
              element={
                <ProtectedRoute>
                  <ChecklistEditor />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/checklist-library/:id/edit" 
              element={
                <ProtectedRoute>
                  <ChecklistEditor />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/checklist-assignments" 
              element={
                <ProtectedRoute>
                  <ChecklistAssignments />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/checklist-submissions" 
              element={
                <ProtectedRoute>
                  <ChecklistSubmissions />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/activity-log" 
              element={
                <ProtectedRoute>
                  <ActivityLogbook />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/team-management" 
              element={
                <ProtectedRoute>
                  <TeamManagement />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/team-structure" 
              element={
                <ProtectedRoute>
                  <TeamStructure />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/activity" 
              element={
                <ProtectedRoute>
                  <ActivityLog />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/profile" 
              element={
                <ProtectedRoute>
                  <UserProfile />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/settings" 
              element={
                <ProtectedRoute>
                  <Settings />
                </ProtectedRoute>
              } 
            />
            <Route path="/deactivated" element={<DeactivatedUser />} />
            <Route path="/test" element={<div className="p-8 text-center"><h1 className="text-2xl font-bold">SPA Routing Test - Working!</h1><p>If you can see this, the SPA routing is working correctly.</p></div>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
