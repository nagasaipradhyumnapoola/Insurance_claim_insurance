import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, homeFor, useAuth } from './lib/auth'
import Layout from './components/Layout'
import { Spinner } from './components/ui'
import Login from './pages/Login'
import ReviewerDashboard from './pages/ReviewerDashboard'
import HospitalDashboard from './pages/HospitalDashboard'
import NewClaim from './pages/NewClaim'
import ClaimDetail from './pages/ClaimDetail'
import Policies from './pages/Policies'
import Registry from './pages/Registry'
import Network from './pages/Network'
import Settings from './pages/Settings'

function Guard({ roles, children }: { roles?: string[]; children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="h-full grid place-items-center">
        <Spinner className="h-6 w-6 text-[--color-accent]" />
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user)} replace />
  return <>{children}</>
}

function Root() {
  const { user, loading } = useAuth()
  if (loading) return null
  return <Navigate to={user ? homeFor(user) : '/login'} replace />
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<Guard><Layout /></Guard>}>
          <Route path="/reviewer" element={
            <Guard roles={['REVIEWER', 'ADMIN']}><ReviewerDashboard /></Guard>} />
          <Route path="/network" element={
            <Guard roles={['REVIEWER', 'ADMIN']}><Network /></Guard>} />
          <Route path="/policies" element={
            <Guard roles={['REVIEWER', 'ADMIN']}><Policies /></Guard>} />
          <Route path="/registry" element={
            <Guard roles={['REVIEWER', 'ADMIN']}><Registry /></Guard>} />
          <Route path="/hospital" element={
            <Guard roles={['HOSPITAL', 'ADMIN']}><HospitalDashboard /></Guard>} />
          <Route path="/hospital/new" element={
            <Guard roles={['HOSPITAL', 'ADMIN']}><NewClaim /></Guard>} />
          <Route path="/claims/:id" element={<ClaimDetail />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
        <Route path="/" element={<Root />} />
        <Route path="*" element={<Root />} />
      </Routes>
    </AuthProvider>
  )
}
