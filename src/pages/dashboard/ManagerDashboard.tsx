import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { KPICard } from '@/components/dashboard/KPICard';
import { toast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Users, 
  AlertTriangle, 
  TrendingUp, 
  Factory,
  Download,
  BarChart3,
  Trophy,
  Target,
  Loader2,
  MapPin,
  Clock,
  CheckCircle,
  XCircle,
  Activity,
  FileText,
  ClipboardList
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, AreaChart, Area } from 'recharts';

interface DashboardStats {
  totalUsers: number;
  activeUsers: number;
  totalChecklists: number;
  completedChecklists: number;
  pendingSubmissions: number;
  totalIssues: number;
  openIssues: number;
  resolvedIssues: number;
  complianceRate: number;
  avgResponseTime: number;
  topIssueFinder: string;
  mostActiveTechnician: string;
  criticalIssues: number;
  overdueAssignments: number;
}

interface PlantStats {
  plant: string;
  compliance: number;
  issues: number;
  active: number;
  submissions: number;
  completed: number;
  pending: number;
}

interface ZoneStats {
  zone: string;
  plant: string;
  compliance: number;
  issues: number;
  active: number;
  submissions: number;
  completed: number;
  pending: number;
}

interface TopPerformer {
  name: string;
  plant: string;
  zone: string;
  completions: number;
  issues: number;
  compliance: number;
}

interface ChartData {
  date: string;
  submissions: number;
  completed: number;
  issues: number;
  compliance: number;
}

interface IssueTrend {
  category: string;
  count: number;
  trend: number;
}

// Dashboard data limits for scalability
// These limits ensure the dashboard loads quickly even with thousands of records
// For full data access, users should use the dedicated Analytics and Reports pages
const DASHBOARD_LIMITS = {
  SUBMISSIONS: 100,      // Last 100 submissions for dashboard overview
  ISSUES: 50,            // Last 50 issues for dashboard overview
  ASSIGNMENTS: 50,       // Last 50 assignments for dashboard overview
  CHART_DAILY_SUBMISSIONS: 20,  // Max 20 submissions per day for chart performance
  CHART_DAILY_ISSUES: 10,       // Max 10 issues per day for chart performance
  RECENT_ITEMS: 5        // Show 5 recent items in dashboard lists
} as const;

export const ManagerDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 0,
    activeUsers: 0,
    totalChecklists: 0,
    completedChecklists: 0,
    pendingSubmissions: 0,
    totalIssues: 0,
    openIssues: 0,
    resolvedIssues: 0,
    criticalIssues: 0,
    complianceRate: 0,
    avgResponseTime: 0,
    overdueAssignments: 0,
    topIssueFinder: 'None',
    mostActiveTechnician: 'None'
  });
  const [plantStats, setPlantStats] = useState<PlantStats[]>([]);
  const [zoneStats, setZoneStats] = useState<ZoneStats[]>([]);
  const [topPerformers, setTopPerformers] = useState<TopPerformer[]>([]);
  const [chartData, setChartData] = useState<ChartData[]>([]);
  const [issueTrends, setIssueTrends] = useState<IssueTrend[]>([]);
  const [issues, setIssues] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [reporterMap, setReporterMap] = useState<Record<string, string>>({});
  const [assignmentUserMap, setAssignmentUserMap] = useState<Record<string, string>>({});
  const [assignmentChecklistMap, setAssignmentChecklistMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [waitingForPlantId, setWaitingForPlantId] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isFetchingRef = useRef(false);

  useEffect(() => {
    if (user?.role === 'manager' && user?.plant_id) {
      console.log('Manager with plant_id found, fetching dashboard data');
      setWaitingForPlantId(false); // Reset waiting state
      fetchDashboardData();
    } else if (user?.role === 'manager' && !user?.plant_id) {
      console.log('Manager found but no plant_id, waiting...');
      setWaitingForPlantId(true);
      setLoading(false);
    } else if (user?.role === 'admin') {
      console.log('Admin user, fetching dashboard data');
      setWaitingForPlantId(false); // Reset waiting state
      fetchDashboardData();
    }
  }, [user?.role, user?.plant_id]); // Only depend on role and plant_id, not the entire user object

  const fetchDashboardData = async () => {
    if (isFetchingRef.current) {
      console.log('Already fetching data, skipping...');
      return;
    }
    
    try {
      isFetchingRef.current = true;
      setLoading(true);
      setError(null); // Clear any previous errors
      setWaitingForPlantId(false); // Clear waiting state when starting to fetch
      
      console.log('Fetching dashboard data for user:', user);
      
      if (!user?.plant_id) {
        console.error('User plant_id not found:', user);
        toast({
          title: 'Configuration Error',
          description: 'Your account is not properly assigned to a plant. Please contact an administrator.',
          variant: 'destructive'
        });
        return;
      }

      // Add timeout to prevent hanging
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Request timeout')), 10000)
      );

      const dataPromise = fetchData();
      
      await Promise.race([dataPromise, timeoutPromise]);
      
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      setError(error instanceof Error ? error.message : 'Failed to load dashboard data');
      toast({
        title: 'Error',
        description: 'Failed to load dashboard data. Please try again.',
        variant: 'destructive'
      });
    } finally {
      console.log('Setting loading to false');
      isFetchingRef.current = false;
      setLoading(false);
    }
  };

  const fetchData = async () => {
    try {

      // Fetch user statistics for manager's plant (simplified query)
      const { data: users, error: usersError } = await supabase
        .from('profiles')
        .select(`
          user_id, 
          name, 
          role, 
          status, 
          plant_id, 
          zone_id, 
          area_id, 
          updated_at
        `)
        .eq('plant_id', user.plant_id);
      
      if (usersError) throw usersError;

      // Fetch checklist statistics for manager's plant (simplified)
      const { data: checklists, error: checklistsError } = await supabase
        .from('checklists')
        .select('id')
        .eq('plant_id', user.plant_id);
      
      if (checklistsError) throw checklistsError;

      // Use the checklist IDs we already fetched
      const checklistIds = checklists?.map(c => c.id) || [];
      
      // Now fetch submissions for these checklists (limited for dashboard)
      const { data: submissions, error: submissionsError } = await supabase
        .from('submissions')
        .select(`
          id, 
          status, 
          submitted_at, 
          reviewed_at,
          technician_id,
          checklist_id
        `)
        .in('checklist_id', checklistIds)
        .order('submitted_at', { ascending: false })
        .limit(DASHBOARD_LIMITS.SUBMISSIONS);
      
      if (submissionsError) throw submissionsError;

      console.log('Fetched submissions:', submissions?.length || 0, submissions);

      // Fetch issues statistics for manager's plant (limited for dashboard)
      const { data: issues, error: issuesError } = await supabase
        .from('issues')
        .select(`
          id, 
          title, 
          status, 
          priority, 
          reported_by,
          assigned_to,
          created_at,
          resolved_at
        `)
        .order('created_at', { ascending: false })
        .limit(DASHBOARD_LIMITS.ISSUES);
      
      if (issuesError) throw issuesError;

      console.log('Fetched issues:', issues?.length || 0, issues);

      // Fetch zones for manager's plant (simplified)
      const { data: zones, error: zonesError } = await supabase
        .from('zones')
        .select('id, name')
        .eq('plant_id', user.plant_id);
      
      if (zonesError) throw zonesError;

      // Fetch assignments for manager's plant (limited for dashboard)
      const { data: assignments, error: assignmentsError } = await supabase
        .from('checklist_assignments')
        .select(`
          id,
          user_id,
          assigned_by,
          status,
          assigned_at,
          due_date,
          completed_at,
          checklist_id
        `)
        .in('checklist_id', checklistIds)
        .order('assigned_at', { ascending: false })
        .limit(DASHBOARD_LIMITS.ASSIGNMENTS);
      
      if (assignmentsError) throw assignmentsError;
      
      console.log('Fetched assignments:', assignments?.length || 0, assignments);

      // Get user names for assignments separately (only if there are assignments)
      const assignmentUserIds = [...new Set([
        ...(assignments?.map(a => a.user_id).filter(Boolean) || []),
        ...(assignments?.map(a => a.assigned_by).filter(Boolean) || [])
      ])];
      
      let assignmentUserMap = {};
      
      if (assignmentUserIds.length > 0) {
        const { data: assignmentUsers, error: assignmentUsersError } = await supabase
          .from('profiles')
          .select('user_id, name')
          .in('user_id', assignmentUserIds);
        
        if (assignmentUsersError) {
          console.warn('Error fetching assignment user names:', assignmentUsersError);
        } else {
          assignmentUserMap = assignmentUsers?.reduce((acc, user) => {
            acc[user.user_id] = user.name;
            return acc;
          }, {} as Record<string, string>) || {};
        }
      }

      // Get checklist names for assignments (only if there are assignments)
      const assignmentChecklistIds = [...new Set(assignments?.map(a => a.checklist_id).filter(Boolean) || [])];
      let assignmentChecklistMap = {};
      
      if (assignmentChecklistIds.length > 0) {
        const { data: assignmentChecklists, error: assignmentChecklistsError } = await supabase
          .from('checklists')
          .select('id, name')
          .in('id', assignmentChecklistIds);
        
        if (assignmentChecklistsError) {
          console.warn('Error fetching assignment checklist names:', assignmentChecklistsError);
        } else {
          assignmentChecklistMap = assignmentChecklists?.reduce((acc, checklist) => {
            acc[checklist.id] = checklist.name;
            return acc;
          }, {} as Record<string, string>) || {};
        }
      }

      // Calculate stats
      const totalUsers = users?.length || 0;
      const activeUsers = users?.filter(u => u.status === 'active').length || 0;
      const totalChecklists = checklists?.length || 0;
      const completedChecklists = submissions?.filter(s => s.status === 'approved').length || 0;
      const pendingSubmissions = submissions?.filter(s => s.status === 'pending').length || 0;
      const totalIssues = issues?.filter(i => i.status !== 'resolved').length || 0;
      const openIssues = issues?.filter(i => i.status === 'open').length || 0;
      const resolvedIssues = issues?.filter(i => i.status === 'resolved').length || 0;
      const criticalIssues = issues?.filter(i => i.priority === 'critical' && i.status !== 'resolved').length || 0;
      const complianceRate = totalChecklists > 0 ? Math.min(Math.round((completedChecklists / totalChecklists) * 100), 100) : 0;
      
      // Calculate overdue assignments
      const now = new Date();
      const overdueAssignments = assignments?.filter(a => 
        a.due_date && new Date(a.due_date) < now && a.status !== 'completed'
      ).length || 0;
      
      // Get user names for issue reporters (only if there are issues with reporters)
      const reporterIds = [...new Set(issues?.map(issue => issue.reported_by).filter(Boolean) || [])];
      let reporterMap = {};
      
      if (reporterIds.length > 0) {
        const { data: reporters, error: reportersError } = await supabase
          .from('profiles')
          .select('user_id, name')
          .in('user_id', reporterIds);
        
        if (reportersError) {
          console.warn('Error fetching reporter names:', reportersError);
        } else {
          reporterMap = reporters?.reduce((acc, reporter) => {
            acc[reporter.user_id] = reporter.name;
            return acc;
          }, {} as Record<string, string>) || {};
        }
      }
      
      // Find top issue finder
      const issueCounts = issues?.reduce((acc, issue) => {
        const reporter = reporterMap[issue.reported_by] || 'Unknown';
        acc[reporter] = (acc[reporter] || 0) + 1;
        return acc;
      }, {} as Record<string, number>) || {};
      const topIssueFinder = Object.entries(issueCounts).sort(([,a], [,b]) => b - a)[0]?.[0] || 'None';
      
      // Find most active technician
      const submissionCounts = submissions?.reduce((acc, submission) => {
        const tech = users?.find(u => u.user_id === submission.technician_id);
        const techName = tech?.name || 'Unknown';
        acc[techName] = (acc[techName] || 0) + 1;
        return acc;
      }, {} as Record<string, number>) || {};
      const mostActiveTechnician = Object.entries(submissionCounts).sort(([,a], [,b]) => b - a)[0]?.[0] || 'None';

      // Calculate average response time (mock calculation)
      const avgResponseTime = 2.5; // hours

      // Calculate plant stats
      const plantStatsData = [{
        plant: user.plant,
        compliance: complianceRate,
        issues: totalIssues,
        active: activeUsers,
        submissions: submissions?.length || 0,
        completed: completedChecklists,
        pending: pendingSubmissions
      }];

      // Calculate zone stats
      const zoneStatsData = zones?.map(zone => {
        const zoneUsers = users?.filter(u => u.zone_id === zone.id) || [];
        const zoneSubmissions = submissions?.filter(s => 
          zoneUsers.some(u => u.user_id === s.technician_id)
        ) || [];
        const zoneIssues = issues?.filter(i => (i as any).zone_id === zone.id) || [];
        
        return {
          zone: zone.name,
          plant: user.plant || 'Unknown Plant',
          compliance: zoneSubmissions.length > 0 ? 
            Math.round((zoneSubmissions.filter(s => s.status === 'approved').length / zoneSubmissions.length) * 100) : 0,
          issues: zoneIssues.filter(i => i.status !== 'resolved').length,
          active: zoneUsers.filter(u => u.status === 'active').length,
          submissions: zoneSubmissions.length,
          completed: zoneSubmissions.filter(s => s.status === 'approved').length,
          pending: zoneSubmissions.filter(s => s.status === 'pending').length
        };
      }) || [];

      // Keep real zone data only - no sample data generation

      // Calculate top performers
      const topPerformersData = users?.filter(u => u.role === 'technician')
        .map(tech => {
          const techSubmissions = submissions?.filter(s => s.technician_id === tech.user_id) || [];
          const techIssues = issues?.filter(i => i.reported_by === tech.user_id) || [];
          
          return {
            name: tech.name || 'Unknown',
            plant: user.plant || 'Unknown Plant',
            zone: 'Unknown', // Zone info not available in current query
            completions: techSubmissions.filter(s => s.status === 'approved').length,
            issues: techIssues.filter(i => i.status !== 'resolved').length,
            compliance: techSubmissions.length > 0 ? 
              Math.round((techSubmissions.filter(s => s.status === 'approved').length / techSubmissions.length) * 100) : 0
          };
        })
        .sort((a, b) => b.completions - a.completions)
        .slice(0, 5) || [];

      // Generate chart data for last 30 days (optimized for performance)
      const chartDataArray = [];
      const chartNow = new Date();
      
      for (let i = 29; i >= 0; i--) {
        const date = new Date(chartNow);
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];
        
        // Use efficient filtering with early termination
        const daySubmissions = submissions?.filter(s => 
          s.submitted_at?.startsWith(dateStr)
        ).slice(0, DASHBOARD_LIMITS.CHART_DAILY_SUBMISSIONS) || [];
        
        const dayIssues = issues?.filter(i => 
          i.created_at?.startsWith(dateStr)
        ).slice(0, DASHBOARD_LIMITS.CHART_DAILY_ISSUES) || [];
        
        chartDataArray.push({
          date: dateStr,
          submissions: daySubmissions.length,
          completed: daySubmissions.filter(s => s.status === 'approved').length,
          issues: dayIssues.filter(i => i.status !== 'resolved').length,
          compliance: daySubmissions.length > 0 ? 
            Math.round((daySubmissions.filter(s => s.status === 'approved').length / daySubmissions.length) * 100) : 0
        });
      }

      // Keep real data only - no sample data generation

      // Calculate issue trends
      let issueTrendsData = issues?.reduce((acc, issue) => {
        const category = (issue as any).category || 'Other';
        const existing = acc.find(item => item.category === category);
        if (existing) {
          existing.count++;
        } else {
          acc.push({ category, count: 1, trend: 0 });
        }
        return acc;
      }, [] as IssueTrend[]) || [];

      // Keep real issue data only - no sample data generation

      setStats({
        totalUsers,
        activeUsers,
        totalChecklists,
        completedChecklists,
        pendingSubmissions,
        totalIssues,
        openIssues,
        resolvedIssues,
        complianceRate,
        avgResponseTime,
        topIssueFinder,
        mostActiveTechnician,
        criticalIssues,
        overdueAssignments
      });
      setPlantStats(plantStatsData);
      setZoneStats(zoneStatsData);
      setTopPerformers(topPerformersData);
      setChartData(chartDataArray);
      setIssueTrends(issueTrendsData);
      setIssues(issues || []);
      setAssignments(assignments || []);
      setReporterMap(reporterMap);
      setAssignmentUserMap(assignmentUserMap);
      setAssignmentChecklistMap(assignmentChecklistMap);
      
      console.log('fetchData completed successfully');

    } catch (error) {
      console.error('Error in fetchData:', error);
      throw error; // Re-throw to be caught by the timeout handler
    }
  };

  console.log('Render check - loading:', loading, 'waitingForPlantId:', waitingForPlantId, 'error:', error);
  
  if (loading) {
    console.log('Rendering loading screen');
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading dashboard data...</p>
          <p className="text-sm text-muted-foreground mt-2">This may take a moment</p>
        </div>
      </div>
    );
  }

  if (waitingForPlantId) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading your plant assignment...</p>
          <p className="text-sm text-muted-foreground mt-2">This should only take a moment</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="text-red-500 text-6xl mb-4">⚠️</div>
          <h3 className="text-lg font-semibold mb-2">Failed to Load Dashboard</h3>
          <p className="text-muted-foreground mb-4">{error}</p>
          <Button 
            onClick={() => {
              setError(null);
              fetchDashboardData();
            }}
            className="rounded-xl"
          >
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  console.log('Rendering dashboard content');

  return (
    <div className="space-y-4 sm:space-y-6 fade-in p-4 sm:p-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
          Manager Dashboard - {user?.plant}
        </h1>
        <p className="text-muted-foreground text-sm sm:text-base">
          Plant-wide overview and performance analytics for {user?.plant}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Active Users"
          value={stats.activeUsers}
          description={`${stats.totalUsers} total in plant`}
          icon={Users}
          trend={{ value: 8, isUpward: true }}
        />
        <KPICard
          title="Compliance Rate"
          value={`${stats.complianceRate}%`}
          description="Plant performance"
          icon={CheckCircle}
          variant="success"
          trend={{ value: 5, isUpward: true }}
        />
        <KPICard
          title="Pending Reviews"
          value={stats.pendingSubmissions}
          description="Awaiting approval"
          icon={Clock}
          variant="warning"
          trend={{ value: 2, isUpward: false }}
        />
        <KPICard
          title="Open Issues"
          value={stats.openIssues}
          description={`${stats.criticalIssues} critical`}
          icon={AlertTriangle}
          variant="destructive"
          trend={{ value: 3, isUpward: false }}
        />
      </div>

      {/* Additional Analytics Row */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Resolved Issues"
          value={stats.resolvedIssues}
          description={`${stats.totalIssues} total issues`}
          icon={CheckCircle}
          variant="success"
          trend={{ value: 5, isUpward: true }}
        />
        <KPICard
          title="Top Issue Finder"
          value={stats.topIssueFinder}
          description="Most active reporter"
          icon={TrendingUp}
          variant="default"
          trend={{ value: 0, isUpward: false }}
        />
        <KPICard
          title="Most Active Tech"
          value={stats.mostActiveTechnician}
          description="Top performer"
          icon={Users}
          variant="default"
          trend={{ value: 0, isUpward: false }}
        />
        <KPICard
          title="Overdue Assignments"
          value={stats.overdueAssignments}
          description="Need attention"
          icon={Clock}
          variant="warning"
          trend={{ value: 2, isUpward: true }}
        />
      </div>

      {/* Checklist Management Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5" />
            Plant Checklists Overview
          </CardTitle>
          <CardDescription>
            Manage and monitor all checklists across your plant
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
            <div className="text-center p-4 border border-border rounded-lg">
              <div className="text-2xl font-bold text-primary">{stats.totalChecklists}</div>
              <div className="text-sm text-muted-foreground">Total Checklists</div>
            </div>
            <div className="text-center p-4 border border-border rounded-lg">
              <div className="text-2xl font-bold text-green-600">
                {stats.totalChecklists - (stats.totalChecklists - stats.completedChecklists)}
              </div>
              <div className="text-sm text-muted-foreground">Active Checklists</div>
            </div>
            <div className="text-center p-4 border border-border rounded-lg">
              <div className="text-2xl font-bold text-blue-600">
                {stats.totalChecklists > 0 ? Math.round((stats.completedChecklists / stats.totalChecklists) * 100) : 0}%
              </div>
              <div className="text-sm text-muted-foreground">Completion Rate</div>
            </div>
            <div className="text-center p-4 border border-border rounded-lg">
              <div className="text-2xl font-bold text-orange-600">{stats.pendingSubmissions}</div>
              <div className="text-sm text-muted-foreground">Pending Reviews</div>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <Button 
              onClick={() => navigate('/manager-checklists')} 
              className="rounded-xl flex-1 sm:flex-none"
            >
              <ClipboardList className="mr-2 h-4 w-4" />
              View Plant Checklists
            </Button>
            <Button 
              variant="outline" 
              onClick={() => navigate('/checklist-library')} 
              className="rounded-xl flex-1 sm:flex-none"
            >
              <Factory className="mr-2 h-4 w-4" />
              Create New Checklist
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Performance Charts */}
      <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
        {/* Submissions Trend Chart */}
      <Card>
        <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Submissions Trend (30 Days)
            </CardTitle>
          <CardDescription>
              Daily submissions and completion rates
          </CardDescription>
        </CardHeader>
        <CardContent>
            {loading ? (
              <div className="flex items-center justify-center h-64">
                <Loader2 className="h-6 w-6 animate-spin" />
          </div>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Area type="monotone" dataKey="submissions" stackId="1" stroke="#8884d8" fill="#8884d8" />
                  <Area type="monotone" dataKey="completed" stackId="1" stroke="#82ca9d" fill="#82ca9d" />
                </AreaChart>
              </ResponsiveContainer>
            )}
        </CardContent>
      </Card>

        {/* Zone Performance */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Zone Performance
            </CardTitle>
            <CardDescription>
              Performance metrics by zone
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center h-64">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : zoneStats.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={zoneStats}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="zone" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="compliance" fill="#8884d8" name="Compliance %" />
                  <Bar dataKey="submissions" fill="#82ca9d" name="Submissions" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                No zone data available
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Issue Analysis and Top Performers */}
      <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
        {/* Issue Categories */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              Issue Categories
            </CardTitle>
            <CardDescription>
              Breakdown of issues by category
            </CardDescription>
          </CardHeader>
          <CardContent>
              {loading ? (
              <div className="flex items-center justify-center h-64">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
            ) : issueTrends.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={issueTrends}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ category, count }) => `${category}: ${count}`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="count"
                  >
                    {issueTrends.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={`hsl(${index * 60}, 70%, 50%)`} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                No issue data available
                </div>
              )}
          </CardContent>
        </Card>

        {/* Top Performers */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5" />
              Top Performers
            </CardTitle>
            <CardDescription>
              Best performing technicians in {user?.plant}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : topPerformers.length > 0 ? (
                topPerformers.map((performer, index) => (
                  <div key={performer.name} className="flex items-center justify-between p-3 border border-border rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                        index === 0 ? 'bg-yellow-500 text-white' : 
                        index === 1 ? 'bg-gray-400 text-white' : 
                        index === 2 ? 'bg-orange-500 text-white' :
                        'bg-primary/10 text-primary'
                      }`}>
                        {index + 1}
                      </div>
                      <div>
                        <h3 className="font-medium">{performer.name}</h3>
                        <div className="text-sm text-muted-foreground">
                          {performer.zone} • {performer.compliance}% compliance
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-medium">{performer.completions}</div>
                      <div className="text-sm text-muted-foreground">
                        completed
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  No performance data available
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>


      {/* Issue Tracking & Assignment Tracking */}
      <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
        {/* Recent Issues */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              Recent Issues
            </CardTitle>
            <CardDescription>
              Latest issues reported in your plant
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : (
              <div className="space-y-3">
                {issues?.slice(0, DASHBOARD_LIMITS.RECENT_ITEMS).map((issue) => (
                  <div key={issue.id} className="flex items-center justify-between p-3 border border-border rounded-lg">
                    <div className="flex-1">
                      <h4 className="font-medium text-sm">{issue.title}</h4>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                        <span>By: {reporterMap[issue.reported_by] || 'Unknown'}</span>
                        <span>•</span>
                        <span className={`px-2 py-1 rounded-full text-xs ${
                          issue.priority === 'critical' ? 'bg-red-100 text-red-800' :
                          issue.priority === 'high' ? 'bg-orange-100 text-orange-800' :
                          issue.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {issue.priority}
                        </span>
                        <span>•</span>
                        <span className={`px-2 py-1 rounded-full text-xs ${
                          issue.status === 'open' ? 'bg-red-100 text-red-800' :
                          issue.status === 'in_progress' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-green-100 text-green-800'
                        }`}>
                          {issue.status}
                        </span>
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(issue.created_at).toLocaleDateString()}
                    </div>
                  </div>
                ))}
                {(!issues || issues.length === 0) && (
                  <div className="text-center py-8 text-muted-foreground">
                    No issues found
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Assignments */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Recent Assignments
            </CardTitle>
            <CardDescription>
              Latest assignments in your plant
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : (
              <div className="space-y-3">
                {assignments?.slice(0, DASHBOARD_LIMITS.RECENT_ITEMS).map((assignment) => (
                  <div key={assignment.id} className="flex items-center justify-between p-3 border border-border rounded-lg">
                    <div className="flex-1">
                      <h4 className="font-medium text-sm">{assignmentChecklistMap[assignment.checklist_id] || 'Unknown Checklist'}</h4>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                        <span>To: {assignmentUserMap[assignment.user_id] || 'Unknown'}</span>
                        <span>•</span>
                        <span>By: {assignmentUserMap[assignment.assigned_by] || 'Unknown'}</span>
                        <span>•</span>
                        <span className={`px-2 py-1 rounded-full text-xs ${
                          assignment.status === 'completed' ? 'bg-green-100 text-green-800' :
                          assignment.status === 'in_progress' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {assignment.status}
                        </span>
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {assignment.due_date ? new Date(assignment.due_date).toLocaleDateString() : 'No due date'}
                    </div>
                  </div>
                ))}
                {(!assignments || assignments.length === 0) && (
                  <div className="text-center py-8 text-muted-foreground">
                    No assignments found
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Management Tools</CardTitle>
          <CardDescription>
            Export reports and access detailed analytics
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row flex-wrap gap-4">
            <Button variant="outline" onClick={() => navigate('/manager-reports')} className="w-full sm:w-auto">
              <FileText className="h-4 w-4 mr-2" />
              Generate Report
            </Button>
            <Button variant="outline" onClick={() => navigate('/team-management')} className="w-full sm:w-auto">
              <Users className="h-4 w-4 mr-2" />
              Team Management
            </Button>
            <Button variant="outline" onClick={() => navigate('/manager-checklists')} className="w-full sm:w-auto">
              <ClipboardList className="h-4 w-4 mr-2" />
              Plant Checklists
            </Button>
            <Button variant="outline" onClick={() => navigate('/issues')} className="w-full sm:w-auto">
              <AlertTriangle className="h-4 w-4 mr-2" />
              Issue Management
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};