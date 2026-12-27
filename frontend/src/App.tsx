import React, { useEffect, useCallback } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from './stores/authStore'
import { useProjectStore } from './stores/projectStore'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { DashboardPage } from './pages/DashboardPage'
import { ProjectPage } from './pages/ProjectPage'
import { SettingsPage } from './pages/SettingsPage'
import { Layout } from './components/Layout'
import { ToastContainer } from './components/ToastContainer'
import { cn } from './lib/utils'

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuthStore()
  
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-dark-950">
        <div className="animate-pulse-slow text-primary-500">Loading...</div>
      </div>
    )
  }
  
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuthStore()
  
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-dark-950">
        <div className="animate-pulse-slow text-primary-500">Loading...</div>
      </div>
    )
  }
  
  return isAuthenticated ? <Navigate to="/" replace /> : <>{children}</>
}

export default function App() {
  const { fetchMe } = useAuthStore()
  const { fetchProject, fetchAgents, fetchTasks, fetchChatHistory, fetchFiles, fetchBuilds } = useProjectStore()
  
  // Initialize auth on app load
  useEffect(() => {
    fetchMe()
  }, [fetchMe])

  // Memoized onMount to prevent infinite re-renders
  const onMount = useCallback((id: number) => {
    fetchProject(id)
    fetchAgents(id)
    fetchTasks(id)
    fetchChatHistory(id)
    fetchFiles(id)
    fetchBuilds(id)
  }, [fetchProject, fetchAgents, fetchTasks, fetchChatHistory, fetchFiles, fetchBuilds])
  
  return (
    <div className="min-h-screen bg-dark-950 text-dark-50">
      <ToastContainer />
      <Routes>
        <Route path="/login" element={
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        } />
        <Route path="/register" element={
          <PublicRoute>
            <RegisterPage />
          </PublicRoute>
        } />
        <Route path="/" element={
          <PrivateRoute>
            <Layout>
              <DashboardPage />
            </Layout>
          </PrivateRoute>
        } />
        <Route path="/project/:id" element={
          <PrivateRoute>
            <Layout>
              <ProjectPage onMount={onMount} />
            </Layout>
          </PrivateRoute>
        } />
        <Route path="/settings" element={
          <PrivateRoute>
            <Layout>
              <SettingsPage />
            </Layout>
          </PrivateRoute>
        } />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}