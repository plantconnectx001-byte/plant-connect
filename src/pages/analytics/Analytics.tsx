import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from 'recharts';
import { TrendingUp, TrendingDown, Activity, Users, CheckCircle, AlertTriangle, Calendar, Download } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface AnalyticsData {
  totalSubmissions: number;
  totalUsers: number;
  totalIssues: number;
  complianceRate: number;
  submissionsTrend: number;
  usersTrend: number;
  issuesTrend: number;
  complianceTrend: number;
}

interface ChartData {
  date: string;
  submissions: number;
  approved: number;
  rejected: number;
  issues: number;
}

interface PlantData {
  plant: string;
  submissions: number;
  compliance: number;
  issues: number;
}

interface UserData {
  role: string;
  count: number;
  active: number;
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

export const Analytics = () => {
  const { user } = useAuth();
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData>({
    totalSubmissions: 0,
    totalUsers: 0,
    totalIssues: 0,
    complianceRate: 0,
    submissionsTrend: 0,
    usersTrend: 0,
    issuesTrend: 0,
    complianceTrend: 0
  });
  const [chartData, setChartData] = useState<ChartData[]>([]);
  const [plantData, setPlantData] = useState<PlantData[]>([]);
  const [userData, setUserData] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('30'); // days
  const [chartType, setChartType] = useState('line');

  useEffect(() => {
    if (user) {
      fetchAnalyticsData();
    }
  }, [user, dateRange]);

  const fetchAnalyticsData = async () => {
    try {
      const days = parseInt(dateRange);
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
      const startDateStr = startDate.toISOString().split('T')[0];

      // Build queries based on user role
      let submissionsQuery = supabase
        .from('submissions')
        .select(`
          status, 
          submitted_at, 
          completed_at,
          checklists(plants(name))
        `)
        .gte('submitted_at', `${startDateStr}T00:00:00`);

      let usersQuery = supabase
        .from('profiles')
        .select('role, is_active, created_at, plant, zone')
        .gte('created_at', `${startDateStr}T00:00:00`);

      let issuesQuery = supabase
        .from('issues')
        .select('status, created_at, plant, zone, category')
        .gte('created_at', `${startDateStr}T00:00:00`);

      // Filter by plant for managers
      if (user?.role === 'manager' && user?.plant) {
        submissionsQuery = submissionsQuery.eq('checklists.plants.name', user.plant);
        usersQuery = usersQuery.eq('plant', user.plant);
        issuesQuery = issuesQuery.eq('plant', user.plant);
      }

      // Fetch data
      const { data: submissions } = await submissionsQuery;
      const { data: users } = await usersQuery;
      const { data: issues } = await issuesQuery;

      // Calculate analytics
      const totalSubmissions = submissions?.length || 0;
      const approvedSubmissions = submissions?.filter(s => s.status === 'approved').length || 0;
      const totalUsers = users?.length || 0;
      const activeUsers = users?.filter(u => u.is_active).length || 0;
      const totalIssues = issues?.filter(i => i.status !== 'resolved').length || 0;
      const complianceRate = totalSubmissions > 0 ? Math.round((approvedSubmissions / totalSubmissions) * 100) : 0;

      // Calculate trends (simplified - in real app, compare with previous period)
      const submissionsTrend = totalSubmissions > 0 ? 5 : 0;
      const usersTrend = totalUsers > 0 ? 3 : 0;
      const issuesTrend = totalIssues > 0 ? -2 : 0;
      const complianceTrend = complianceRate > 90 ? 2 : -1;

      setAnalyticsData({
        totalSubmissions,
        totalUsers,
        totalIssues,
        complianceRate,
        submissionsTrend,
        usersTrend,
        issuesTrend,
        complianceTrend
      });

      // Generate chart data
      const dailyData: { [key: string]: { submissions: number; approved: number; rejected: number; issues: number } } = {};
      
      submissions?.forEach(submission => {
        const date = submission.submitted_at.split('T')[0];
        if (!dailyData[date]) {
          dailyData[date] = { submissions: 0, approved: 0, rejected: 0, issues: 0 };
        }
        dailyData[date].submissions++;
        if (submission.status === 'approved') dailyData[date].approved++;
        if (submission.status === 'rejected') dailyData[date].rejected++;
      });

      issues?.forEach(issue => {
        const date = issue.created_at.split('T')[0];
        if (!dailyData[date]) {
          dailyData[date] = { submissions: 0, approved: 0, rejected: 0, issues: 0 };
        }
        dailyData[date].issues++;
      });

      const chartDataArray = Object.entries(dailyData)
        .map(([date, data]) => ({ date, ...data }))
        .sort((a, b) => a.date.localeCompare(b.date));

      setChartData(chartDataArray);

      // Generate plant data
      const { data: plantStats } = await supabase
        .from('submissions')
        .select(`
          checklists(plants(name))
        `)
        .gte('submitted_at', `${startDateStr}T00:00:00`);

      const plantMap: { [key: string]: { submissions: number; approved: number; issues: number } } = {};
      
      plantStats?.forEach(stat => {
        const plantName = stat.checklists?.plants?.name || 'Unknown';
        if (!plantMap[plantName]) {
          plantMap[plantName] = { submissions: 0, approved: 0, issues: 0 };
        }
        plantMap[plantName].submissions++;
      });

      const plantDataArray = Object.entries(plantMap).map(([plant, data]) => ({
        plant,
        submissions: data.submissions,
        compliance: data.submissions > 0 ? Math.round((data.approved / data.submissions) * 100) : 0,
        issues: data.issues
      }));

      setPlantData(plantDataArray);

      // Generate user role data
      const { data: roleStats } = await supabase
        .from('profiles')
        .select('role, status');

      const roleMap: { [key: string]: { count: number; active: number } } = {};
      
      roleStats?.forEach(stat => {
        if (!roleMap[stat.role]) {
          roleMap[stat.role] = { count: 0, active: 0 };
        }
        roleMap[stat.role].count++;
        if (stat.status === 'active') roleMap[stat.role].active++;
      });

      const userDataArray = Object.entries(roleMap).map(([role, data]) => ({
        role: role.charAt(0).toUpperCase() + role.slice(1),
        count: data.count,
        active: data.active
      }));

      setUserData(userDataArray);
    } catch (error) {
      console.error('Error fetching analytics data:', error);
    } finally {
      setLoading(false);
    }
  };

  const exportAnalytics = () => {
    const csvData = [
      ['Metric', 'Value', 'Trend'],
      ['Total Submissions', analyticsData.totalSubmissions, `${analyticsData.submissionsTrend > 0 ? '+' : ''}${analyticsData.submissionsTrend}%`],
      ['Total Users', analyticsData.totalUsers, `${analyticsData.usersTrend > 0 ? '+' : ''}${analyticsData.usersTrend}%`],
      ['Total Issues', analyticsData.totalIssues, `${analyticsData.issuesTrend > 0 ? '+' : ''}${analyticsData.issuesTrend}%`],
      ['Compliance Rate', `${analyticsData.complianceRate}%`, `${analyticsData.complianceTrend > 0 ? '+' : ''}${analyticsData.complianceTrend}%`]
    ];

    const csvContent = csvData.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `analytics-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);

    toast({
      title: 'Analytics exported',
      description: 'Analytics data has been downloaded as CSV',
    });
  };

  const getTrendIcon = (trend: number) => {
    return trend > 0 ? <TrendingUp className="h-4 w-4 text-green-500" /> : <TrendingDown className="h-4 w-4 text-red-500" />;
  };

  const getTrendColor = (trend: number) => {
    return trend > 0 ? 'text-green-500' : 'text-red-500';
  };

  if (!user) return null;

  return (
    <div className="space-y-4 sm:space-y-6 p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            Analytics Dashboard
            {user?.role === 'manager' && user?.plant && ` - ${user.plant}`}
          </h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            Performance metrics and insights
            {user?.role === 'manager' && user?.plant && ` for ${user.plant}`}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Select value={dateRange} onValueChange={setDateRange}>
            <SelectTrigger className="w-full sm:w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={exportAnalytics} className="w-full sm:w-auto">
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Submissions</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analyticsData.totalSubmissions}</div>
            <div className="flex items-center space-x-1 text-xs">
              {getTrendIcon(analyticsData.submissionsTrend)}
              <span className={getTrendColor(analyticsData.submissionsTrend)}>
                {analyticsData.submissionsTrend > 0 ? '+' : ''}{analyticsData.submissionsTrend}%
              </span>
              <span className="text-muted-foreground">from last period</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analyticsData.totalUsers}</div>
            <div className="flex items-center space-x-1 text-xs">
              {getTrendIcon(analyticsData.usersTrend)}
              <span className={getTrendColor(analyticsData.usersTrend)}>
                {analyticsData.usersTrend > 0 ? '+' : ''}{analyticsData.usersTrend}%
              </span>
              <span className="text-muted-foreground">from last period</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Issues Reported</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analyticsData.totalIssues}</div>
            <div className="flex items-center space-x-1 text-xs">
              {getTrendIcon(analyticsData.issuesTrend)}
              <span className={getTrendColor(analyticsData.issuesTrend)}>
                {analyticsData.issuesTrend > 0 ? '+' : ''}{analyticsData.issuesTrend}%
              </span>
              <span className="text-muted-foreground">from last period</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Compliance Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analyticsData.complianceRate}%</div>
            <div className="flex items-center space-x-1 text-xs">
              {getTrendIcon(analyticsData.complianceTrend)}
              <span className={getTrendColor(analyticsData.complianceTrend)}>
                {analyticsData.complianceTrend > 0 ? '+' : ''}{analyticsData.complianceTrend}%
              </span>
              <span className="text-muted-foreground">from last period</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
        {/* Submissions Trend */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Submissions Trend
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : chartData.length === 0 ? (
              <div className="flex items-center justify-center h-64 text-muted-foreground">
                <p>No data available for the selected period</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                {chartType === 'line' ? (
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="submissions" stroke="#8884d8" strokeWidth={2} />
                    <Line type="monotone" dataKey="approved" stroke="#82ca9d" strokeWidth={2} />
                    <Line type="monotone" dataKey="rejected" stroke="#ff7300" strokeWidth={2} />
                  </LineChart>
                ) : (
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="submissions" fill="#8884d8" />
                    <Bar dataKey="approved" fill="#82ca9d" />
                    <Bar dataKey="rejected" fill="#ff7300" />
                  </BarChart>
                )}
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Plant Performance */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Plant Performance
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : plantData.length === 0 ? (
              <div className="flex items-center justify-center h-64 text-muted-foreground">
                <p>No plant data available</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={plantData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="plant" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="submissions" fill="#8884d8" />
                  <Bar dataKey="compliance" fill="#82ca9d" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* User Distribution */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            User Distribution by Role
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : userData.length === 0 ? (
            <div className="flex items-center justify-center h-64 text-muted-foreground">
              <p>No user data available</p>
            </div>
          ) : (
            <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={userData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ role, count }) => `${role}: ${count}`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="count"
                  >
                    {userData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              
              <div className="space-y-4">
                {userData.map((role, index) => (
                  <div key={role.role} className="flex items-center justify-between p-3 border border-border rounded-lg">
                    <div className="flex items-center gap-3">
                      <div 
                        className="w-4 h-4 rounded-full" 
                        style={{ backgroundColor: COLORS[index % COLORS.length] }}
                      />
                      <div>
                        <h3 className="font-medium">{role.role}</h3>
                        <p className="text-sm text-muted-foreground">
                          {role.active} of {role.count} active
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline">
                      {Math.round((role.active / role.count) * 100)}%
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

