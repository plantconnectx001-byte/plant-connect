import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  LineChart, 
  Line, 
  PieChart, 
  Pie, 
  Cell, 
  AreaChart, 
  Area,
  ComposedChart,
  Scatter,
  ScatterChart
} from 'recharts';
import { 
  TrendingUp, 
  TrendingDown, 
  Activity, 
  Users, 
  CheckCircle, 
  AlertTriangle, 
  Calendar, 
  Download,
  MapPin,
  Clock,
  Target,
  BarChart3
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface ZonePerformance {
  zone: string;
  submissions: number;
  completed: number;
  compliance: number;
  issues: number;
  activeUsers: number;
  avgResponseTime: number;
}

interface TechnicianPerformance {
  name: string;
  zone: string;
  submissions: number;
  completed: number;
  compliance: number;
  issues: number;
  avgTime: number;
}

interface IssueTrend {
  date: string;
  total: number;
  resolved: number;
  critical: number;
}

interface ComplianceTrend {
  date: string;
  overall: number;
  zone1: number;
  zone2: number;
  zone3: number;
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D'];

export const ManagerAnalytics = () => {
  const { user } = useAuth();
  const [zonePerformance, setZonePerformance] = useState<ZonePerformance[]>([]);
  const [technicianPerformance, setTechnicianPerformance] = useState<TechnicianPerformance[]>([]);
  const [issueTrends, setIssueTrends] = useState<IssueTrend[]>([]);
  const [complianceTrends, setComplianceTrends] = useState<ComplianceTrend[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('30');
  const [selectedZone, setSelectedZone] = useState('all');

  useEffect(() => {
    if (user?.role === 'manager' && user?.plant) {
      fetchAnalyticsData();
    }
  }, [user, dateRange, selectedZone]);

  const fetchAnalyticsData = async () => {
    try {
      setLoading(true);
      
      if (!user?.plant) return;

      const days = parseInt(dateRange);
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
      const startDateStr = startDate.toISOString().split('T')[0];

      // Fetch zones for the plant
      const { data: zones } = await supabase
        .from('zones')
        .select('id, name, plant_id, plants(name)')
        .eq('plants.name', user.plant);

      // Fetch users in the plant
      const { data: users } = await supabase
        .from('profiles')
        .select('user_id, name, role, is_active, plant, zone, area')
        .eq('plant', user.plant);

      // Fetch submissions
      const { data: submissions } = await supabase
        .from('submissions')
        .select(`
          id,
          status,
          submitted_at,
          completed_at,
          technician_id,
          checklists(plants(name))
        `)
        .eq('checklists.plants.name', user.plant)
        .gte('submitted_at', `${startDateStr}T00:00:00`);

      // Fetch issues
      const { data: issues } = await supabase
        .from('issues')
        .select('id, status, created_at, resolved_at, priority, zone, reported_by')
        .eq('plant', user.plant)
        .gte('created_at', `${startDateStr}T00:00:00`);

      // Calculate zone performance
      const zonePerformanceData = zones?.map(zone => {
        const zoneUsers = users?.filter(u => u.zone === zone.name) || [];
        const zoneSubmissions = submissions?.filter(s => 
          zoneUsers.some(u => u.user_id === s.technician_id)
        ) || [];
        const zoneIssues = issues?.filter(i => i.zone === zone.name) || [];
        
        const completed = zoneSubmissions.filter(s => s.status === 'approved').length;
        const compliance = zoneSubmissions.length > 0 ? 
          Math.round((completed / zoneSubmissions.length) * 100) : 0;

        return {
          zone: zone.name,
          submissions: zoneSubmissions.length,
          completed,
          compliance,
          issues: zoneIssues.length,
          activeUsers: zoneUsers.filter(u => u.is_active).length,
          avgResponseTime: 2.5 // Mock calculation
        };
      }) || [];

      // Calculate technician performance
      const technicianPerformanceData = users?.filter(u => u.role === 'technician')
        .map(tech => {
          const techSubmissions = submissions?.filter(s => s.technician_id === tech.user_id) || [];
          const techIssues = issues?.filter(i => i.reported_by === tech.user_id) || [];
          
          const completed = techSubmissions.filter(s => s.status === 'approved').length;
          const compliance = techSubmissions.length > 0 ? 
            Math.round((completed / techSubmissions.length) * 100) : 0;

          return {
            name: tech.name || 'Unknown',
            zone: tech.zone || 'Unknown',
            submissions: techSubmissions.length,
            completed,
            compliance,
            issues: techIssues.length,
            avgTime: 1.8 // Mock calculation
          };
        })
        .sort((a, b) => b.completed - a.completed) || [];

      // Generate issue trends for last 30 days
      const issueTrendsData = [];
      for (let i = 29; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];
        
        const dayIssues = issues?.filter(i => 
          i.created_at?.startsWith(dateStr)
        ) || [];
        
        issueTrendsData.push({
          date: dateStr,
          total: dayIssues.length,
          resolved: dayIssues.filter(i => i.status === 'resolved').length,
          critical: dayIssues.filter(i => i.priority === 'high').length
        });
      }

      // Generate compliance trends
      const complianceTrendsData = [];
      for (let i = 29; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];
        
        const daySubmissions = submissions?.filter(s => 
          s.submitted_at?.startsWith(dateStr)
        ) || [];
        
        const overall = daySubmissions.length > 0 ? 
          Math.round((daySubmissions.filter(s => s.status === 'approved').length / daySubmissions.length) * 100) : 0;

        complianceTrendsData.push({
          date: dateStr,
          overall,
          zone1: overall + Math.random() * 10 - 5, // Mock zone data
          zone2: overall + Math.random() * 10 - 5,
          zone3: overall + Math.random() * 10 - 5
        });
      }

      setZonePerformance(zonePerformanceData);
      setTechnicianPerformance(technicianPerformanceData);
      setIssueTrends(issueTrendsData);
      setComplianceTrends(complianceTrendsData);

    } catch (error) {
      console.error('Error fetching analytics data:', error);
      toast({
        title: 'Error loading analytics',
        description: 'Failed to load analytics data',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const exportAnalytics = () => {
    const csvData = [
      ['Zone', 'Submissions', 'Completed', 'Compliance %', 'Issues', 'Active Users'],
      ...zonePerformance.map(zone => [
        zone.zone,
        zone.submissions,
        zone.completed,
        zone.compliance,
        zone.issues,
        zone.activeUsers
      ])
    ];

    const csvContent = csvData.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `manager-analytics-${user?.plant}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);

    toast({
      title: 'Analytics exported',
      description: 'Analytics data has been downloaded as CSV',
    });
  };

  if (!user || user.role !== 'manager') {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <AlertTriangle className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Access denied. Manager role required.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            Manager Analytics - {user.plant}
          </h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            Comprehensive plant and zone performance analytics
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

      {/* Zone Performance Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Zone Performance Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={400}>
              <ComposedChart data={zonePerformance}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="zone" />
                <YAxis yAxisId="left" />
                <YAxis yAxisId="right" orientation="right" />
                <Tooltip />
                <Bar yAxisId="left" dataKey="submissions" fill="#8884d8" name="Submissions" />
                <Bar yAxisId="left" dataKey="completed" fill="#82ca9d" name="Completed" />
                <Line yAxisId="right" type="monotone" dataKey="compliance" stroke="#ff7300" name="Compliance %" />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Compliance Trends */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Compliance Trends
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={complianceTrends}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="overall" stroke="#8884d8" strokeWidth={2} name="Overall" />
                  <Line type="monotone" dataKey="zone1" stroke="#82ca9d" strokeWidth={2} name="Zone 1" />
                  <Line type="monotone" dataKey="zone2" stroke="#ffc658" strokeWidth={2} name="Zone 2" />
                  <Line type="monotone" dataKey="zone3" stroke="#ff7300" strokeWidth={2} name="Zone 3" />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              Issue Trends
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={issueTrends}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Area type="monotone" dataKey="total" stackId="1" stroke="#8884d8" fill="#8884d8" name="Total Issues" />
                  <Area type="monotone" dataKey="resolved" stackId="1" stroke="#82ca9d" fill="#82ca9d" name="Resolved" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Technician Performance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Technician Performance
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : (
            <div className="space-y-4">
              {technicianPerformance.slice(0, 10).map((tech, index) => (
                <div key={tech.name} className="flex items-center justify-between p-4 border border-border rounded-lg">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${
                      index < 3 ? 'bg-yellow-500 text-white' : 'bg-primary/10 text-primary'
                    }`}>
                      {index + 1}
                    </div>
                    <div>
                      <h3 className="font-medium">{tech.name}</h3>
                      <p className="text-sm text-muted-foreground">{tech.zone}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="text-center">
                      <div className="text-2xl font-bold">{tech.completed}</div>
                      <div className="text-xs text-muted-foreground">Completed</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold">{tech.compliance}%</div>
                      <div className="text-xs text-muted-foreground">Compliance</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold">{tech.issues}</div>
                      <div className="text-xs text-muted-foreground">Issues</div>
                    </div>
                    <Badge variant={tech.compliance >= 90 ? 'default' : tech.compliance >= 70 ? 'secondary' : 'destructive'}>
                      {tech.compliance >= 90 ? 'Excellent' : tech.compliance >= 70 ? 'Good' : 'Needs Improvement'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
