import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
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
  complianceRate: number;
  trends: {
    pendingChecklists: { text: string; color: string };
    completedToday: { text: string; color: string };
    issuesFound: { text: string; color: string };
    complianceRate: { text: string; color: string };
  };
}

interface ChecklistAssignment {
  id: string;
  assignment_id: string;
  checklist_id: string;
  user_id: string;
  status: 'pending' | 'in_progress' | 'completed' | 'overdue';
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
    complianceRate: 0,
    trends: {
      pendingChecklists: { text: '→ 0% vs last week', color: 'text-gray-600' },
      completedToday: { text: '→ 0% vs last week', color: 'text-gray-600' },
      issuesFound: { text: '→ 0% vs last week', color: 'text-gray-600' },
      complianceRate: { text: '→ 0% vs last week', color: 'text-gray-600' }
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

      // Process all assignments uniformly
      const processedAssignments = (assignmentsData || []).map((assignment: any) => ({
        id: assignment.id,
        assignment_id: assignment.id,
        checklist_id: assignment.checklist_id,
        user_id: assignment.user_id,
        status: assignment.status,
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
      }));

      // Check for issues in completed assignments
      const completedAssignments = processedAssignments.filter(a => a.status === 'completed');
      if (completedAssignments.length > 0) {
        const completedChecklistIds = completedAssignments.map(a => a.checklist_id);
        
        // Fetch issues for these checklists
        const { data: issuesData } = await supabase
          .from('issues')
          .select('submission_id, submissions(checklist_id)')
          .in('submissions.checklist_id', completedChecklistIds)
          .eq('reported_by', user?.id);
        
        // Update has_issues flag for assignments with issues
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

      // Calculate stats
      const pendingCount = processedAssignments.filter(a => a.status === 'pending').length;
      const completedToday = processedAssignments.filter(a => 
        a.status === 'completed' && 
        new Date(a.completed_at || '').toDateString() === new Date().toDateString()
      ).length;
      
      // Fetch issues count from issues table
      const { data: issuesData } = await supabase
        .from('issues')
        .select('id')
        .eq('reported_by', user?.id)
        .gte('created_at', new Date().toISOString().split('T')[0]);
      
      const issuesCount = issuesData?.length || 0;
      
      // Calculate compliance rate
      const totalAssignments = processedAssignments.length;
      const completedAssignmentsCount = processedAssignments.filter(a => a.status === 'completed').length;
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
      const prevPendingCount = (prevWeekAssignments || []).filter(a => a.status === 'pending').length;
      const prevCompletedToday = (prevWeekAssignments || []).filter(a => 
        a.status === 'completed' && 
        new Date(a.completed_at || '').toDateString() === new Date().toDateString()
      ).length;
      const prevIssuesCount = prevWeekIssues?.length || 0;
      const prevTotalAssignments = (prevWeekAssignments || []).length;
      const prevCompletedCount = (prevWeekAssignments || []).filter(a => a.status === 'completed').length;
      const prevComplianceRate = prevTotalAssignments > 0 ? Math.round((prevCompletedCount / prevTotalAssignments) * 100) : 0;

      // Calculate trends
      const pendingTrend = formatTrendText(calculateTrend(pendingCount, prevPendingCount, 'vs last week'), false);
      const completedTrend = formatTrendText(calculateTrend(completedToday, prevCompletedToday, 'vs last week'), true);
      const issuesTrend = formatTrendText(calculateTrend(issuesCount, prevIssuesCount, 'vs last week'), false);
      const complianceTrend = formatTrendText(calculateTrend(complianceRate, prevComplianceRate, 'vs last week'), true);

      setStats({
        pendingChecklists: pendingCount,
        completedToday: completedToday,
        issuesFound: issuesCount,
        complianceRate: complianceRate,
        trends: {
          pendingChecklists: pendingTrend,
          completedToday: completedTrend,
          issuesFound: issuesTrend,
          complianceRate: complianceTrend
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

    // Exclude completed assignments and submitted assignments from dashboard
    // Completed assignments should only appear in submissions page
    // Submitted assignments (in_progress) should also be hidden until approved/rejected
    filtered = filtered.filter(assignment => 
      assignment.status !== 'completed' && 
      assignment.status !== 'in_progress'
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
            className="bg-green-600 hover:bg-green-700"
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
            variant="outline"
            className="border-blue-600 text-blue-600 hover:bg-blue-50"
            onClick={() => navigate(`/checklists/${assignment.checklist_id}/execute?assignment=${assignment.id}`)}
          >
            <Play className="h-4 w-4 mr-1" />
            Resume Checklist
          </Button>
        );
        break;
      case 'overdue':
        buttons.push(
          <Button 
            key="start-overdue"
            size="sm" 
            variant="outline"
            className="border-red-600 text-red-600 hover:bg-red-50"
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
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">
          Hi {user.name}, here are your assigned checklists
        </h1>
        <p className="text-muted-foreground">
          Updated today at {new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
        </p>
      </div>

      {/* Summary Statistics */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-orange-200 bg-gradient-to-br from-orange-50 to-orange-100 hover:shadow-lg transition-shadow cursor-pointer" 
              onClick={() => {
                setStatusFilter('pending');
                setSearchTerm('');
                setActiveFilters([]);
              }}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-orange-800">Pending Checklists</CardTitle>
            <ClipboardList className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-900">
              {stats.pendingChecklists}
            </div>
            <p className={`text-xs flex items-center ${stats.trends.pendingChecklists.color}`}>
              <TrendingUp className="h-3 w-3 mr-1" />
              {stats.trends.pendingChecklists.text}
            </p>
          </CardContent>
        </Card>
        
        <Card className="border-green-200 bg-gradient-to-br from-green-50 to-green-100 hover:shadow-lg transition-shadow cursor-pointer"
              onClick={() => {
                setStatusFilter('completed');
                setSearchTerm('');
                setActiveFilters([]);
              }}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-green-800">Completed Today</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-900">
              {stats.completedToday}
            </div>
            <p className={`text-xs flex items-center ${stats.trends.completedToday.color}`}>
              <TrendingUp className="h-3 w-3 mr-1" />
              {stats.trends.completedToday.text}
            </p>
          </CardContent>
        </Card>
        
        <Card className="border-red-200 bg-gradient-to-br from-red-50 to-red-100">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-red-800">Issues Found</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-900">
              {stats.issuesFound}
            </div>
            <p className={`text-xs flex items-center ${stats.trends.issuesFound.color}`}>
              <TrendingUp className="h-3 w-3 mr-1" />
              {stats.trends.issuesFound.text}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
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
      <Card>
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