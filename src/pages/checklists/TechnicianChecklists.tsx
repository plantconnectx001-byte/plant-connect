import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  ClipboardList, 
  Search, 
  Filter,
  Play,
  Eye,
  Clock,
  MapPin,
  Users,
  Calendar,
  CheckCircle,
  AlertTriangle,
  XCircle,
  TrendingUp,
  TrendingDown
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/hooks/use-toast';

interface ChecklistAssignment {
  id: string;
  checklist_id: string;
  user_id: string;
  status: 'pending' | 'in_progress' | 'completed' | 'overdue';
  due_date: string;
  assigned_at: string;
  completed_at?: string;
  checklist_name: string;
  plant_name: string;
  zone_name: string;
  area_name: string;
  shift: string;
  assigned_by_name: string;
}

export const TechnicianChecklists = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [assignments, setAssignments] = useState<ChecklistAssignment[]>([]);
  const [filteredAssignments, setFilteredAssignments] = useState<ChecklistAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [areaFilter, setAreaFilter] = useState('all');
  const [activeFilters, setActiveFilters] = useState<string[]>([]);

  useEffect(() => {
    if (user) {
      fetchAssignments();
    }
  }, [user]);

  useEffect(() => {
    filterAssignments();
  }, [assignments, searchTerm, statusFilter, areaFilter, activeFilters]);

  const fetchAssignments = async () => {
    try {
      setLoading(true);
      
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
        .order('due_date', { ascending: true });

      if (error) throw error;

      // Process assignments data
      const processedAssignments = (assignmentsData || []).map((assignment: any) => ({
        id: assignment.id,
        checklist_id: assignment.checklist_id,
        user_id: assignment.user_id,
        status: assignment.status,
        due_date: assignment.due_date,
        assigned_at: assignment.assigned_at,
        completed_at: assignment.completed_at,
        checklist_name: assignment.checklists?.name || 'Unknown Checklist',
        plant_name: assignment.checklists?.plants?.name || 'Unknown Plant',
        zone_name: assignment.checklists?.zones?.name || 'All Zones',
        area_name: assignment.checklists?.areas?.name || 'All Areas',
        shift: 'All Shifts', // Default shift
        assigned_by_name: 'Supervisor' // Default assigned by
      }));

      setAssignments(processedAssignments);
    } catch (error) {
      console.error('Error fetching assignments:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch checklist assignments',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const filterAssignments = () => {
    let filtered = [...assignments];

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

  const getRealTimeStats = () => {
    const pendingCount = assignments.filter(a => a.status === 'pending').length;
    const completedToday = assignments.filter(a => 
      a.status === 'completed' && 
      new Date(a.completed_at || '').toDateString() === new Date().toDateString()
    ).length;
    
    // For now, we'll calculate issues from assignments that have issues
    // In a real implementation, this would come from submissions
    const issuesCount = 0; // This would be calculated from actual submissions
    
    return {
      pending: pendingCount,
      completed: completedToday,
      issues: issuesCount
    };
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
              onClick={() => addFilter('Pending')}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-orange-800">Pending Checklists</CardTitle>
            <ClipboardList className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-900">
              {getRealTimeStats().pending}
            </div>
            <p className="text-xs text-orange-700 flex items-center">
              <TrendingUp className="h-3 w-3 text-orange-600 mr-1" />
              ↑ 40% vs last week
            </p>
          </CardContent>
        </Card>
        
        <Card className="border-green-200 bg-gradient-to-br from-green-50 to-green-100 hover:shadow-lg transition-shadow cursor-pointer"
              onClick={() => {
                setStatusFilter('completed');
                setSearchTerm('');
              }}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-green-800">Completed Today</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-900">
              {getRealTimeStats().completed}
            </div>
            <p className="text-xs text-green-700 flex items-center">
              <TrendingDown className="h-3 w-3 text-green-600 mr-1" />
              ↓ 10% vs last week
            </p>
          </CardContent>
        </Card>
        
        <Card className="border-red-200 bg-gradient-to-br from-red-50 to-red-100 hover:shadow-lg transition-shadow cursor-pointer"
              onClick={() => {
                setStatusFilter('overdue');
                setSearchTerm('');
              }}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-red-800">Issues Found</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-900">{getRealTimeStats().issues}</div>
            <p className="text-xs text-red-700 flex items-center">
              <TrendingUp className="h-3 w-3 text-red-600 mr-1" />
              ↑ 20% vs last week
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
                          {formatDate(assignment.due_date)}
                        </div>
                      </TableCell>
                      <TableCell>{assignment.shift}</TableCell>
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
