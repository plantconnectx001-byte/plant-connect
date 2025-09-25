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
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent } from '@/components/ui/chart';
import { Line, LineChart, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell } from 'recharts';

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

const issuesByDay = [
  { day: 'Mon', issues: 8 },
  { day: 'Tue', issues: 9 },
  { day: 'Wed', issues: 15 },
  { day: 'Thu', issues: 12 },
  { day: 'Fri', issues: 22 },
  { day: 'Sat', issues: 28 },
  { day: 'Sun', issues: 26 },
];

const userBreakdownPie = [
  { name: 'Technician', value: 60, color: '#6366F1' },
  { name: 'Supervisor', value: 30, color: '#22C55E' },
  { name: 'Manager', value: 20, color: '#F59E0B' },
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
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Admin Dashboard</h1>
          <p className="text-muted-foreground">Updated today at 10:32 AM</p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => navigate('/users')} className="rounded-xl">
            Create User
          </Button>
          <Button variant="outline" onClick={() => navigate('/checklist-library')} className="rounded-xl">
            Create Checklist template
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Active Users"
          value={1245}
          description={<span><span className="text-success">↑ 40%</span> vs last week</span> as any}
          icon={Users}
          trend={{ value: 40, isUpward: true }}
          variant="success"
        />
        <KPICard
          title="Checklists in Progress"
          value={312}
          description={<span><span className="text-destructive">↓ 10%</span> vs last week</span> as any}
          icon={ClipboardList}
          trend={{ value: 10, isUpward: false }}
          variant="warning"
        />
        <KPICard
          title="Completed Checklists"
          value={890}
          description={<span className="text-muted-foreground">4,350 completed this week</span> as any}
          icon={Database}
          variant="success"
        />
        <KPICard
          title="Issues Reported"
          value={74}
          description={<span className="text-muted-foreground">402 issues this week</span> as any}
          icon={AlertTriangle}
          variant="destructive"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Issues by Time (Line) */}
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle>Issues by Time</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer
              className="h-64"
              config={{
                issues: { label: 'Issues', color: 'hsl(var(--primary))' },
              }}
            >
              <LineChart data={issuesByDay}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="day" />
                <YAxis />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line type="monotone" dataKey="issues" stroke="var(--color-issues)" strokeWidth={2} dot={false} />
              </LineChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* User Breakdown (Pie) */}
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle>User Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer
              className="h-64"
              config={{
                Technician: { label: 'Technician', color: '#6366F1' },
                Supervisor: { label: 'Supervisor', color: '#22C55E' },
                Manager: { label: 'Manager', color: '#F59E0B' },
              }}
            >
              <PieChart>
                <Pie data={userBreakdownPie} dataKey="value" nameKey="name" outerRadius={90} innerRadius={60} stroke="none">
                  {userBreakdownPie.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <ChartLegend content={<ChartLegendContent />} />
                <ChartTooltip content={<ChartTooltipContent hideIndicator />} />
              </PieChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Recent User Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {mockRecentActivity.map((activity) => (
              <div key={activity.id} className="flex items-start gap-3 p-3 border border-border rounded-xl">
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
        </CardContent>
      </Card>
    </div>
  );
};