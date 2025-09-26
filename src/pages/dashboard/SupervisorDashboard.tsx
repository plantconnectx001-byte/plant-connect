import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { KPICard } from '@/components/dashboard/KPICard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  ClipboardList, 
  AlertTriangle, 
  CheckCircle, 
  Users, 
  Eye,
  CheckCheck,
  XCircle,
  Loader2
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/hooks/use-toast';

interface SubmissionData {
  id: string;
  checklist_name: string;
  technician_name: string;
  plant_name: string;
  zone_name: string;
  submitted_at: string;
  status: string;
  issues_count: number;
}

interface DashboardStats {
  pendingReviews: number;
  approvedToday: number;
  issuesFound: number;
  teamMembers: number;
}

export const SupervisorDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [submissions, setSubmissions] = useState<SubmissionData[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    pendingReviews: 0,
    approvedToday: 0,
    issuesFound: 0,
    teamMembers: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  const fetchDashboardData = async () => {
    try {
      if (!user?.zone_id) {
        console.error('Supervisor does not have a zone assigned');
        return;
      }

      // First get technicians in supervisor's zone
      const { data: teamTechnicians } = await supabase
        .from('profiles')
        .select('user_id')
        .eq('role', 'technician')
        .eq('zone_id', user.zone_id)
        .eq('status', 'active');

      const technicianIds = teamTechnicians?.map(t => t.user_id) || [];

      // Fetch submissions from technicians in supervisor's zone
      let submissionsQuery = supabase
        .from('submissions')
        .select(`
          id,
          status,
          submitted_at,
          technician_id,
          checklists(name, plant_id, zone_id),
          issues(id)
        `)
        .order('submitted_at', { ascending: false })
        .limit(10);

      if (technicianIds.length > 0) {
        submissionsQuery = submissionsQuery.in('technician_id', technicianIds);
      } else {
        // No technicians in zone, return empty data
        setSubmissions([]);
        setStats({
          pendingReviews: 0,
          approvedToday: 0,
          issuesFound: 0,
          teamMembers: 0
        });
        return;
      }

      const { data: submissionsData } = await submissionsQuery;

      // Get user names, plants, and zones separately
      const userIds = [...new Set(submissionsData?.map(s => s.technician_id).filter(Boolean))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, name')
        .in('user_id', userIds);

      const plantIds = [...new Set(submissionsData?.map(s => s.checklists?.plant_id).filter(Boolean))];
      const { data: plants } = await supabase
        .from('plants')
        .select('id, name')
        .in('id', plantIds);

      const zoneIds = [...new Set(submissionsData?.map(s => s.checklists?.zone_id).filter(Boolean))];
      const { data: zones } = await supabase
        .from('zones')
        .select('id, name')
        .in('id', zoneIds);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p.name]) || []);
      const plantMap = new Map(plants?.map(p => [p.id, p.name]) || []);
      const zoneMap = new Map(zones?.map(z => [z.id, z.name]) || []);

      // Fetch issues count from technicians in supervisor's zone
      let issuesQuery = supabase
        .from('issues')
        .select('id')
        .eq('status', 'open');

      if (technicianIds.length > 0) {
        issuesQuery = issuesQuery.in('reported_by', technicianIds);
      }

      const { data: issuesData } = await issuesQuery;

      // Team members count (technicians in supervisor's zone)
      const teamMembers = teamTechnicians?.length || 0;

      // Calculate stats
      const today = new Date().toISOString().split('T')[0];
      const pendingReviews = submissionsData?.filter(s => s.status === 'pending').length || 0;
      const approvedToday = submissionsData?.filter(s => 
        s.status === 'approved' && s.submitted_at.startsWith(today)
      ).length || 0;
      const issuesFound = issuesData?.length || 0;

      setStats({
        pendingReviews,
        approvedToday,
        issuesFound,
        teamMembers
      });

      // Format submissions data
      const formattedSubmissions = submissionsData?.map(submission => ({
        id: submission.id,
        checklist_name: submission.checklists?.name || 'Unknown',
        technician_name: profileMap.get(submission.technician_id) || 'Unknown',
        plant_name: plantMap.get(submission.checklists?.plant_id) || 'Unknown',
        zone_name: submission.checklists?.zone_id ? zoneMap.get(submission.checklists.zone_id) || 'Unknown Zone' : 'All Zones',
        submitted_at: new Date(submission.submitted_at).toLocaleString(),
        status: submission.status,
        issues_count: submission.issues?.length || 0
      })) || [];

      setSubmissions(formattedSubmissions);
    } catch (error) {
      console.error('Error fetching supervisor dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApproveSubmission = async (submissionId: string) => {
    try {
      const { error } = await supabase
        .from('submissions')
        .update({ status: 'approved' })
        .eq('id', submissionId);

      if (error) throw error;

      toast({
        title: 'Submission approved',
        description: 'The submission has been approved successfully',
      });

      fetchDashboardData();
    } catch (error) {
      console.error('Error approving submission:', error);
      toast({
        title: 'Error approving submission',
        description: 'Failed to approve submission',
        variant: 'destructive',
      });
    }
  };

  const handleRejectSubmission = async (submissionId: string) => {
    try {
      const { error } = await supabase
        .from('submissions')
        .update({ status: 'rejected' })
        .eq('id', submissionId);

      if (error) throw error;

      toast({
        title: 'Submission rejected',
        description: 'The submission has been rejected',
      });

      fetchDashboardData();
    } catch (error) {
      console.error('Error rejecting submission:', error);
      toast({
        title: 'Error rejecting submission',
        description: 'Failed to reject submission',
        variant: 'destructive',
      });
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending_approval':
        return <Badge variant="secondary">Pending Review</Badge>;
      case 'approved':
        return <Badge className="status-approved">Approved</Badge>;
      case 'rejected':
        return <Badge className="status-rejected">Rejected</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getIssuesBadge = (count: number) => {
    if (count === 0) return <Badge className="status-approved">No Issues</Badge>;
    if (count <= 2) return <Badge className="bg-warning/10 text-warning-foreground border-warning/20">{count} Issues</Badge>;
    return <Badge variant="destructive">{count} Issues</Badge>;
  };

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-3xl font-bold text-foreground">
          Supervisor Dashboard
        </h1>
        <p className="text-muted-foreground">
          Review submissions and manage your team at {user?.plant}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Pending Reviews"
          value={stats.pendingReviews}
          description="Awaiting approval"
          icon={ClipboardList}
          variant="warning"
        />
        <KPICard
          title="Approved Today"
          value={stats.approvedToday}
          description="Submissions processed"
          icon={CheckCircle}
          variant="success"
        />
        <KPICard
          title="Issues Found"
          value={stats.issuesFound}
          description="Requiring attention"
          icon={AlertTriangle}
          variant="destructive"
        />
        <KPICard
          title="Team Members"
          value={stats.teamMembers}
          description="Active technicians"
          icon={Users}
        />
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>
            Common supervisory tasks and shortcuts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <Button onClick={() => navigate('/submissions')} className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4" />
              Review Submissions
            </Button>
            <Button variant="outline" onClick={() => navigate('/issues')}>
              <AlertTriangle className="h-4 w-4 mr-2" />
              Manage Issues
            </Button>
            <Button variant="outline" onClick={() => navigate('/reports')}>
              Generate Report
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Recent Submissions */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Submissions</CardTitle>
          <CardDescription>
            Latest checklist submissions from your team
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : submissions.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground">
              <ClipboardList className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p>No submissions found</p>
            </div>
          ) : (
            <div className="space-y-4">
              {submissions.map((submission) => (
                <div key={submission.id} className="checklist-item">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-medium">{submission.checklist_name}</h3>
                      {getStatusBadge(submission.status)}
                      {getIssuesBadge(submission.issues_count)}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      <div>By {submission.technician_name} • {submission.plant_name} - {submission.zone_name}</div>
                      <div>Submitted: {submission.submitted_at}</div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => navigate(`/submissions/${submission.id}`)}>
                      <Eye className="h-4 w-4 mr-1" />
                      View
                    </Button>
                    {submission.status === 'pending' && (
                      <>
                        <Button size="sm" variant="default" onClick={() => handleApproveSubmission(submission.id)}>
                          <CheckCheck className="h-4 w-4 mr-1" />
                          Approve
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleRejectSubmission(submission.id)}>
                          <XCircle className="h-4 w-4 mr-1" />
                          Reject
                        </Button>
                      </>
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