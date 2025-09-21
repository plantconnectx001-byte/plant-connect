import React from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { KPICard } from '@/components/dashboard/KPICard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Users, 
  ClipboardList, 
  AlertTriangle, 
  Activity,
  Plus,
  Settings,
  Database,
  ShieldCheck
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

// Mock data
const mockRecentActivity = [
  {
    id: 1,
    user: 'John Technician',
    action: 'Completed checklist',
    target: 'Daily Safety Inspection',
    timestamp: '2024-01-20 10:30:00',
    type: 'completion'
  },
  {
    id: 2,
    user: 'Sarah Supervisor',
    action: 'Approved submission',
    target: 'Equipment Maintenance Check',
    timestamp: '2024-01-20 10:15:00',
    type: 'approval'
  },
  {
    id: 3,
    user: 'Admin User',
    action: 'Created new user',
    target: 'Mike Technician',
    timestamp: '2024-01-20 09:45:00',
    type: 'user_management'
  },
  {
    id: 4,
    user: 'Tech Support',
    action: 'Updated checklist',
    target: 'Environmental Monitoring',
    timestamp: '2024-01-20 09:30:00',
    type: 'system'
  }
];

const mockUserBreakdown = [
  { role: 'Technicians', count: 24, active: 22 },
  { role: 'Supervisors', count: 6, active: 6 },
  { role: 'Managers', count: 3, active: 3 },
  { role: 'Admins', count: 2, active: 2 },
];

export const AdminDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'completion': return <ClipboardList className="h-4 w-4 text-success" />;
      case 'approval': return <ShieldCheck className="h-4 w-4 text-primary" />;
      case 'user_management': return <Users className="h-4 w-4 text-warning-foreground" />;
      case 'system': return <Settings className="h-4 w-4 text-muted-foreground" />;
      default: return <Activity className="h-4 w-4" />;
    }
  };

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-3xl font-bold text-foreground">
          System Administration
        </h1>
        <p className="text-muted-foreground">
          Manage users, content, and system configuration
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Total Users"
          value={35}
          description="System-wide"
          icon={Users}
          trend={{ value: 6, isUpward: true }}
        />
        <KPICard
          title="Active Checklists"
          value={12}
          description="In library"
          icon={ClipboardList}
        />
        <KPICard
          title="Issues Reported"
          value={25}
          description="This month"
          icon={AlertTriangle}
          variant="warning"
        />
        <KPICard
          title="System Health"
          value="99%"
          description="Uptime"
          icon={Database}
          variant="success"
        />
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Administration Tools</CardTitle>
          <CardDescription>
            Quick access to system management functions
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Button onClick={() => navigate('/users')} className="flex items-center gap-2 h-auto p-4 flex-col">
              <Users className="h-6 w-6" />
              Manage Users
            </Button>
            <Button variant="outline" onClick={() => navigate('/locations')} className="flex items-center gap-2 h-auto p-4 flex-col">
              <Database className="h-6 w-6" />
              Locations
            </Button>
            <Button variant="outline" onClick={() => navigate('/checklist-library')} className="flex items-center gap-2 h-auto p-4 flex-col">
              <ClipboardList className="h-6 w-6" />
              Checklists
            </Button>
            <Button variant="outline" onClick={() => navigate('/settings')} className="flex items-center gap-2 h-auto p-4 flex-col">
              <Settings className="h-6 w-6" />
              Settings
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        {/* User Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              User Breakdown
            </CardTitle>
            <CardDescription>
              User distribution by role and activity status
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {mockUserBreakdown.map((roleData) => (
                <div key={roleData.role} className="flex items-center justify-between p-3 border border-border rounded-lg">
                  <div>
                    <h3 className="font-medium">{roleData.role}</h3>
                    <div className="text-sm text-muted-foreground">
                      {roleData.active} of {roleData.count} active
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold">{roleData.count}</div>
                    <Badge className={roleData.active === roleData.count ? 'status-approved' : 'bg-warning/10 text-warning-foreground border-warning/20'}>
                      {Math.round((roleData.active / roleData.count) * 100)}%
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Recent Activity
            </CardTitle>
            <CardDescription>
              Latest system events and user actions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {mockRecentActivity.map((activity) => (
                <div key={activity.id} className="flex items-start gap-3 p-3 border border-border rounded-lg">
                  <div className="mt-0.5">
                    {getActivityIcon(activity.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm">
                      <span className="font-medium">{activity.user}</span>
                      {' '}{activity.action}{' '}
                      <span className="font-medium">{activity.target}</span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {activity.timestamp}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-4 border-t border-border">
              <Button variant="outline" onClick={() => navigate('/activity-log')} className="w-full">
                View Full Activity Log
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};