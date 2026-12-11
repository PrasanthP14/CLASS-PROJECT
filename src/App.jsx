  import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
  import AppLayout from "./Components/AppLayout";
  import { AuthProvider } from "./Components/AuthProvider";
  import { useAuth } from "./Components/useAuth";
  import ProtectedRoute from "./Components/ProtectedRoute";
  import Login from "./pages/login";
  import Register from "./pages/register";
  import Dashboard from "./pages/dashboard";
  import AdminDashboard from "./admin/admindashboard";
  import Projects from "./pages/Projects";
  import ProjectDetails from "./pages/ProjectDetails";
  import MyTask from "./pages/MyTask";
  import Team from "./pages/team";
  import UserDetails from "./admin/userdetails";
  import Notifications from "./pages/notifications";
  import Reports from "./pages/reports";
  import Settings from "./pages/settings";
  import Teams from "./pages/Teams";
  import TeamDetails from "./pages/TeamDetails";

  function DashboardHome() {
    const { user } = useAuth();
    return user?.role === "admin" ? <AdminDashboard /> : <Dashboard />;
  }

  function AppRoutes() {
    return (
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardHome />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/projects/:id" element={<ProjectDetails />} />
            <Route path="/teams" element={<Teams />} />
            <Route path="/teams/:id" element={<TeamDetails />} />
            <Route path="/project" element={<Navigate to="/projects" replace />} />
            <Route path="/my-task" element={<MyTask />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/settings" element={<Settings />} />
            <Route element={<ProtectedRoute requiredRole="admin" />}>
              <Route path="/team" element={<Team />} />
              <Route path="/admin/users" element={<UserDetails />} />
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/admin/settings" element={<Settings />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/admin" element={<Navigate to="/dashboard" replace />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    );
  }

  function App() {
    return (
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    );
  }

  export default App;