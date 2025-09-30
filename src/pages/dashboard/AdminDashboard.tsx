import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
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
  ShieldCheck,
  Loader2
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent } from '@/components/ui/chart';
import { Line, LineChart, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import { calculateTrend } from '@/lib/trendCalculations';

interface DashboardStats {
  totalUsers: number;
  activeUsers: number;
  totalChecklists: number;
  pendingSubmissions: number;
  totalIssues: number;
  trends: {
    totalUsers: { value: number; isUpward: boolean };
    activeUsers: { value: number; isUpward: boolean };
    totalChecklists: { value: number; isUpward: boolean };
    pendingSubmissions: { value: number; isUpward: boolean };
    totalIssues: { value: number; isUpward: boolean };
  };
}

interface RecentActivity {
  id: string;
  user_name: string;
  action_type: string;
  description: string;
  created_at: string;
}

interface UserBreakdown {
  role: string;
  count: number;
  active: number;
}

interface IssuesByDay {
  day: string;
  issues: number;
}

export const AdminDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 0,
    activeUsers: 0,
    totalChecklists: 0,
    pendingSubmissions: 0,
    totalIssues: 0,
    trends: {
      totalUsers: { value: 0, isUpward: false },
      activeUsers: { value: 0, isUpward: false },
      totalChecklists: { value: 0, isUpward: false },
      pendingSubmissions: { value: 0, isUpward: false },
      totalIssues: { value: 0, isUpward: false }
    }
  });
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [userBreakdown, setUserBreakdown] = useState<UserBreakdown[]>([]);
  const [issuesByDay, setIssuesByDay] = useState<IssuesByDay[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchDashboardData();
    }
  }, [user]);

  // Set up real-time subscription for dashboard updates
  useEffect(() => {
    if (user?.role === 'admin') {
      const subscription = supabase
        .channel('dashboard_updates')
        .on('postgres_changes', 
          { 
            event: 'INSERT', 
            schema: 'public', 
            table: 'activity_log' 
          }, 
          (payload) => {
            console.log('Dashboard: New activity detected:', payload);
            // Refresh dashboard data when new activities are added
            fetchDashboardData();
          }
        )
        .on('postgres_changes', 
          { 
            event: 'INSERT', 
            schema: 'public', 
            table: 'profiles' 
          }, 
          (payload) => {
            console.log('Dashboard: New user detected:', payload);
            fetchDashboardData();
          }
        )
        .on('postgres_changes', 
          { 
            event: 'INSERT', 
            schema: 'public', 
            table: 'checklists' 
          }, 
          (payload) => {
            console.log('Dashboard: New checklist detected:', payload);
            fetchDashboardData();
          }
        )
        .subscribe((status) => {
          console.log('Dashboard subscription status:', status);
        });

      // Also set up a periodic refresh every 60 seconds as a fallback
      const interval = setInterval(() => {
        console.log('Periodic refresh of dashboard');
        fetchDashboardData();
      }, 60000);

      return () => {
        subscription.unsubscribe();
        clearInterval(interval);
      };
    }
  }, [user]);

  const getIssuesByDay = async () => {
    try {
      // Get issues from the last 7 days
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      
      const { data: issues, error } = await supabase
        .from('issues')
        .select('created_at')
        .gte('created_at', sevenDaysAgo.toISOString())
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Error fetching issues by day:', error);
        return [];
      }

      // Group issues by day
      const issuesByDay = issues?.reduce((acc, issue) => {
        const day = new Date(issue.created_at).toLocaleDateString('en-US', { weekday: 'short' });
        const existingDay = acc.find(d => d.day === day);
        if (existingDay) {
          existingDay.issues += 1;
        } else {
          acc.push({ day, issues: 1 });
        }
        return acc;
      }, [] as { day: string; issues: number }[]) || [];

      // Ensure we have all 7 days
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const result = days.map(day => {
        const existing = issuesByDay.find(d => d.day === day);
        return existing || { day, issues: 0 };
      });

      return result;
    } catch (error) {
      console.error('Error in getIssuesByDay:', error);
      return [];
    }
  };

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      
      // Fetch user statistics
      const { data: users, error: usersError } = await supabase
        .from('profiles')
        .select('user_id, role, status');
      
      if (usersError) {
        console.error('Error fetching users:', usersError);
        throw usersError;
      }

      // Fetch checklist statistics
      const { data: checklists, error: checklistsError } = await supabase
        .from('checklists')
        .select('id, status');
      
      if (checklistsError) {
        console.error('Error fetching checklists:', checklistsError);
        throw checklistsError;
      }

      // Fetch submissions statistics (using submissions table, not checklist_submissions)
      const { data: submissions, error: submissionsError } = await supabase
        .from('submissions')
        .select('id, status');
      
      if (submissionsError) {
        console.error('Error fetching submissions:', submissionsError);
        // Don't throw error, just log it and continue
      }

      // Fetch issues statistics
      const { data: issues, error: issuesError } = await supabase
        .from('issues')
        .select('id');
      
      if (issuesError) {
        console.error('Error fetching issues:', issuesError);
        // Don't throw error, just log it and continue
      }

      // Fetch recent activity
      const { data: activity, error: activityError } = await supabase
        .from('activity_log')
        .select('id, user_id, action_type, description, created_at')
        .order('created_at', { ascending: false })
        .limit(10);
      
      if (activityError) throw activityError;

      // Get user names for activity
      const userIds = [...new Set(activity?.map(a => a.user_id).filter(Boolean))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, name')
        .in('user_id', userIds);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p.name]) || []);

      // Calculate stats
      const totalUsers = users?.length || 0;
      const activeUsers = users?.filter(u => u.status === 'active').length || 0;
      const totalChecklists = checklists?.length || 0;
      const pendingSubmissions = submissions?.filter(s => s.status === 'pending').length || 0;
      const totalIssues = issues?.filter(i => i.status !== 'resolved').length || 0;

      // Calculate user breakdown
      const roleCounts = users?.reduce((acc, user) => {
        const role = user.role;
        if (!acc[role]) {
          acc[role] = { total: 0, active: 0 };
        }
        acc[role].total++;
        if (user.status === 'active') {
          acc[role].active++;
        }
        return acc;
      }, {} as Record<string, { total: number; active: number }>) || {};

      const userBreakdownData = Object.entries(roleCounts).map(([role, counts]) => ({
        role: role.charAt(0).toUpperCase() + role.slice(1),
        count: counts.total,
        active: counts.active
      }));

      // Format recent activity
      const formattedActivity = activity?.map(entry => ({
        ...entry,
        user_name: profileMap.get(entry.user_id) || 'Unknown User'
      })) || [];

      // Get real issues by day data from the last 7 days
      const issuesByDayData = await getIssuesByDay();

      console.log('Dashboard data:', {
        users: users?.length,
        checklists: checklists?.length,
        submissions: submissions?.length,
        issues: issues?.length,
        activity: activity?.length,
        totalUsers,
        activeUsers,
        totalChecklists,
        pendingSubmissions,
        totalIssues,
        formattedActivity,
        userBreakdownData
      });

      // If no data exists, suggest seeding
      if (totalUsers === 0 && totalChecklists === 0) {
        console.log('No data found. Consider using "Seed Sample Data" button to populate the dashboard.');
      }

      // Calculate trends by comparing with previous week
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      const oneWeekAgoStr = oneWeekAgo.toISOString().split('T')[0];

      // Get previous week data for comparison
      const { data: prevWeekUsers } = await supabase
        .from('profiles')
        .select('user_id, role, status')
        .gte('created_at', oneWeekAgoStr)
        .lt('created_at', new Date().toISOString().split('T')[0]);

      const { data: prevWeekChecklists } = await supabase
        .from('checklists')
        .select('id')
        .gte('created_at', oneWeekAgoStr)
        .lt('created_at', new Date().toISOString().split('T')[0]);

      const { data: prevWeekSubmissions } = await supabase
        .from('submissions')
        .select('id, status')
        .gte('created_at', oneWeekAgoStr)
        .lt('created_at', new Date().toISOString().split('T')[0]);

      const { data: prevWeekIssues } = await supabase
        .from('issues')
        .select('id')
        .gte('created_at', oneWeekAgoStr)
        .lt('created_at', new Date().toISOString().split('T')[0]);

      // Calculate previous week stats
      const prevTotalUsers = prevWeekUsers?.length || 0;
      const prevActiveUsers = prevWeekUsers?.filter(u => u.status === 'active').length || 0;
      const prevTotalChecklists = prevWeekChecklists?.length || 0;
      const prevPendingSubmissions = prevWeekSubmissions?.filter(s => s.status === 'pending').length || 0;
      const prevTotalIssues = prevWeekIssues?.length || 0;

      // Calculate trends
      const totalUsersTrend = calculateTrend(totalUsers, prevTotalUsers);
      const activeUsersTrend = calculateTrend(activeUsers, prevActiveUsers);
      const totalChecklistsTrend = calculateTrend(totalChecklists, prevTotalChecklists);
      const pendingSubmissionsTrend = calculateTrend(pendingSubmissions, prevPendingSubmissions);
      const totalIssuesTrend = calculateTrend(totalIssues, prevTotalIssues);

      setStats({
        totalUsers,
        activeUsers,
        totalChecklists,
        pendingSubmissions,
        totalIssues,
        trends: {
          totalUsers: { value: totalUsersTrend.percentage, isUpward: totalUsersTrend.trend === 'up' },
          activeUsers: { value: activeUsersTrend.percentage, isUpward: activeUsersTrend.trend === 'up' },
          totalChecklists: { value: totalChecklistsTrend.percentage, isUpward: totalChecklistsTrend.trend === 'up' },
          pendingSubmissions: { value: pendingSubmissionsTrend.percentage, isUpward: pendingSubmissionsTrend.trend === 'up' },
          totalIssues: { value: totalIssuesTrend.percentage, isUpward: totalIssuesTrend.trend === 'up' }
        }
      });
      setRecentActivity(formattedActivity);
      setUserBreakdown(userBreakdownData);
      setIssuesByDay(issuesByDayData);

    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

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
    <div className="space-y-4 sm:space-y-6 fade-in p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Admin Dashboard</h1>
          <p className="text-muted-foreground text-sm sm:text-base">Updated today at 10:32 AM</p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <Button onClick={() => navigate('/users')} className="rounded-xl w-full sm:w-auto">
            Create User
          </Button>
          <Button variant="outline" onClick={() => navigate('/checklist-library')} className="rounded-xl w-full sm:w-auto">
            Create Checklist template
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Active Users"
          value={stats.activeUsers}
          description="Currently active users"
          icon={Users}
          trend={stats.trends.activeUsers}
          variant="success"
        />
        <KPICard
          title="Total Checklists"
          value={stats.totalChecklists}
          description="Total checklists in system"
          icon={ClipboardList}
          trend={stats.trends.totalChecklists}
          variant="success"
        />
        <KPICard
          title="Pending Submissions"
          value={stats.pendingSubmissions}
          description="Awaiting approval"
          icon={ClipboardList}
          trend={stats.trends.pendingSubmissions}
          variant="warning"
        />
        <KPICard
          title="Issues Reported"
          value={stats.totalIssues}
          description="Total issues in system"
          icon={AlertTriangle}
          trend={stats.trends.totalIssues}
          variant="destructive"
        />
      </div>

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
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
                Admin: { label: 'Admin', color: '#EF4444' },
              }}
            >
              <PieChart>
                <Pie 
                  data={userBreakdown} 
                  dataKey="count" 
                  nameKey="role" 
                  outerRadius={90} 
                  innerRadius={60} 
                  stroke="none"
                  label={({ role, count }) => `${role}: ${count}`}
                >
                  {userBreakdown.map((entry, index) => {
                    const colors = ['#6366F1', '#22C55E', '#F59E0B', '#EF4444'];
                    return <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />;
                  })}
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
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : recentActivity.length > 0 ? (
              recentActivity.map((activity) => (
                <div key={activity.id} className="flex items-start gap-3 p-3 border border-border rounded-xl">
                  <div className="mt-0.5">
                    {getActivityIcon(activity.action_type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm">
                      <span className="font-medium">{activity.user_name}</span>
                      {' '}{activity.description}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {new Date(activity.created_at).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                No recent activity
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};