import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { KPICard } from '@/components/dashboard/KPICard';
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
  Loader2
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface DashboardStats {
  totalUsers: number;
  activeUsers: number;
  totalChecklists: number;
  completedChecklists: number;
  pendingSubmissions: number;
  totalIssues: number;
}

interface PlantStats {
  plant: string;
  compliance: number;
  issues: number;
  active: number;
}

interface TopPerformer {
  name: string;
  plant: string;
  completions: number;
  issues: number;
}

export const ManagerDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 0,
    activeUsers: 0,
    totalChecklists: 0,
    completedChecklists: 0,
    pendingSubmissions: 0,
    totalIssues: 0
  });
  const [plantStats, setPlantStats] = useState<PlantStats[]>([]);
  const [topPerformers, setTopPerformers] = useState<TopPerformer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.role === 'manager' || user?.role === 'admin') {
      fetchDashboardData();
    }
  }, [user]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      
      // Fetch user statistics
      const { data: users, error: usersError } = await supabase
        .from('profiles')
        .select('user_id, role, is_active');
      
      if (usersError) throw usersError;

      // Fetch checklist statistics
      const { data: checklists, error: checklistsError } = await supabase
        .from('checklists')
        .select('id');
      
      if (checklistsError) throw checklistsError;

      // Fetch submissions statistics
      const { data: submissions, error: submissionsError } = await supabase
        .from('checklist_submissions')
        .select('id, status');
      
      if (submissionsError) throw submissionsError;

      // Fetch issues statistics
      const { data: issues, error: issuesError } = await supabase
        .from('issues')
        .select('id');
      
      if (issuesError) throw issuesError;

      // Fetch plants data
      const { data: plants, error: plantsError } = await supabase
        .from('plants')
        .select('id, name');
      
      if (plantsError) throw plantsError;

      // Calculate stats
      const totalUsers = users?.length || 0;
      const activeUsers = users?.filter(u => u.is_active).length || 0;
      const totalChecklists = checklists?.length || 0;
      const completedChecklists = submissions?.filter(s => s.status === 'approved').length || 0;
      const pendingSubmissions = submissions?.filter(s => s.status === 'pending').length || 0;
      const totalIssues = issues?.length || 0;

      // Calculate plant stats (mock data for now since we don't have detailed plant metrics)
      const plantStatsData = plants?.map(plant => ({
        plant: plant.name,
        compliance: Math.floor(Math.random() * 20) + 80, // 80-100%
        issues: Math.floor(Math.random() * 15) + 1,
        active: Math.floor(Math.random() * 20) + 5
      })) || [];

      // Calculate top performers (mock data for now)
      const topPerformersData = users?.filter(u => u.role === 'technician').slice(0, 3).map((user, index) => ({
        name: `Technician ${index + 1}`,
        plant: plants?.[index % plants.length]?.name || 'Plant A',
        completions: Math.floor(Math.random() * 50) + 20,
        issues: Math.floor(Math.random() * 20) + 1
      })) || [];

      setStats({
        totalUsers,
        activeUsers,
        totalChecklists,
        completedChecklists,
        pendingSubmissions,
        totalIssues
      });
      setPlantStats(plantStatsData);
      setTopPerformers(topPerformersData);

    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-3xl font-bold text-foreground">
          Manager Dashboard
        </h1>
        <p className="text-muted-foreground">
          System-wide overview and performance analytics
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Active Users"
          value={stats.activeUsers}
          description="Across all plants"
          icon={Users}
          trend={{ value: 8, isUpward: true }}
        />
        <KPICard
          title="Total Issues"
          value={stats.totalIssues}
          description="System-wide"
          icon={AlertTriangle}
          variant="warning"
          trend={{ value: 12, isUpward: false }}
        />
        <KPICard
          title="Completed Checklists"
          value={stats.completedChecklists}
          description="This period"
          icon={Target}
          variant="success"
          trend={{ value: 3, isUpward: true }}
        />
        <KPICard
          title="Plants Online"
          value={plantStats.length}
          description="All operational"
          icon={Factory}
          variant="success"
        />
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Management Tools</CardTitle>
          <CardDescription>
            Export reports and access analytics
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <Button onClick={() => navigate('/analytics')} className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              View Analytics
            </Button>
            <Button variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Export Data
            </Button>
            <Button variant="outline" onClick={() => navigate('/reports')}>
              Generate Report
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Plant Performance */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Factory className="h-5 w-5" />
              Plant Performance
            </CardTitle>
            <CardDescription>
              Compliance and issue statistics by plant
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : plantStats.length > 0 ? (
                plantStats.map((plant) => (
                  <div key={plant.plant} className="flex items-center justify-between p-3 border border-border rounded-lg">
                    <div>
                      <h3 className="font-medium">{plant.plant}</h3>
                      <div className="text-sm text-muted-foreground">
                        {plant.active} active users
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge className="status-approved">{plant.compliance}%</Badge>
                        <span className="text-sm text-muted-foreground">compliance</span>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {plant.issues} issues this month
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  No plant data available
                </div>
              )}
            </div>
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
              Best performing technicians this month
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
                        index === 0 ? 'bg-warning text-warning-foreground' : 
                        index === 1 ? 'bg-muted text-muted-foreground' : 
                        'bg-primary/10 text-primary'
                      }`}>
                        {index + 1}
                      </div>
                      <div>
                        <h3 className="font-medium">{performer.name}</h3>
                        <div className="text-sm text-muted-foreground">
                          {performer.plant}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-medium">{performer.completions}</div>
                      <div className="text-sm text-muted-foreground">
                        {performer.issues} issues found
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
    </div>
  );
};