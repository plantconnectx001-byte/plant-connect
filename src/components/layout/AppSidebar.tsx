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
  Activity,
  User
} from 'lucide-react';

const getNavigationItems = (userRole: string, userScope: any) => {
  const baseItems = [
    { title: 'Dashboard', url: '/dashboard', icon: LayoutDashboard },
    { title: 'Profile', url: '/profile', icon: User },
  ];

  const roleBasedItems = {
    technician: [
      { title: 'My Checklists', url: '/checklist-submissions', icon: ClipboardList },
      { title: 'Logbook', url: '/logbook', icon: BookOpen },
      { title: 'Submissions', url: '/submissions', icon: Send },
    ],
    supervisor: [
      { title: 'Team', url: '/team-management', icon: Users },
      { title: 'Checklists', url: '/checklist-library', icon: ClipboardList },
      { title: 'Assignments', url: '/checklist-assignments', icon: Users },
      { title: 'Submissions', url: '/submissions', icon: Send },
      { title: 'Issues', url: '/issues', icon: AlertTriangle },
      { title: 'Reports', url: '/reports', icon: FileText },
    ],
    manager: [
      { title: 'Team', url: '/team-management', icon: Users },
      { title: 'Checklists', url: '/checklist-library', icon: ClipboardList },
      { title: 'Assignments', url: '/checklist-assignments', icon: Users },
      { title: 'Submissions', url: '/submissions', icon: Send },
      { title: 'Issues', url: '/issues', icon: AlertTriangle },
      { title: 'Reports', url: '/reports', icon: FileText },
      { title: 'Analytics', url: '/analytics', icon: Activity },
    ],
    admin: [
      { title: 'Users', url: '/users', icon: Users },
      { title: 'Team Structure', url: '/team-structure', icon: Users },
      { title: 'Locations', url: '/locations', icon: MapPin },
      { title: 'Equipment', url: '/equipment', icon: Wrench },
      { title: 'Checklists', url: '/checklist-library', icon: ClipboardList },
      { title: 'Assignments', url: '/checklist-assignments', icon: Users },
      { title: 'Activity Log', url: '/activity', icon: Activity },
      { title: 'Settings', url: '/settings', icon: Settings },
    ],
  };

  return [...baseItems, ...(roleBasedItems[userRole as keyof typeof roleBasedItems] || [])];
};

export const AppSidebar = () => {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) return null;

  const items = getNavigationItems(user.role, user);

  const isActive = (path: string) => location.pathname === path;

  return (
    <Sidebar className="border-r border-border/60 bg-white">
      <SidebarContent>
        <div className="p-6 border-b border-border/60">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-bold">PC</div>
            <div>
              <h2 className="text-lg font-bold text-foreground">Plant Connect</h2>
              <p className="text-xs text-muted-foreground">{user.plant}</p>
            </div>
          </div>
        </div>

        <SidebarGroup>
          <SidebarGroupLabel className="text-muted-foreground">Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={isActive(item.url)} className="rounded-xl data-[active=true]:bg-primary data-[active=true]:text-primary-foreground hover:bg-muted/80 transition-colors">
                    <NavLink to={item.url} className="flex items-center gap-3 px-3 py-2">
                      <item.icon className="h-4 w-4" />
                      <span className="font-medium">{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <div className="mt-auto p-6 border-t border-border/60">
          <div className="p-3 rounded-xl bg-muted/60">
            <div className="text-xs text-muted-foreground">Logged in as</div>
            <div className="font-medium text-foreground">{user.name}</div>
            <div className="capitalize text-muted-foreground">{user.role}</div>
            {user.zone && <div className="text-xs text-muted-foreground">{user.zone}</div>}
          </div>
        </div>
      </SidebarContent>
    </Sidebar>
  );
};