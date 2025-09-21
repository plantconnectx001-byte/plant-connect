import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { LoginForm } from "@/components/auth/LoginForm";
import { AppLayout } from "@/components/layout/AppLayout";
import { TechnicianDashboard } from "@/pages/dashboard/TechnicianDashboard";
import { SupervisorDashboard } from "@/pages/dashboard/SupervisorDashboard";
import { ManagerDashboard } from "@/pages/dashboard/ManagerDashboard";
import { AdminDashboard } from "@/pages/dashboard/AdminDashboard";
import { ChecklistList } from "@/pages/checklists/ChecklistList";
import { ChecklistForm } from "@/pages/checklists/ChecklistForm";
import { Logbook } from "@/pages/logbook/Logbook";
import { Submissions } from "@/pages/submissions/Submissions";
import { Issues } from "@/pages/issues/Issues";
import { UserManagement } from "@/pages/users/UserManagement";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, isLoading } = useAuth();
  
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }
  
  if (!user) {
    return <LoginForm />;
  }
  
  return <AppLayout>{children}</AppLayout>;
};

const DashboardRouter = () => {
  const { user } = useAuth();
  
  if (!user) return null;
  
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
                  <ChecklistList />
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
              path="/logbook" 
              element={
                <ProtectedRoute>
                  <Logbook />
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
                  <div className="p-6">
                    <h1 className="text-2xl font-bold">Reports</h1>
                    <p className="text-muted-foreground">Generate and view reports</p>
                  </div>
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/analytics" 
              element={
                <ProtectedRoute>
                  <div className="p-6">
                    <h1 className="text-2xl font-bold">Analytics</h1>
                    <p className="text-muted-foreground">View performance analytics</p>
                  </div>
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/locations" 
              element={
                <ProtectedRoute>
                  <div className="p-6">
                    <h1 className="text-2xl font-bold">Location Management</h1>
                    <p className="text-muted-foreground">Manage plants, zones, and areas</p>
                  </div>
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/equipment" 
              element={
                <ProtectedRoute>
                  <div className="p-6">
                    <h1 className="text-2xl font-bold">Equipment Management</h1>
                    <p className="text-muted-foreground">Manage equipment inventory</p>
                  </div>
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/checklist-library" 
              element={
                <ProtectedRoute>
                  <div className="p-6">
                    <h1 className="text-2xl font-bold">Checklist Library</h1>
                    <p className="text-muted-foreground">Manage checklist templates</p>
                  </div>
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/activity-log" 
              element={
                <ProtectedRoute>
                  <div className="p-6">
                    <h1 className="text-2xl font-bold">Activity Log</h1>
                    <p className="text-muted-foreground">View system activity logs</p>
                  </div>
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/settings" 
              element={
                <ProtectedRoute>
                  <div className="p-6">
                    <h1 className="text-2xl font-bold">Settings</h1>
                    <p className="text-muted-foreground">Configure system settings</p>
                  </div>
                </ProtectedRoute>
              } 
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
