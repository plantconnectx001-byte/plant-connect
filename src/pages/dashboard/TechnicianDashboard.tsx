import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { KPICard } from '@/components/dashboard/KPICard';
import { 
  ClipboardList, 
  AlertTriangle, 
  CheckCircle, 
  Play, 
  Calendar, 
  Clock,
  Search,
  Filter,
  MapPin,
  Users,
  Eye,
  XCircle,
  TrendingUp,
  TrendingDown
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { calculateTrend, formatTrendText, getWeeklyComparison } from '@/lib/trendCalculations';

interface DashboardStats {
  pendingChecklists: number;
  completedToday: number;
  issuesFound: number;
  trends: {
    pendingChecklists: { value: number; isUpward: boolean };
    completedToday: { value: number; isUpward: boolean };
    issuesFound: { value: number; isUpward: boolean };
  };
}

interface ChecklistAssignment {
  id: string;
  assignment_id: string;
  checklist_id: string;
  user_id: string;
  status: 'pending' | 'in_progress' | 'completed' | 'overdue' | 'submitted';
  scheduled_date: string;
  scheduled_time?: string;
  due_date: string;
  assigned_at: string;
  completed_at?: string;
  checklist_name: string;
  plant_name: string;
  zone_name: string;
  area_name: string;
  shift: string;
  assignment_type: 'single' | 'recurring';
  frequency?: string;
  instructions?: string;
  assigned_by_name: string;
  has_issues?: boolean;
}

export const TechnicianDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats>({
    pendingChecklists: 0,
    completedToday: 0,
    issuesFound: 0,
    trends: {
      pendingChecklists: { value: 0, isUpward: false },
      completedToday: { value: 0, isUpward: false },
      issuesFound: { value: 0, isUpward: false }
    }
  });
  const [assignments, setAssignments] = useState<ChecklistAssignment[]>([]);
  const [filteredAssignments, setFilteredAssignments] = useState<ChecklistAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [areaFilter, setAreaFilter] = useState('all');
  const [activeFilters, setActiveFilters] = useState<string[]>([]);

  useEffect(() => {
    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  useEffect(() => {
    filterAssignments();
  }, [assignments, searchTerm, statusFilter, areaFilter, activeFilters]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      // Fetch all assignments for this technician
      const { data: assignmentsData, error } = await supabase
        .from('checklist_assignments' as any)
        .select(`
          *,
          checklists(
            id,
            name,
            plants(name),
            zones(name),
            areas(name)
          )
        `)
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch submissions for these assignments to determine actual status
      const assignmentIds = (assignmentsData || []).map((a: any) => a.id);
      const { data: submissionsData } = await supabase
        .from('submissions')
        .select('checklist_id, status, submitted_at, responses')
        .eq('technician_id', user?.id)
        .in('checklist_id', (assignmentsData || []).map((a: any) => a.checklist_id));

      // Create a map of assignment_id to submission status
      // Use assignment_id stored in responses to match submissions to specific assignments
      const submissionMap = new Map();
      
      (submissionsData || []).forEach((submission: any) => {
        // Extract assignment_id from responses
        const assignmentId = submission.responses?.assignment_id;
        if (assignmentId) {
          submissionMap.set(assignmentId, submission);
        }
      });

      // Process all assignments with proper status determination
      const processedAssignments = (assignmentsData || []).map((assignment: any) => {
        const submission = submissionMap.get(assignment.id);
        let actualStatus = assignment.status;
        
        // Determine actual status based on assignment and submission
        if (submission) {
          if (submission.status === 'pending' || submission.status === 'in_review') {
            actualStatus = 'submitted';
          } else if (submission.status === 'approved') {
            actualStatus = 'completed';
          } else if (submission.status === 'rejected') {
            actualStatus = 'pending'; // Reset to pending if rejected
          }
        } else if (assignment.status === 'pending') {
          // Check if overdue
          const dueDate = new Date(assignment.due_date);
          const now = new Date();
          if (dueDate < now) {
            actualStatus = 'overdue';
          }
        }

        return {
          id: assignment.id,
          assignment_id: assignment.id,
          checklist_id: assignment.checklist_id,
          user_id: assignment.user_id,
          status: actualStatus,
          scheduled_date: assignment.due_date?.split('T')[0] || new Date().toISOString().split('T')[0],
          scheduled_time: assignment.due_date?.split('T')[1] || '17:00:00',
          due_date: assignment.due_date || new Date().toISOString(),
          assigned_at: assignment.assigned_at,
          completed_at: assignment.completed_at,
          checklist_name: assignment.checklists?.name || 'Unknown Checklist',
          plant_name: assignment.checklists?.plants?.name || 'Unknown Plant',
          zone_name: assignment.checklists?.zones?.name || 'All Zones',
          area_name: assignment.checklists?.areas?.name || 'All Areas',
          shift: assignment.shift || 'all',
          assignment_type: assignment.assignment_type || 'single',
          frequency: assignment.frequency,
          instructions: assignment.instructions,
          assigned_by_name: 'Supervisor', // Default assigned by
          has_issues: false // Will be updated below
        };
      });

      // Check for issues in completed assignments
      const completedAssignments = processedAssignments.filter(a => a.status === 'completed');
      if (completedAssignments.length > 0) {
        const completedChecklistIds = completedAssignments.map(a => a.checklist_id);
        
        // Fetch issues for these checklists
        const { data: issuesData } = await supabase
          .from('issues')
          .select('submission_id, submissions(checklist_id), status, reported_by')
          .in('submissions.checklist_id', completedChecklistIds)
          .eq('reported_by', user?.id)
          .in('status', ['open', 'in_progress']);
          
        console.log('Technician Dashboard - Issues Query Debug:', {
          completedChecklistIds,
          userId: user?.id,
          issuesFound: issuesData?.length || 0,
          issues: issuesData
        });
        
        // Update has_issues flag for assignments with unresolved issues
        if (issuesData) {
          const checklistIdsWithIssues = new Set(
            issuesData.map(issue => issue.submissions?.checklist_id).filter(Boolean)
          );
          
          processedAssignments.forEach(assignment => {
            if (checklistIdsWithIssues.has(assignment.checklist_id)) {
              assignment.has_issues = true;
            }
          });
        }
      }

      setAssignments(processedAssignments);

      // Calculate stats based on what's actually shown in the table
      const pendingCount = processedAssignments.filter(a => a.status === 'active').length;
      const submittedCount = processedAssignments.filter(a => a.status === 'submitted').length;
      
      // Count completed today (both completed assignments and approved submissions)
      const completedToday = processedAssignments.filter(a => 
        a.status === 'completed' && 
        new Date(a.completed_at || '').toDateString() === new Date().toDateString()
      ).length;
      
      // Also count approved submissions from today
      const approvedSubmissionsToday = (submissionsData || []).filter(s => 
        s.status === 'approved' && 
        new Date(s.submitted_at).toDateString() === new Date().toDateString()
      ).length;
      
      const totalCompletedToday = completedToday + approvedSubmissionsToday;
      
      // Fetch issues count from issues table for today
      const { data: issuesData } = await supabase
        .from('issues')
        .select('id')
        .eq('reported_by', user?.id)
        .in('status', ['open', 'in_progress'])
        .gte('created_at', new Date().toISOString().split('T')[0]);
      
      const issuesCount = issuesData?.length || 0;
      
      // Calculate compliance rate (completed + submitted as they are both "done" from technician perspective)
      const totalAssignments = processedAssignments.length;
      const completedAssignmentsCount = processedAssignments.filter(a => 
        a.status === 'completed' || a.status === 'submitted'
      ).length;
      const complianceRate = totalAssignments > 0 ? Math.round((completedAssignmentsCount / totalAssignments) * 100) : 0;

      // Calculate trends by comparing with previous week
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      const oneWeekAgoStr = oneWeekAgo.toISOString().split('T')[0];

      // Get previous week data for comparison
      const { data: prevWeekAssignments } = await supabase
        .from('checklist_assignments' as any)
        .select('status, completed_at')
        .eq('user_id', user?.id)
        .gte('assigned_at', oneWeekAgoStr)
        .lt('assigned_at', new Date().toISOString().split('T')[0]);

      const { data: prevWeekIssues } = await supabase
        .from('issues')
        .select('id')
        .eq('reported_by', user?.id)
        .gte('created_at', oneWeekAgoStr)
        .lt('created_at', new Date().toISOString().split('T')[0]);

      // Calculate previous week stats
      const prevPendingCount = (prevWeekAssignments || []).filter((a: any) => a.status === 'pending').length;
      const prevCompletedToday = (prevWeekAssignments || []).filter((a: any) => 
        a.status === 'completed' && 
        new Date(a.completed_at || '').toDateString() === new Date().toDateString()
      ).length;
      const prevIssuesCount = prevWeekIssues?.length || 0;

      // Calculate trends
      const pendingTrend = calculateTrend(pendingCount, prevPendingCount);
      const completedTrend = calculateTrend(totalCompletedToday, prevCompletedToday);
      const issuesTrend = calculateTrend(issuesCount, prevIssuesCount);

      setStats({
        pendingChecklists: pendingCount, // Only show truly pending assignments
        completedToday: totalCompletedToday,
        issuesFound: issuesCount,
        trends: {
          pendingChecklists: { value: pendingTrend.percentage, isUpward: pendingTrend.trend === 'up' },
          completedToday: { value: completedTrend.percentage, isUpward: completedTrend.trend === 'up' },
          issuesFound: { value: issuesTrend.percentage, isUpward: issuesTrend.trend === 'up' }
        }
      });

    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterAssignments = () => {
    let filtered = [...assignments];

    // Debug: Check what assignments we have
    console.log('Current assignments:', assignments.length);
    console.log('Assignment statuses:', assignments.map(a => ({ id: a.id, status: a.status, name: a.checklist_name })));

    // Exclude only completed assignments from dashboard
    // Keep pending, submitted, and overdue assignments visible
    filtered = filtered.filter(assignment => 
      assignment.status !== 'completed'
    );

    console.log('Filtered assignments:', filtered.length);
    console.log('Filtered statuses:', filtered.map(a => ({ id: a.id, status: a.status, name: a.checklist_name })));

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(assignment =>
        assignment.checklist_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        assignment.plant_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        assignment.zone_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        assignment.area_name.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(assignment => assignment.status === statusFilter);
    }

    // Area filter
    if (areaFilter !== 'all') {
      filtered = filtered.filter(assignment => assignment.area_name === areaFilter);
    }

    // Active filters (from filter pills)
    activeFilters.forEach(filter => {
      if (filter === 'Pending') {
        filtered = filtered.filter(assignment => assignment.status === 'pending');
      } else if (filter === 'Boiler Room') {
        filtered = filtered.filter(assignment => 
          assignment.area_name.toLowerCase().includes('boiler') ||
          assignment.zone_name.toLowerCase().includes('boiler')
        );
      }
    });

    setFilteredAssignments(filtered);
  };

  const removeFilter = (filterToRemove: string) => {
    setActiveFilters(prev => prev.filter(f => f !== filterToRemove));
  };

  const addFilter = (filter: string) => {
    if (!activeFilters.includes(filter)) {
      setActiveFilters(prev => [...prev, filter]);
    }
  };

  const getUniqueAreas = () => {
    return [...new Set(assignments.map(a => a.area_name))].filter(Boolean);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary" className="bg-orange-100 text-orange-800">Pending</Badge>;
      case 'in_progress':
        return <Badge variant="secondary" className="bg-blue-100 text-blue-800">In Progress</Badge>;
      case 'submitted':
        return <Badge variant="secondary" className="bg-purple-100 text-purple-800">Submitted</Badge>;
      case 'completed':
        return <Badge variant="default" className="bg-green-100 text-green-800">Completed</Badge>;
      case 'overdue':
        return <Badge variant="destructive">Overdue</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <Clock className="h-4 w-4 text-orange-500" />;
      case 'in_progress':
        return <Play className="h-4 w-4 text-blue-500" />;
      case 'submitted':
        return <ClipboardList className="h-4 w-4 text-purple-500" />;
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'overdue':
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <AlertTriangle className="h-4 w-4 text-gray-500" />;
    }
  };

  const getActionButtons = (assignment: ChecklistAssignment) => {
    const buttons = [];
    
    // Primary action button based on status
    switch (assignment.status) {
      case 'pending':
        buttons.push(
          <Button 
            key="start"
            size="sm" 
            variant="success"
            onClick={() => navigate(`/checklists/${assignment.checklist_id}/execute?assignment=${assignment.id}`)}
          >
            <Play className="h-4 w-4 mr-1" />
            Start Checklist
          </Button>
        );
        break;
      case 'in_progress':
        buttons.push(
          <Button 
            key="resume"
            size="sm" 
            variant="outline-info"
            onClick={() => navigate(`/checklists/${assignment.checklist_id}/execute?assignment=${assignment.id}`)}
          >
            <Play className="h-4 w-4 mr-1" />
            Resume Checklist
          </Button>
        );
        break;
      case 'submitted':
        buttons.push(
          <Button 
            key="view-submission"
            size="sm" 
            variant="outline-info"
            onClick={() => navigate(`/submissions`)}
          >
            <ClipboardList className="h-4 w-4 mr-1" />
            View Submission
          </Button>
        );
        break;
      case 'overdue':
        buttons.push(
          <Button 
            key="start-overdue"
            size="sm" 
            variant="outline-danger"
            onClick={() => navigate(`/checklists/${assignment.checklist_id}/execute?assignment=${assignment.id}`)}
          >
            <Play className="h-4 w-4 mr-1" />
            Start Checklist
          </Button>
        );
        break;
    }
    
    // Always add View button
    buttons.push(
      <Button 
        key="view"
        size="sm" 
        variant="outline"
        className="ml-2"
        onClick={() => navigate(`/checklists/${assignment.checklist_id}/view?assignment=${assignment.id}`)}
      >
        <Eye className="h-4 w-4 mr-1" />
        View
      </Button>
    );
    
    return buttons;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    if (date.toDateString() === today.toDateString()) {
      return `Today - ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
    } else if (date.toDateString() === tomorrow.toDateString()) {
      return `Tomorrow - ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
    } else {
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      });
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-4 sm:space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
          Hi {user.name}, here are your assigned checklists
        </h1>
        <p className="text-muted-foreground text-sm sm:text-base">
          Updated today at {new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        <KPICard
          title="Pending Checklists"
          value={stats.pendingChecklists}
          description="Awaiting completion"
          icon={ClipboardList}
          variant="warning"
          trend={stats.trends.pendingChecklists}
        />
        <KPICard
          title="Completed Today"
          value={stats.completedToday}
          description="Checklists completed"
          icon={CheckCircle}
          variant="success"
          trend={stats.trends.completedToday}
        />
        <KPICard
          title="Issues Found"
          value={stats.issuesFound}
          description="Requiring attention"
          icon={AlertTriangle}
          variant="destructive"
          trend={stats.trends.issuesFound}
        />
      </div>

      {/* Filters */}
      <Card className="rounded-2xl shadow-soft">
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              {activeFilters.map((filter) => (
                <Badge 
                  key={filter} 
                  variant="secondary" 
                  className="cursor-pointer hover:bg-gray-200"
                  onClick={() => removeFilter(filter)}
                >
                  {filter}
                  <XCircle className="h-3 w-3 ml-1" />
                </Badge>
              ))}
            </div>
            
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="submitted">Submitted</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
              </SelectContent>
            </Select>

            <Select value={areaFilter} onValueChange={setAreaFilter}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Area" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Areas</SelectItem>
                {getUniqueAreas().map((area) => (
                  <SelectItem key={area} value={area}>{area}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => {
                setStatusFilter('all');
                setAreaFilter('all');
                setSearchTerm('');
                setActiveFilters([]);
              }}
            >
              <Filter className="h-4 w-4 mr-1" />
              Clear filters
            </Button>
            
            <div className="ml-auto">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search Checklist Name / Area"
                  className="pl-9 w-[300px]"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Checklists Table */}
      <Card className="rounded-2xl shadow-soft">
        <CardHeader>
          <CardTitle>Your Checklists</CardTitle>
          <CardDescription>
            Manage and track your assigned checklists
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : filteredAssignments.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground">
              <ClipboardList className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p>No checklists found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Checklist Name</TableHead>
                    <TableHead>Plant</TableHead>
                    <TableHead>Zone/Area</TableHead>
                    <TableHead>Submission Due</TableHead>
                    <TableHead>Shift</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAssignments.map((assignment) => (
                    <TableRow key={assignment.id}>
                      <TableCell className="font-medium">
                        {assignment.checklist_name}
                      </TableCell>
                      <TableCell>{assignment.plant_name}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-muted-foreground" />
                          {assignment.zone_name} / {assignment.area_name}
                  </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-muted-foreground" />
                          <div>
                            <div className="text-sm font-medium">{formatDate(assignment.scheduled_date)}</div>
                            {assignment.scheduled_time && (
                              <div className="text-xs text-muted-foreground">{assignment.scheduled_time}</div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          <div>
                            <div className="text-sm font-medium capitalize">{assignment.shift}</div>
                            {assignment.assignment_type === 'recurring' && assignment.frequency && (
                              <div className="text-xs text-muted-foreground">{assignment.frequency}</div>
                            )}
                          </div>
                  </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {getStatusIcon(assignment.status)}
                          {getStatusBadge(assignment.status)}
                </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {getActionButtons(assignment)}
                </div>
                      </TableCell>
                    </TableRow>
              ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};