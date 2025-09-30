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
import { NotificationService } from '@/utils/notificationService';
import { calculateTrend, formatTrendText } from '@/lib/trendCalculations';

interface SubmissionData {
  id: string;
  checklist_name: string;
  technician_name: string;
  plant_name: string;
  zone_name: string;
  submitted_at: string;
  status: string;
  issues_count: number;
  assignment_id?: string;
  assignment?: any;
}

interface DashboardStats {
  pendingReviews: number;
  approvedToday: number;
  issuesFound: number;
  teamMembers: number;
  activeTechnicians: number;
  totalAssignments: number;
  completedAssignments: number;
  trends: {
    pendingReviews: { value: number; isUpward: boolean };
    approvedToday: { value: number; isUpward: boolean };
    issuesFound: { value: number; isUpward: boolean };
    teamMembers: { value: number; isUpward: boolean };
    activeTechnicians: { value: number; isUpward: boolean };
    totalAssignments: { value: number; isUpward: boolean };
    completedAssignments: { value: number; isUpward: boolean };
  };
}

interface TeamMember {
  user_id: string;
  name: string;
  role: string;
  status: string;
  plant?: { name: string };
  zone?: { name: string };
  area?: { name: string };
}

export const SupervisorDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [submissions, setSubmissions] = useState<SubmissionData[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    pendingReviews: 0,
    approvedToday: 0,
    issuesFound: 0,
    teamMembers: 0,
    activeTechnicians: 0,
    totalAssignments: 0,
    completedAssignments: 0,
    trends: {
      pendingReviews: { value: 0, isUpward: false },
      approvedToday: { value: 0, isUpward: false },
      issuesFound: { value: 0, isUpward: false },
      teamMembers: { value: 0, isUpward: false },
      activeTechnicians: { value: 0, isUpward: false },
      totalAssignments: { value: 0, isUpward: false },
      completedAssignments: { value: 0, isUpward: false }
    }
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
      
      console.log('Supervisor Dashboard - Team Technicians Debug:', {
        supervisorZoneId: user.zone_id,
        teamTechniciansFound: teamTechnicians?.length || 0,
        technicianIds
      });

      // Fetch submissions from technicians in supervisor's zone
      let submissionsQuery = supabase
        .from('submissions')
        .select(`
          id,
          status,
          submitted_at,
          technician_id,
          responses,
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
        .select('id, status, reported_by')
        .in('status', ['open', 'in_progress']);

      if (technicianIds.length > 0) {
        issuesQuery = issuesQuery.in('reported_by', technicianIds);
      }

      const { data: issuesData } = await issuesQuery;
      
      console.log('Supervisor Dashboard - Issues Query Debug:', {
        technicianIds,
        issuesFound: issuesData?.length || 0,
        issues: issuesData
      });

      // Fetch team members with their details
      const { data: teamMembersData } = await supabase
        .from('profiles')
        .select(`
          user_id,
          name,
          role,
          status,
          plant:plants(name),
          zone:zones(name),
          area:areas(name)
        `)
        .eq('role', 'technician')
        .eq('zone_id', user.zone_id)
        .eq('status', 'active');

      // Fetch assignments data with proper linking to submissions
      const { data: assignmentsData } = await supabase
        .from('checklist_assignments' as any)
        .select(`
          id, 
          status, 
          user_id,
          checklist_id,
          due_date,
          created_at
        `)
        .in('user_id', technicianIds);

      // Create a map of assignment_id to assignment for proper linking
      const assignmentMap = new Map();
      (assignmentsData || []).forEach((assignment: any) => {
        assignmentMap.set(assignment.id, assignment);
      });

      // Link submissions to their specific assignments using assignment_id from responses
      const linkedSubmissions = (submissionsData || []).map((submission: any) => {
        const assignmentId = submission.responses?.assignment_id;
        const assignment = assignmentId ? assignmentMap.get(assignmentId) : null;
        
        // Debug logging for assignment linking
        if (assignmentId && !assignment) {
          console.warn(`Assignment ${assignmentId} not found for submission ${submission.id}`);
        }
        
        return {
          ...submission,
          assignment_id: assignmentId,
          assignment: assignment
        };
      });

      // Debug: Log assignment linking results
      console.log('Supervisor Dashboard - Assignment Linking:', {
        totalSubmissions: submissionsData?.length || 0,
        totalAssignments: assignmentsData?.length || 0,
        linkedSubmissions: linkedSubmissions.filter(s => s.assignment_id).length,
        unlinkedSubmissions: linkedSubmissions.filter(s => !s.assignment_id).length
      });

      // Team members count (technicians in supervisor's zone)
      const teamMembersCount = teamTechnicians?.length || 0;
      const activeTechnicians = teamMembersData?.filter(m => m.status === 'active').length || 0;
      const totalAssignments = assignmentsData?.length || 0;
      const completedAssignments = assignmentsData?.filter(a => a.status === 'completed').length || 0;

      // Calculate stats
      const today = new Date().toISOString().split('T')[0];
      const pendingReviews = submissionsData?.filter(s => s.status === 'pending').length || 0;
      const approvedToday = submissionsData?.filter(s => 
        s.status === 'approved' && s.submitted_at.startsWith(today)
      ).length || 0;
      const issuesFound = issuesData?.length || 0;

      // Calculate trends by comparing with previous week
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      const oneWeekAgoStr = oneWeekAgo.toISOString().split('T')[0];

      // Get previous week data for comparison
      const { data: prevWeekSubmissions } = await supabase
        .from('submissions')
        .select('status, submitted_at')
        .in('technician_id', technicianIds)
        .gte('submitted_at', oneWeekAgoStr)
        .lt('submitted_at', new Date().toISOString().split('T')[0]);

      const { data: prevWeekIssues } = await supabase
        .from('issues')
        .select('id')
        .in('reported_by', technicianIds)
        .in('status', ['open', 'in_progress'])
        .gte('created_at', oneWeekAgoStr)
        .lt('created_at', new Date().toISOString().split('T')[0]);

      const { data: prevWeekAssignments } = await supabase
        .from('checklist_assignments' as any)
        .select('status')
        .in('user_id', technicianIds)
        .gte('assigned_at', oneWeekAgoStr)
        .lt('assigned_at', new Date().toISOString().split('T')[0]);

      // Calculate previous week stats
      const prevPendingReviews = (prevWeekSubmissions || []).filter(s => s.status === 'pending').length;
      const prevApprovedToday = (prevWeekSubmissions || []).filter(s => 
        s.status === 'approved' && s.submitted_at.startsWith(today)
      ).length;
      const prevIssuesFound = prevWeekIssues?.length || 0;
      const prevTotalAssignments = prevWeekAssignments?.length || 0;
      const prevCompletedAssignments = (prevWeekAssignments || []).filter(a => a.status === 'completed').length;

      // Calculate trends
      const pendingReviewsTrend = calculateTrend(pendingReviews, prevPendingReviews);
      const approvedTodayTrend = calculateTrend(approvedToday, prevApprovedToday);
      const issuesFoundTrend = calculateTrend(issuesFound, prevIssuesFound);
      const teamMembersTrend = calculateTrend(teamMembersCount, teamMembersCount); // No change expected
      const activeTechniciansTrend = calculateTrend(activeTechnicians, activeTechnicians); // No change expected
      const totalAssignmentsTrend = calculateTrend(totalAssignments, prevTotalAssignments);
      const completedAssignmentsTrend = calculateTrend(completedAssignments, prevCompletedAssignments);

      setTeamMembers(teamMembersData || []);
      setStats({
        pendingReviews,
        approvedToday,
        issuesFound,
        teamMembers: teamMembersCount,
        activeTechnicians,
        totalAssignments,
        completedAssignments,
        trends: {
          pendingReviews: { value: pendingReviewsTrend.percentage, isUpward: pendingReviewsTrend.trend === 'up' },
          approvedToday: { value: approvedTodayTrend.percentage, isUpward: approvedTodayTrend.trend === 'up' },
          issuesFound: { value: issuesFoundTrend.percentage, isUpward: issuesFoundTrend.trend === 'up' },
          teamMembers: { value: teamMembersTrend.percentage, isUpward: teamMembersTrend.trend === 'up' },
          activeTechnicians: { value: activeTechniciansTrend.percentage, isUpward: activeTechniciansTrend.trend === 'up' },
          totalAssignments: { value: totalAssignmentsTrend.percentage, isUpward: totalAssignmentsTrend.trend === 'up' },
          completedAssignments: { value: completedAssignmentsTrend.percentage, isUpward: completedAssignmentsTrend.trend === 'up' }
        }
      });

      // Format submissions data using linked submissions
      const formattedSubmissions = linkedSubmissions?.map(submission => ({
        id: submission.id,
        checklist_name: submission.checklists?.name || 'Unknown',
        technician_name: profileMap.get(submission.technician_id) || 'Unknown',
        plant_name: plantMap.get(submission.checklists?.plant_id) || 'Unknown',
        zone_name: submission.checklists?.zone_id ? zoneMap.get(submission.checklists.zone_id) || 'Unknown Zone' : 'All Zones',
        submitted_at: new Date(submission.submitted_at).toLocaleString(),
        assignment_id: submission.assignment_id,
        assignment: submission.assignment,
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
      // Get submission details first
      const { data: submission } = await supabase
        .from('submissions')
        .select('technician_id, checklist_id, responses, checklists(name)')
        .eq('id', submissionId)
        .single();

      if (!submission) {
        throw new Error('Submission not found');
      }

      // Update submission status to approved
      const { error: submissionError } = await supabase
        .from('submissions')
        .update({ status: 'approved' })
        .eq('id', submissionId);

      if (submissionError) throw submissionError;

      // Use the new status sync service to update assignment status
      const { StatusSyncService } = await import('@/lib/statusSync');
      const syncResult = await StatusSyncService.syncSubmissionToAssignment(submissionId, 'approved');
      
      if (!syncResult.success) {
        console.error('Error syncing assignment status:', syncResult.error);
        // Don't throw error here - submission is already approved
      }

      // Send notification to technician
      if (submission?.technician_id && submission?.checklists?.name) {
        await NotificationService.notifySubmissionApproved(
          submission.technician_id,
          submission.checklists.name
        );
      }

      toast({
        title: 'Submission approved',
        description: 'The submission has been approved and assignment marked as completed',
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
      // Get submission details first
      const { data: submission } = await supabase
        .from('submissions')
        .select('technician_id, checklist_id, responses, checklists(name)')
        .eq('id', submissionId)
        .single();

      if (!submission) {
        throw new Error('Submission not found');
      }

      // Update submission status to rejected
      const { error: submissionError } = await supabase
        .from('submissions')
        .update({ status: 'rejected' })
        .eq('id', submissionId);

      if (submissionError) throw submissionError;

      // Use the new status sync service to update assignment status
      const { StatusSyncService } = await import('@/lib/statusSync');
      const syncResult = await StatusSyncService.syncSubmissionToAssignment(submissionId, 'rejected');
      
      if (!syncResult.success) {
        console.error('Error syncing assignment status:', syncResult.error);
        // Don't throw error here - submission is already rejected
      }

      // Send notification to technician
      if (submission?.technician_id && submission?.checklists?.name) {
        await NotificationService.notifySubmissionRejected(
          submission.technician_id,
          submission.checklists.name
        );
      }

      toast({
        title: 'Submission rejected',
        description: 'The submission has been rejected and assignment reset to pending',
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
    <div className="space-y-4 sm:space-y-6 fade-in p-4 sm:p-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
          Supervisor Dashboard
        </h1>
        <p className="text-muted-foreground text-sm sm:text-base">
          Review submissions and manage your team at {user?.plant}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Pending Reviews"
          value={stats.pendingReviews}
          description="Awaiting approval"
          icon={ClipboardList}
          variant="warning"
          trend={stats.trends.pendingReviews}
        />
        <KPICard
          title="Issues Found"
          value={stats.issuesFound}
          description="Requiring attention"
          icon={AlertTriangle}
          variant="destructive"
          trend={stats.trends.issuesFound}
        />
        <KPICard
          title="Team Members"
          value={stats.teamMembers}
          description="Active technicians"
          icon={Users}
          trend={stats.trends.teamMembers}
        />
        <KPICard
          title="Completion Rate"
          value={stats.totalAssignments > 0 ? `${Math.round((stats.completedAssignments / stats.totalAssignments) * 100)}%` : '0%'}
          description="Assignment completion"
          icon={CheckCheck}
          variant={stats.totalAssignments > 0 && (stats.completedAssignments / stats.totalAssignments) >= 0.8 ? 'success' : 'warning'}
        />
      </div>

      {/* Team Performance Overview */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Team Performance</CardTitle>
            <CardDescription>Assignment completion overview</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Completed Assignments</span>
                <span className="text-2xl font-bold text-green-600">{stats.completedAssignments}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Total Assignments</span>
                <span className="text-2xl font-bold text-blue-600">{stats.totalAssignments}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Active Technicians</span>
                <span className="text-2xl font-bold text-purple-600">{stats.activeTechnicians}</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-3">
                <div 
                  className="bg-gradient-to-r from-green-500 to-green-600 h-3 rounded-full transition-all duration-300"
                  style={{ 
                    width: `${stats.totalAssignments > 0 ? Math.round((stats.completedAssignments / stats.totalAssignments) * 100) : 0}%` 
                  }}
                ></div>
              </div>
              <p className="text-xs text-muted-foreground text-center">
                {stats.totalAssignments > 0 ? Math.round((stats.completedAssignments / stats.totalAssignments) * 100) : 0}% completion rate
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Today's team activity</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <span className="text-sm font-medium">Approved Today</span>
                </div>
                <span className="text-lg font-bold text-green-600">{stats.approvedToday}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-orange-50 rounded-lg">
                <div className="flex items-center gap-2">
                  <ClipboardList className="h-5 w-5 text-orange-600" />
                  <span className="text-sm font-medium">Pending Reviews</span>
                </div>
                <span className="text-lg font-bold text-orange-600">{stats.pendingReviews}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                  <span className="text-sm font-medium">Issues Found</span>
                </div>
                <span className="text-lg font-bold text-red-600">{stats.issuesFound}</span>
              </div>
            </div>
          </CardContent>
        </Card>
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
            <Button variant="outline" onClick={() => navigate('/checklist-assignments')}>
              <ClipboardList className="h-4 w-4 mr-2" />
              Assign Checklists
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Team Performance Analytics */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Team Performance Analytics</CardTitle>
            <CardDescription>Visual overview of team metrics</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {/* Completion Rate Gauge */}
              <div className="text-center">
                <div className="relative inline-flex items-center justify-center w-32 h-32">
                  <svg className="w-32 h-32 transform -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      stroke="currentColor"
                      strokeWidth="8"
                      fill="none"
                      className="text-gray-200"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      stroke="currentColor"
                      strokeWidth="8"
                      fill="none"
                      strokeDasharray={`${2 * Math.PI * 40}`}
                      strokeDashoffset={`${2 * Math.PI * 40 * (1 - (stats.totalAssignments > 0 ? stats.completedAssignments / stats.totalAssignments : 0))}`}
                      className="text-green-500 transition-all duration-300"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-green-600">
                        {stats.totalAssignments > 0 ? Math.round((stats.completedAssignments / stats.totalAssignments) * 100) : 0}%
                      </div>
                      <div className="text-xs text-muted-foreground">Completion</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Performance Metrics */}
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-3 bg-blue-50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600">{stats.totalAssignments}</div>
                  <div className="text-xs text-muted-foreground">Total Tasks</div>
                </div>
                <div className="text-center p-3 bg-green-50 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">{stats.completedAssignments}</div>
                  <div className="text-xs text-muted-foreground">Completed</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Team Members</CardTitle>
            <CardDescription>
              Technicians in your zone
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center p-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : teamMembers.length === 0 ? (
              <div className="text-center p-8 text-muted-foreground">
                <Users className="mx-auto h-12 w-12 mb-4 opacity-50" />
                <p>No team members found</p>
              </div>
            ) : (
              <div className="space-y-3">
                {teamMembers.map((member) => (
                  <div key={member.user_id} className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50 transition-colors">
                    <div className="flex-shrink-0">
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <Users className="h-4 w-4 text-primary" />
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {member.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {member.plant?.name} - {member.zone?.name}
                        {member.area?.name && ` - ${member.area.name}`}
                      </p>
                    </div>
                    <Badge variant={member.status === 'active' ? 'default' : 'secondary'} className="text-xs">
                      {member.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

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