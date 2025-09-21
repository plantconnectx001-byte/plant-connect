import React from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { NavLink, useLocation } from 'react-router-dom';
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { 
  LayoutDashboard, 
  ClipboardList, 
  BookOpen, 
  Send, 
  Users, 
  Settings, 
  MapPin, 
  Wrench,
  AlertTriangle,
  FileText,
  Activity
} from 'lucide-react';

const navigationItems = {
  technician: [
    { title: 'Dashboard', url: '/dashboard', icon: LayoutDashboard },
    { title: 'Checklists', url: '/checklists', icon: ClipboardList },
    { title: 'Logbook', url: '/logbook', icon: BookOpen },
    { title: 'Submissions', url: '/submissions', icon: Send },
  ],
  supervisor: [
    { title: 'Dashboard', url: '/dashboard', icon: LayoutDashboard },
    { title: 'Submissions', url: '/submissions', icon: Send },
    { title: 'Issues', url: '/issues', icon: AlertTriangle },
    { title: 'Reports', url: '/reports', icon: FileText },
  ],
  manager: [
    { title: 'Dashboard', url: '/dashboard', icon: LayoutDashboard },
    { title: 'Submissions', url: '/submissions', icon: Send },
    { title: 'Issues', url: '/issues', icon: AlertTriangle },
    { title: 'Reports', url: '/reports', icon: FileText },
    { title: 'Analytics', url: '/analytics', icon: Activity },
  ],
  admin: [
    { title: 'Dashboard', url: '/dashboard', icon: LayoutDashboard },
    { title: 'Users', url: '/users', icon: Users },
    { title: 'Locations', url: '/locations', icon: MapPin },
    { title: 'Equipment', url: '/equipment', icon: Wrench },
    { title: 'Checklists', url: '/checklist-library', icon: ClipboardList },
    { title: 'Activity Log', url: '/activity-log', icon: Activity },
    { title: 'Settings', url: '/settings', icon: Settings },
  ],
};

export const AppSidebar = () => {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) return null;

  const items = navigationItems[user.role] || [];

  const isActive = (path: string) => location.pathname === path;

  return (
    <Sidebar className="border-r border-border">
      <SidebarContent>
        <div className="p-6 border-b border-border">
          <h2 className="text-lg font-semibold text-foreground">PlantOps</h2>
          <p className="text-sm text-muted-foreground">{user.plant}</p>
        </div>

        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={isActive(item.url)}>
                    <NavLink to={item.url} className="flex items-center gap-3">
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <div className="mt-auto p-6 border-t border-border">
          <div className="text-xs text-muted-foreground">
            <div>Logged in as</div>
            <div className="font-medium text-foreground">{user.name}</div>
            <div className="capitalize">{user.role}</div>
            {user.zone && <div>{user.zone}</div>}
          </div>
        </div>
      </SidebarContent>
    </Sidebar>
  );
};