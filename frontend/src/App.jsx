// All the pages of Ora and their addresses.
import { Navigate, Route, Routes } from 'react-router-dom'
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
import SalonPage from './pages/SalonPage.jsx'
import ManageBooking from './pages/ManageBooking.jsx'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />
      <Route path="/dashboard" element={<DashboardLayout />}>
        <Route index element={<Calendar />} />
        <Route path="services" element={<Services />} />
        <Route path="team" element={<Team />} />
        <Route path="hours" element={<Hours />} />
        <Route path="page" element={<PageDesign />} />
        <Route path="rules" element={<Rules />} />
        <Route path="chat" element={<Chatbot />} />
        <Route path="clients" element={<Clients />} />
      </Route>
      {/* The client's "manage my booking" link from the confirmation */}
      <Route path="/b/:token" element={<ManageBooking />} />
      {/* Each salon's booking page: ora-booking.com/studio-nails */}
      <Route path="/:slug" element={<SalonPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
