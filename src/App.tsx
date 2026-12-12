import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ThemeProvider } from 'next-themes'
import { AuthProvider } from '@/hooks/use-auth'

import Layout from './components/Layout'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Index from './pages/Index'
import SalesDashboard from './pages/vendas/SalesDashboard'
import Leads from './pages/vendas/Leads'
import Clientes from './pages/vendas/Clientes'
import Tarefas from './pages/projetos/Tarefas'
import ProjectDashboard from './pages/projetos/ProjectDashboard'
import ProjectKanban from './pages/projetos/ProjectKanban'
import ProjectDetails from './pages/projetos/ProjectDetails'
import ExecutiveDashboard from './pages/dashboard/ExecutiveDashboard'
import Usuarios from './pages/admin/Usuarios'
import NotFound from './pages/NotFound'

const App = () => (
  <ThemeProvider defaultTheme="light" attribute="class" forcedTheme="light">
    <AuthProvider>
      <BrowserRouter>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route element={<Layout />}>
              <Route path="/" element={<Index />} />
              <Route path="/vendas/dashboard" element={<SalesDashboard />} />
              <Route path="/vendas/leads" element={<Leads />} />
              <Route path="/vendas/clientes" element={<Clientes />} />
              <Route path="/projetos/dashboard" element={<ProjectDashboard />} />
              <Route path="/projetos/kanban" element={<ProjectKanban />} />
              <Route path="/projetos/tarefas" element={<Tarefas />} />
              <Route path="/projetos/:id" element={<ProjectDetails />} />
              <Route path="/dashboard/executivo" element={<ExecutiveDashboard />} />
              <Route path="/usuarios" element={<Usuarios />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </TooltipProvider>
      </BrowserRouter>
    </AuthProvider>
  </ThemeProvider>
)

export default App
