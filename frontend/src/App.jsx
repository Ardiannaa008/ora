// All the pages of Ora, their addresses, and which role may open them.
import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, RequireRole } from './auth.jsx'
import Landing from './pages/Landing.jsx'
import { Login, Register } from './pages/Auth.jsx'
import DashboardLayout from './pages/dashboard/DashboardLayout.jsx'
import Calendar from './pages/dashboard/Calendar.jsx'
import Services from './pages/dashboard/Services.jsx'
import Team from './pages/dashboard/Team.jsx'
import Hours from './pages/dashboard/Hours.jsx'
import PageDesign from './pages/dashboard/PageDesign.jsx'
import Rules from './pages/dashboard/Rules.jsx'
import Chatbot from './pages/dashboard/Chatbot.jsx'
import Clients from './pages/dashboard/Clients.jsx'
import { StaffLayout, MyDay, MyTimeOff } from './pages/staff/Staff.jsx'
import Admin from './pages/admin/Admin.jsx'
import SalonPage from './pages/SalonPage.jsx'
import ManageBooking from './pages/ManageBooking.jsx'

function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public: Ora's landing page, sign up, sign in */}
        <Route path="/" element={<Landing />} />
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />

        {/* Owner only */}
        <Route path="/dashboard" element={<RequireRole roles={['owner']}><DashboardLayout /></RequireRole>}>
          <Route index element={<Calendar />} />
          <Route path="services" element={<Services />} />
          <Route path="team" element={<Team />} />
          <Route path="hours" element={<Hours />} />
          <Route path="page" element={<PageDesign />} />
          <Route path="rules" element={<Rules />} />
          <Route path="chat" element={<Chatbot />} />
          <Route path="clients" element={<Clients />} />
        </Route>

        {/* Staff (the owner may open it too, to see their own day) */}
        <Route path="/staff" element={<RequireRole roles={['staff', 'owner']}><StaffLayout /></RequireRole>}>
          <Route index element={<MyDay />} />
          <Route path="time-off" element={<MyTimeOff />} />
        </Route>

        {/* Platform admin only */}
        <Route path="/admin" element={<RequireRole roles={['admin']}><Admin /></RequireRole>} />

        {/* Public on purpose: clients book without an account (docs/flow-1.md) */}
        <Route path="/b/:token" element={<ManageBooking />} />
        <Route path="/:slug" element={<SalonPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  )
}

export default App
