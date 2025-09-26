import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { KPICard } from '@/components/dashboard/KPICard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ClipboardList, AlertTriangle, CheckCircle, Play, Calendar, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface DashboardStats {
  pendingChecklists: number;
  completedToday: number;
  issuesFound: number;
  complianceRate: number;
}

interface ChecklistItem {
  id: string;
  name: string;
  plant: string;
  zone: string;
  area: string;
  dueDate: string;
  scheduledDate: string;
  status: string;
  priority: string;
}

export const TechnicianDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats>({
    pendingChecklists: 0,
    completedToday: 0,
    issuesFound: 0,
    complianceRate: 0
  });
  const [checklists, setChecklists] = useState<ChecklistItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  const fetchDashboardData = async () => {
    try {
      // Fetch pending checklists
      const { data: pendingChecklists } = await supabase
        .from('checklists')
        .select('id')
        .eq('status', 'active');

      // Fetch today's submissions
      const today = new Date().toISOString().split('T')[0];
      const { data: todaySubmissions } = await supabase
        .from('submissions')
        .select('id')
        .eq('technician_id', user?.id)
        .gte('submitted_at', `${today}T00:00:00`)
        .lte('submitted_at', `${today}T23:59:59`);

      // Fetch issues reported by this technician
      const { data: issues } = await supabase
        .from('issues')
        .select('id')
        .eq('reported_by', user?.id);

      // Fetch checklist assignments for this technician
      const { data: assignments } = await supabase
        .from('checklist_assignments')
        .select(`
          id,
          due_date,
          status,
          checklists(
            id,
            name,
            scheduled_date,
            scheduled_time,
            plants(name),
            zones(name),
            areas(name)
          )
        `)
        .eq('user_id', user?.id)
        .eq('status', 'active')
        .order('due_date', { ascending: true })
        .limit(5);

      setStats({
        pendingChecklists: pendingChecklists?.length || 0,
        completedToday: todaySubmissions?.length || 0,
        issuesFound: issues?.length || 0,
        complianceRate: 98 // This would need more complex calculation
      });

      const formattedChecklists = assignments?.map(assignment => {
        const checklist = assignment.checklists;
        const scheduledDate = checklist.scheduled_date ? new Date(checklist.scheduled_date).toLocaleDateString() : null;
        const scheduledTime = checklist.scheduled_time || null;
        const scheduledInfo = scheduledDate && scheduledTime ? `${scheduledDate} at ${scheduledTime}` : 
                             scheduledDate ? scheduledDate : 
                             'No schedule set';
        
        return {
          id: checklist.id,
          name: checklist.name,
          plant: checklist.plants?.name || 'Unknown',
          zone: checklist.zones?.name || 'All Zones',
          area: checklist.areas?.name || 'All Areas',
          dueDate: new Date(assignment.due_date).toLocaleDateString(),
          scheduledDate: scheduledInfo,
          status: assignment.status,
          priority: 'medium' // Could be calculated based on due date proximity
        };
      }) || [];

      setChecklists(formattedChecklists);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary">Pending</Badge>;
      case 'in_progress':
        return <Badge className="bg-warning/10 text-warning-foreground border-warning/20">In Progress</Badge>;
      case 'completed':
        return <Badge className="status-approved">Completed</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'high':
        return <Badge variant="destructive">High</Badge>;
      case 'medium':
        return <Badge className="bg-warning/10 text-warning-foreground border-warning/20">Medium</Badge>;
      case 'low':
        return <Badge className="status-approved">Low</Badge>;
      default:
        return <Badge variant="secondary">{priority}</Badge>;
    }
  };

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-3xl font-bold text-foreground">
          Welcome back, {user?.name}
        </h1>
        <p className="text-muted-foreground">
          Here's your overview for today at {user?.plant}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Pending Checklists"
          value={stats.pendingChecklists}
          description="Available to complete"
          icon={ClipboardList}
          variant="warning"
        />
        <KPICard
          title="Completed Today"
          value={stats.completedToday}
          description="Tasks finished"
          icon={CheckCircle}
          variant="success"
        />
        <KPICard
          title="Issues Found"
          value={stats.issuesFound}
          description="Reported by you"
          icon={AlertTriangle}
          variant="destructive"
        />
        <KPICard
          title="Compliance Rate"
          value={`${stats.complianceRate}%`}
          description="This month"
          icon={CheckCircle}
          variant="success"
        />
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Play className="h-5 w-5" />
            Quick Actions
          </CardTitle>
          <CardDescription>
            Start your daily tasks or access frequently used features
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <Button onClick={() => navigate('/checklists')} className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4" />
              Start Checklist
            </Button>
            <Button variant="outline" onClick={() => navigate('/logbook')}>
              <Calendar className="h-4 w-4 mr-2" />
              Open Logbook
            </Button>
            <Button variant="outline" onClick={() => navigate('/submissions')}>
              View Submissions
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Assigned Checklists */}
      <Card>
        <CardHeader>
          <CardTitle>Today's Checklists</CardTitle>
          <CardDescription>
            Checklists assigned to you for completion
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : (
            <div className="space-y-4">
              {checklists.map((checklist) => (
              <div key={checklist.id} className="checklist-item">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-medium">{checklist.name}</h3>
                    {getStatusBadge(checklist.status)}
                    {getPriorityBadge(checklist.priority)}
                  </div>
                  <div className="text-sm text-muted-foreground space-y-1">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      Due: {checklist.dueDate} • {checklist.area}
                    </span>
                    <span className="flex items-center gap-1 text-xs">
                      <Calendar className="h-3 w-3" />
                      Scheduled: {checklist.scheduledDate}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  {checklist.status === 'pending' && (
                    <Button size="sm" onClick={() => navigate(`/checklists/${checklist.id}`)}>
                      Start
                    </Button>
                  )}
                  {checklist.status === 'in_progress' && (
                    <Button size="sm" variant="outline" onClick={() => navigate(`/checklists/${checklist.id}`)}>
                      Resume
                    </Button>
                  )}
                  {checklist.status === 'completed' && (
                    <Button size="sm" variant="ghost" onClick={() => navigate(`/submissions/${checklist.id}`)}>
                      View
                    </Button>
                  )}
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