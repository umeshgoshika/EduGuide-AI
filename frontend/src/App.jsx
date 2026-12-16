import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { auth } from './api.js'
import Landing from './pages/Landing.jsx'
import AuthPage from './pages/AuthPage.jsx'
import Chat from './pages/user/Chat.jsx'
import AdminLayout from './pages/admin/AdminLayout.jsx'
import Dashboard from './pages/admin/Dashboard.jsx'
import ApiIntegration from './pages/admin/ApiIntegration.jsx'
import Users from './pages/admin/Users.jsx'
import History from './pages/admin/History.jsx'

function Guard({ role, children }) {
  const a = auth.get()
  if (!a?.token) return <Navigate to={role === 'admin' ? '/admin/login' : '/login'} replace />
  if (a.user.role !== role) return <Navigate to={a.user.role === 'admin' ? '/admin' : '/chat'} replace />
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/signup" element={<AuthPage mode="signup" />} />
      <Route path="/admin/login" element={<AuthPage mode="admin" />} />
      <Route path="/chat" element={<Guard role="user"><Chat /></Guard>} />
      <Route path="/admin" element={<Guard role="admin"><AdminLayout /></Guard>}>
        <Route index element={<Dashboard />} />
        <Route path="api" element={<ApiIntegration />} />
        <Route path="users" element={<Users />} />
        <Route path="history" element={<History />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
