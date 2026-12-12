import { Link, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  Briefcase,
  FolderKanban,
  TrendingUp,
  LayoutGrid,
  CheckSquare,
  PieChart,
  UserPlus,
} from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
} from '@/components/ui/sidebar'

const painel = [{ title: 'Painel Executivo', url: '/dashboard/executivo', icon: LayoutDashboard }]

const vendas = [
  { title: 'Visão geral', url: '/vendas/dashboard', icon: TrendingUp },
  { title: 'Pipeline (Kanban)', url: '/vendas/leads', icon: LayoutGrid },
  { title: 'Clientes', url: '/vendas/clientes', icon: Users },
]

const projetos = [
  { title: 'Visão geral', url: '/projetos/dashboard', icon: PieChart },
  { title: 'Kanban de cards', url: '/projetos/kanban', icon: FolderKanban },
  { title: 'Tarefas', url: '/projetos/tarefas', icon: CheckSquare },
]

const admin = [{ title: 'Usuários', url: '/usuarios', icon: UserPlus }]

function GrupoSidebar({
  label,
  items,
  pathname,
}: {
  label: string
  items: { title: string; url: string; icon: any }[]
  pathname: string
}) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton asChild isActive={pathname === item.url} tooltip={item.title}>
                <Link to={item.url}>
                  <item.icon />
                  <span>{item.title}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

export function AppSidebar() {
  const location = useLocation()

  return (
    <Sidebar variant="inset">
      <SidebarHeader className="flex items-center justify-center p-4">
        <div className="font-bold text-xl text-primary tracking-tight">CRM Empresarial</div>
      </SidebarHeader>
      <SidebarContent>
        <GrupoSidebar label="Painel" items={painel} pathname={location.pathname} />
        <GrupoSidebar label="Vendas" items={vendas} pathname={location.pathname} />
        <GrupoSidebar label="Projetos" items={projetos} pathname={location.pathname} />
        <GrupoSidebar label="Administração" items={admin} pathname={location.pathname} />
      </SidebarContent>
    </Sidebar>
  )
}
