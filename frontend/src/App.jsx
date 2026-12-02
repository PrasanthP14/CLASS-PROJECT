  import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'

  import Login from './pages/login'
  import Dashboard from './pages/dashboard'
  import Calender from './pages/calendar'
  import Clients from './pages/clients'
  import Settings from './pages/settings'
  import Team from './pages/team'
  import Register from './pages/register' 
  import Projects from './pages/Projects'
  import Admin from './admin/adminlayout'
  import AdminDashboard from './admin/admindashboard'
  import AdminSettings from './admin/settings'
  import Userdetails from './admin/userdetails'
  import adminlayout from './admin/adminlayout'

  function App() {
    return (
      <BrowserRouter>
        <Routes>

          <Route path="/" element={<Navigate to="/login" replace />} />

          <Route path="/login" element={<Login />} />
          <Route path="/project" element={<Projects />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/calender" element={<Calender />} />
          <Route path="/calendar" element={<Calender />} />
          <Route path="/clients" element={<Clients />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/team" element={<Team />} />
          <Route path="/register" element={<Register/>}/>
          <Route path="/admin" element={<Admin />}>
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="settings" element={<AdminSettings />} />
            <Route path="userdetails" element={<Userdetails />} />
            <Route path ="layout" element={<layout />} />
          </Route>
        

        </Routes>
      </BrowserRouter>
    )
  }

  export default App