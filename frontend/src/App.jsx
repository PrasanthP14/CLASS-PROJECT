import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'

import Login from './pages/login'
import Dashboard from './pages/dashboard'
import Calendar from './pages/calendar'
import Clients from './pages/clients'
import Settings from './pages/settings'
import Team from './pages/team'
import Register from './pages/register' 

function App() {
  return (
    <BrowserRouter>
      <Routes>

        <Route path="/" element={<Navigate to="/login" replace />} />

        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/clients" element={<Clients />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/team" element={<Team />} />
        <Route path="/register" element={<Register/>}/>
       

      </Routes>
    </BrowserRouter>
  )
}

export default App