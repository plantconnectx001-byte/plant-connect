import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Users, 
  ClipboardList, 
  UserPlus, 
  Search, 
  Filter,
  MapPin,
  Calendar,
  CheckCircle,
  XCircle,
  Edit,
  Trash2
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { NotificationService } from '@/utils/notificationService';

interface Checklist {
  id: string;
  name: string;
  type: string;
  plant_id: string;
  zone_id: string | null;
  area_id: string | null;
  frequency: string;
  status: string;
  plant_name?: string;
  zone_name?: string;
  area_name?: string;
}

interface UserProfile {
  id: string;
  user_id: string;
  name: string;
  email: string;
  role: string;
  plant_id: string | null;
  zone_id: string | null;
  area_id: string | null;
  status: string;
  // Dynamic data from foreign keys
  plant?: { id: string; name: string; code: string } | null;
  zone?: { id: string; name: string; code: string } | null;
  area?: { id: string; name: string; code: string } | null;
}

interface Assignment {
  id: string;
  checklist_id: string;
  user_id: string;
  assigned_by: string;
  assigned_at: string;
  status: 'active' | 'completed' | 'overdue';
  due_date: string;
  user_name?: string;
  checklist_name?: string;
  plant_name?: string;
  zone_name?: string;
  area_name?: string;
}

export const ChecklistAssignments = () => {
  const { user } = useAuth();
  const [checklists, setChecklists] = useState<Checklist[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [selectedChecklist, setSelectedChecklist] = useState<string>('');
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState('');
  const [instructions, setInstructions] = useState('');
  const [assignmentType, setAssignmentType] = useState<'single' | 'recurring'>('single');
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [frequencyInterval, setFrequencyInterval] = useState(1);
  const [maxRepetitions, setMaxRepetitions] = useState(10);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [shift, setShift] = useState<'morning' | 'afternoon' | 'evening' | 'night' | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed' | 'overdue'>('all');
  const [isEditAssignmentOpen, setIsEditAssignmentOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [editDueDate, setEditDueDate] = useState('');
  const [activeTab, setActiveTab] = useState('supervisors');
  const [technicianAssignments, setTechnicianAssignments] = useState<Assignment[]>([]);

  useEffect(() => {
    console.log('ChecklistAssignments useEffect - user:', user);
    if (user?.role === 'admin' || user?.role === 'supervisor') {
      fetchData();
    }
  }, [user]);


  const fetchData = async () => {
    try {
      console.log('Starting fetchData for user:', user);
      
      // Test basic checklist access first
      console.log('Testing basic checklist access...');
      const { data: testChecklists, error: testError } = await supabase
        .from('checklists')
        .select('id, name')
        .limit(1);
      
      console.log('Basic checklist test:', { testChecklists, testError });
      
      if (testError) {
        console.error('Error accessing checklists table:', testError);
        throw testError;
      }
      
      // Fetch checklists with plant/zone names
      let checklistsQuery = supabase
        .from('checklists')
        .select(`
          *,
          plants(name),
          zones(name)
        `)
        .eq('status', 'active');

      // For supervisors, only show checklists that have been assigned to them by admins
      if (user?.role === 'supervisor') {
        console.log('Supervisor user:', { 
          userId: user.id,
          userRole: user.role,
          zoneId: user.zone_id,
          plantId: user.plant_id
        });

        // First, get checklist IDs that have been assigned to this supervisor
        const { data: supervisorAssignments } = await supabase
          .from('checklist_assignments' as any)
          .select('checklist_id')
          .eq('user_id', user.id);
        
        const assignedChecklistIds = supervisorAssignments?.map(a => a.checklist_id) || [];
        
        if (assignedChecklistIds.length > 0) {
          checklistsQuery = checklistsQuery.in('id', assignedChecklistIds);
        } else {
          // If no checklists assigned to supervisor, return empty
          setChecklists([]);
          setUsers([]);
          setAssignments([]);
          return;
        }
      }

      const { data: checklistsData, error: checklistsError } = await checklistsQuery;

      console.log('Checklists query result:', { 
        checklistsData, 
        checklistsError,
        userRole: user?.role,
        zoneId: user?.zone_id 
      });

      // Fetch users with dynamic data
      console.log('Testing profiles access...');
      const { data: testProfiles, error: profilesTestError } = await supabase
        .from('profiles')
        .select('user_id, name, role')
        .limit(1);
      
      console.log('Basic profiles test:', { testProfiles, profilesTestError });
      
      if (profilesTestError) {
        console.error('Error accessing profiles table:', profilesTestError);
        throw profilesTestError;
      }
      
      let usersQuery = supabase
        .from('profiles')
        .select(`
          *,
          plant:plants(id, name, code),
          zone:zones(id, name, code),
          area:areas(id, name, code)
        `)
        .eq('status', 'active');

      // For supervisors, only show technicians in their zone (all areas within the zone)
      if (user?.role === 'supervisor') {
        usersQuery = usersQuery
          .eq('role', 'technician')
          .eq('zone_id', user.zone_id);
        // Note: This will include technicians from all areas within the zone
      } else {
        // For admins, only show supervisors (they assign to supervisors, not directly to technicians)
        usersQuery = usersQuery.eq('role', 'supervisor');
      }

      const { data: usersData } = await usersQuery;

      // First check if table exists with a simple query
      const { data: tableCheck, error: tableError } = await supabase
        .from('checklist_assignments' as any)
        .select('id')
        .limit(1);

      console.log('Table check:', { tableCheck, tableError });

      // Fetch assignments with basic data
      let assignmentsQuery = supabase
        .from('checklist_assignments' as any)
        .select('*')
        .order('created_at', { ascending: false });

      // Role-based assignment filtering
      if (user?.role === 'supervisor') {
        const technicianIds = usersData?.map(u => u.user_id) || [];
        
        // Supervisors only see assignments they made to technicians in their zone
        // They don't see assignments made to them by admins
        console.log('Supervisor assignment filtering:', {
          technicianIds,
          userRole: user.role,
          currentUserId: user.id,
          userObject: user
        });
        
        if (technicianIds.length > 0) {
          assignmentsQuery = assignmentsQuery
            .in('user_id', technicianIds)
            .eq('assigned_by', user.id); // Only assignments made by this supervisor
        } else {
          // If no technicians in zone, return empty assignments
          setAssignments([]);
          return;
        }
      } else if (user?.role === 'manager') {
        // Managers can view all assignments but cannot edit/delete
        // No additional filtering needed - they see everything
        console.log('Manager viewing all assignments');
      }
      // Admins see all assignments (no filtering)

      const { data: assignmentsData, error: assignmentsError } = await assignmentsQuery;

      console.log('Assignments query:', { assignmentsData, assignmentsError });

      setChecklists((checklistsData || []).map((c: any) => ({
        ...c,
        plant_name: c.plants?.name || 'Unknown',
        zone_name: c.zones?.name || 'All Zones',
        area_name: 'All Areas' // Since we removed areas relationship
      })));

      setUsers(usersData || []);

      // Process assignments with manual name lookup
      const mappedAssignments = (assignmentsData || []).map((assignment: any) => {
        // Find the user name
        const user = usersData?.find((u: any) => u.user_id === assignment.user_id);
        const user_name = user?.name || 'Unknown User';
        
        // Find the assigned by name
        const assignedBy = usersData?.find((u: any) => u.user_id === assignment.assigned_by);
        const assigned_by_name = assignedBy?.name || 'Unknown';
        
        // Find the checklist name and details
        const checklist = checklistsData?.find((c: any) => c.id === assignment.checklist_id);
        const checklist_name = checklist?.name || 'Unknown Checklist';
        const plant_name = checklist?.plants?.name || 'Unknown Plant';
        const zone_name = checklist?.zones?.name || 'All Zones';
        const area_name = 'All Areas'; // Since we removed areas relationship
        
        // Debug logging for first assignment
        if (assignment.id === (assignmentsData as any)?.[0]?.id) {
          console.log('Debug first assignment:', {
            assignment,
            user,
            user_name,
            checklist,
            checklist_name,
            plant_name,
            zone_name,
            area_name
          });
        }
        
        return {
          ...assignment,
          user_name,
          assigned_by_name,
          checklist_name,
          plant_name,
          zone_name,
          area_name
        };
      });

      console.log('Checklist assignments data:', {
        assignmentsData,
        assignmentsError,
        mappedAssignments,
        checklistsData,
        usersData
      });

      setAssignments(mappedAssignments);

      // For admins, also fetch technician assignments to show in the second tab
      if (user?.role === 'admin') {
        const { data: technicianAssignmentsData } = await supabase
          .from('checklist_assignments' as any)
          .select(`
            *,
            profiles!checklist_assignments_user_id_fkey(name, role),
            assigned_by_profile:profiles!checklist_assignments_assigned_by_fkey(name, role),
            checklists(
              id,
              name,
              plants(name),
              zones(name)
            )
          `)
          .eq('profiles.role', 'technician')
          .order('created_at', { ascending: false });

        const mappedTechnicianAssignments = (technicianAssignmentsData || []).map((assignment: any) => ({
          ...assignment,
          user_name: assignment.profiles?.name || 'Unknown User',
          assigned_by_name: assignment.assigned_by_profile?.name || 'Unknown',
          checklist_name: assignment.checklists?.name || 'Unknown Checklist',
          plant_name: assignment.checklists?.plants?.name || 'Unknown Plant',
          zone_name: assignment.checklists?.zones?.name || 'All Zones',
          area_name: 'All Areas'
        }));

        setTechnicianAssignments(mappedTechnicianAssignments);
      }

    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getEligibleUsers = (checklist: Checklist) => {
    return users.filter(eligibleUser => {
      // Role-based filtering for different assignment workflows
      if (user?.role === 'admin') {
        // Admins assign to supervisors only
        if (eligibleUser.role !== 'supervisor') {
          return false;
        }
      } else if (user?.role === 'supervisor') {
        // Supervisors assign to technicians in their zone only
        if (eligibleUser.role !== 'technician') {
          return false;
        }
        // Ensure technician is in supervisor's zone
        if (eligibleUser.zone_id !== user.zone_id) {
          return false;
        }
      } else if (user?.role === 'manager') {
        // Managers can view but not assign
        return false;
      }
      
      // Check if user's scope matches checklist scope using foreign key IDs
      const plantMatch = eligibleUser.plant_id === checklist.plant_id;
      
      // Zone matching: if checklist has no zone_id, it applies to all zones in the plant
      // If checklist has a zone_id, user must be in that zone
      const zoneMatch = !checklist.zone_id || eligibleUser.zone_id === checklist.zone_id;
      
      // Area matching: 
      // - If checklist has no area_id (zone-wide), include all areas within the zone
      // - If checklist has a specific area_id, only include users in that area
      // - If user has no area_id but is in the correct zone, include them (for zone-wide checklists)
      const areaMatch = !checklist.area_id || 
                       (eligibleUser.area_id === checklist.area_id) ||
                       (eligibleUser.area_id === null && !checklist.area_id);
      
      return plantMatch && zoneMatch && areaMatch;
    });
  };

  const createAssignments = async () => {
    if (!selectedChecklist || selectedUsers.length === 0) {
      toast({
        title: 'Missing information',
        description: 'Please select a checklist and users',
        variant: 'destructive'
      });
      return;
    }

    // Validation based on assignment type
    if (user?.role === 'supervisor') {
      if (assignmentType === 'single' && !dueDate) {
        toast({
          title: 'Missing information',
          description: 'Please select a due date for single assignments',
          variant: 'destructive'
        });
        return;
      }
      
      if (assignmentType === 'recurring' && (!startDate || !endDate)) {
        toast({
          title: 'Missing information',
          description: 'Please select start and end dates for recurring assignments',
          variant: 'destructive'
        });
        return;
      }
    }

    try {
      const assignmentInserts = selectedUsers.map(userId => ({
        checklist_id: selectedChecklist,
        user_id: userId,
        assigned_by: user?.id,
        assignment_type: assignmentType,
        frequency: assignmentType === 'recurring' ? frequency : null,
        frequency_interval: assignmentType === 'recurring' ? frequencyInterval : null,
        max_repetitions: assignmentType === 'recurring' ? maxRepetitions : null,
        current_repetition: 1,
        shift: shift,
        start_date: assignmentType === 'recurring' ? startDate : null,
        end_date: assignmentType === 'recurring' ? endDate : null,
        due_date: assignmentType === 'single' ? dueDate : null,
        instructions: instructions || null,
        status: 'pending'
      }));

      const { error } = await supabase
        .from('checklist_assignments' as any)
        .insert(assignmentInserts);

      if (error) {
        // Handle duplicate key error gracefully
        if (error.code === '23505') { // Unique constraint violation
          toast({
            title: 'Some assignments already exist',
            description: 'Some users already have assignments for this checklist. Only new assignments were created.',
            variant: 'destructive'
          });
        } else {
          throw error;
        }
      }

      // Generate recurring assignments if needed
      if (assignmentType === 'recurring') {
        const { error: generateError } = await supabase.rpc('generate_recurring_assignments');
        if (generateError) {
          console.error('Error generating recurring assignments:', generateError);
        }
      }

      // Send notifications to assigned users
      const checklist = checklists.find(c => c.id === selectedChecklist);
      if (checklist) {
        for (const userId of selectedUsers) {
          await NotificationService.notifyChecklistAssignment(
            userId, 
            checklist.name, 
            dueDate || undefined
          );
        }
      }

      toast({
        title: 'Assignments created',
        description: `${selectedUsers.length} assignment(s) created successfully`
      });

      setIsAssignOpen(false);
      setSelectedChecklist('');
      setSelectedUsers([]);
      setDueDate('');
      setInstructions('');
      setAssignmentType('single');
      setFrequency('daily');
      setFrequencyInterval(1);
      setMaxRepetitions(10);
      setStartDate('');
      setEndDate('');
      setShift('all');
      fetchData();
    } catch (error: any) {
      toast({
        title: 'Error creating assignments',
        description: error.message,
        variant: 'destructive'
      });
    }
  };

  const updateAssignmentStatus = async (assignmentId: string, status: string) => {
    try {
      const { error } = await supabase
        .from('checklist_assignments' as any)
        .update({ status })
        .eq('id', assignmentId);

      if (error) throw error;

      toast({
        title: 'Assignment updated',
        description: `Assignment status changed to ${status}`
      });

      fetchData();
    } catch (error: any) {
      toast({
        title: 'Error updating assignment',
        description: error.message,
        variant: 'destructive'
      });
    }
  };

  const openEditAssignment = (assignment: Assignment) => {
    setEditingAssignment(assignment);
    setEditDueDate(assignment.due_date);
    setIsEditAssignmentOpen(true);
  };

  const updateAssignment = async () => {
    if (!editingAssignment) return;

    try {
      const { error } = await supabase
        .from('checklist_assignments' as any)
        .update({ due_date: editDueDate })
        .eq('id', editingAssignment.id);

      if (error) throw error;

      toast({
        title: 'Assignment updated',
        description: 'Assignment due date has been updated successfully',
      });

      setIsEditAssignmentOpen(false);
      setEditingAssignment(null);
      fetchData();
    } catch (error: any) {
      toast({
        title: 'Error updating assignment',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const deleteAssignment = async (assignmentId: string) => {
    if (!confirm('Are you sure you want to delete this assignment?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('checklist_assignments' as any)
        .delete()
        .eq('id', assignmentId);

      if (error) throw error;

      toast({
        title: 'Assignment deleted',
        description: 'Assignment has been deleted successfully',
      });

      fetchData();
    } catch (error: any) {
      toast({
        title: 'Error deleting assignment',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const filteredAssignments = useMemo(() => {
    console.log('Filtering assignments:', {
      totalAssignments: assignments.length,
      statusFilter,
      searchTerm,
      assignments: assignments
    });
    
    const filtered = assignments.filter(assignment => {
      const matchesStatus = statusFilter === 'all' || assignment.status === statusFilter;
      const matchesSearch = !searchTerm || 
        `${assignment.user_name} ${assignment.checklist_name}`.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesStatus && matchesSearch;
    });
    
    console.log('Filtered assignments:', filtered);
    return filtered;
  }, [assignments, statusFilter, searchTerm]);

  console.log('User check:', { user, userRole: user?.role, isAdmin: user?.role === 'admin' });

  if (!user || !['admin', 'supervisor', 'manager'].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <Users className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Access denied. Admin, Supervisor, or Manager privileges required.</p>
          <p className="text-sm text-muted-foreground mt-2">Current role: {user?.role || 'Not logged in'}</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Checklist Assignments</h1>
          {user?.role === 'admin' && (
            <p className="text-muted-foreground">Assign checklists to supervisors and manage all assignments</p>
          )}
          {user?.role === 'supervisor' && (
            <p className="text-muted-foreground">View your assigned checklists and assign them to technicians in your zone</p>
          )}
          {user?.role === 'manager' && (
            <p className="text-muted-foreground">Review and monitor checklist assignments and submissions across all zones</p>
          )}
        </div>
        <Dialog open={isAssignOpen} onOpenChange={setIsAssignOpen}>
          <DialogTrigger asChild>
            <Button className="rounded-xl">
              <UserPlus className="mr-2 h-4 w-4" />
              {user?.role === 'admin' ? 'Assign to Supervisors' : 
               user?.role === 'supervisor' ? 'Assign to Technicians' : 
               'View Assignments'}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {user?.role === 'admin' ? 'Assign Checklist to Supervisors' : 
                 user?.role === 'supervisor' ? 'Assign Checklist to Technicians' : 
                 'View Checklist Assignments'}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Select Checklist</Label>
                <Select value={selectedChecklist} onValueChange={setSelectedChecklist}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a checklist" />
                  </SelectTrigger>
                  <SelectContent>
                    {checklists.map(checklist => (
                      <SelectItem key={checklist.id} value={checklist.id}>
                        {checklist.name} ({checklist.plant_name} - {checklist.zone_name})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedChecklist && (
                <div>
                  <div className="flex items-center justify-between">
                    <Label>Eligible Users ({(() => {
                      const checklist = checklists.find(c => c.id === selectedChecklist);
                      if (!checklist) return 0;
                      return getEligibleUsers(checklist).length;
                    })()})</Label>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const checklist = checklists.find(c => c.id === selectedChecklist);
                          if (checklist) {
                            const eligibleUsers = getEligibleUsers(checklist);
                            setSelectedUsers(eligibleUsers.map(u => u.user_id));
                          }
                        }}
                      >
                        Select All
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedUsers([])}
                      >
                        Clear All
                      </Button>
                    </div>
                  </div>
                  <div className="max-h-60 overflow-y-auto border rounded-lg p-3 space-y-2">
                    {(() => {
                      const checklist = checklists.find(c => c.id === selectedChecklist);
                      if (!checklist) return <div className="text-sm text-muted-foreground">No checklist selected</div>;
                      
                      const eligibleUsers = getEligibleUsers(checklist);
                      if (eligibleUsers.length === 0) {
                        return <div className="text-sm text-muted-foreground">No eligible users found for this checklist scope</div>;
                      }
                      
                      return eligibleUsers.map(eligibleUser => (
                        <div key={eligibleUser.user_id} className="flex items-center space-x-2">
                          <Checkbox
                            id={eligibleUser.user_id}
                            checked={selectedUsers.includes(eligibleUser.user_id)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedUsers(prev => [...prev, eligibleUser.user_id]);
                              } else {
                                setSelectedUsers(prev => prev.filter(id => id !== eligibleUser.user_id));
                              }
                            }}
                          />
                          <Label htmlFor={eligibleUser.user_id} className="flex-1">
                            {eligibleUser.name} ({eligibleUser.role}) - {eligibleUser.plant?.name || 'Unknown Plant'}
                            {eligibleUser.zone && ` - ${eligibleUser.zone.name}`}
                            {eligibleUser.area && ` - ${eligibleUser.area.name}`}
                          </Label>
                        </div>
                      ));
                    })()}
                  </div>
                  {selectedUsers.length > 0 && (
                    <div className="mt-2 text-sm text-muted-foreground">
                      {selectedUsers.length} user(s) selected
                    </div>
                  )}
                </div>
              )}

              {user?.role === 'supervisor' && (
                <>
                  {/* Assignment Type */}
                  <div>
                    <Label htmlFor="assignmentType">Assignment Type</Label>
                    <Select value={assignmentType} onValueChange={(value: 'single' | 'recurring') => setAssignmentType(value)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select assignment type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="single">Single Assignment</SelectItem>
                        <SelectItem value="recurring">Recurring Assignment</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Single Assignment Fields */}
                  {assignmentType === 'single' && (
                    <div>
                      <Label htmlFor="dueDate">Due Date</Label>
                      <Input
                        id="dueDate"
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                      />
                    </div>
                  )}

                  {/* Recurring Assignment Fields */}
                  {assignmentType === 'recurring' && (
                    <>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="frequency">Frequency</Label>
                          <Select value={frequency} onValueChange={(value: 'daily' | 'weekly' | 'monthly') => setFrequency(value)}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select frequency" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="daily">Daily</SelectItem>
                              <SelectItem value="weekly">Weekly</SelectItem>
                              <SelectItem value="monthly">Monthly</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label htmlFor="frequencyInterval">Every N {frequency}s</Label>
                          <Input
                            id="frequencyInterval"
                            type="number"
                            min="1"
                            max="30"
                            value={frequencyInterval}
                            onChange={(e) => setFrequencyInterval(parseInt(e.target.value) || 1)}
                          />
                        </div>
                      </div>

                      <div>
                        <Label htmlFor="maxRepetitions">Maximum Repetitions (1-10)</Label>
                        <Input
                          id="maxRepetitions"
                          type="number"
                          min="1"
                          max="10"
                          value={maxRepetitions}
                          onChange={(e) => setMaxRepetitions(parseInt(e.target.value) || 1)}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="startDate">Start Date</Label>
                          <Input
                            id="startDate"
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                          />
                        </div>
                        <div>
                          <Label htmlFor="endDate">End Date</Label>
                          <Input
                            id="endDate"
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {/* Shift Selection */}
                  <div>
                    <Label htmlFor="shift">Shift</Label>
                    <Select value={shift} onValueChange={(value: 'morning' | 'afternoon' | 'evening' | 'night' | 'all') => setShift(value)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select shift" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Shifts</SelectItem>
                        <SelectItem value="morning">Morning (06:00 - 12:00)</SelectItem>
                        <SelectItem value="afternoon">Afternoon (12:00 - 18:00)</SelectItem>
                        <SelectItem value="evening">Evening (18:00 - 24:00)</SelectItem>
                        <SelectItem value="night">Night (00:00 - 06:00)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              <div>
                <Label htmlFor="instructions">Instructions (Optional)</Label>
                <Input
                  id="instructions"
                  placeholder="Add specific instructions for this assignment..."
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                />
              </div>

              <Button onClick={createAssignments} className="w-full">
                Create Assignments
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <Card className="rounded-2xl">
        <CardContent className="pt-6">
          <div className="flex  items-center gap-3">
            <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
              <SelectTrigger className="min-w-[140px] rounded-xl">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
              </SelectContent>
            </Select>

            <div className="ml-auto relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search assignments"
                className="pl-9 rounded-xl w-[260px]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Assignments Table */}
      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5" />
            Checklist Assignments
          </CardTitle>
          <CardDescription>
            Manage checklist assignments and track completion status
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredAssignments.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground">
              <ClipboardList className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p>No assignments found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-auto">
                      {user?.role === 'admin' ? 'Supervisor' : 
                       user?.role === 'supervisor' ? 'Technician' : 
                       'User'}
                    </TableHead>
                    <TableHead className="hidden md:table-cell w-auto">Checklist</TableHead>
                    <TableHead className="hidden lg:table-cell w-auto">Scope</TableHead>
                    <TableHead className="w-auto">Due Date</TableHead>
                    <TableHead className="w-auto">Status</TableHead>
                    <TableHead className="w-auto">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAssignments.map((assignment) => (
                    <TableRow key={assignment.id}>
                      <TableCell className="font-medium">
                        <div className="space-y-1">
                          <div>{assignment.user_name}</div>
                          <div className="text-xs text-muted-foreground md:hidden">
                            {assignment.checklist_name}
                          </div>
                          <div className="text-xs text-muted-foreground lg:hidden">
                            <MapPin className="h-3 w-3 inline mr-1" />
                            {assignment.plant_name} - {assignment.zone_name}
                            {assignment.area_name && assignment.area_name !== 'All Areas' && ` - ${assignment.area_name}`}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">{assignment.checklist_name}</TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <MapPin className="h-3 w-3" />
                          {assignment.plant_name} - {assignment.zone_name}
                          {assignment.area_name && assignment.area_name !== 'All Areas' && ` - ${assignment.area_name}`}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {new Date(assignment.due_date).toLocaleDateString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={
                          assignment.status === 'completed' ? 'default' :
                          assignment.status === 'overdue' ? 'destructive' : 'secondary'
                        }>
                          {assignment.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          {user?.role === 'supervisor' && assignment.status === 'active' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateAssignmentStatus(assignment.id, 'completed')}
                              className="text-xs h-7"
                            >
                              <CheckCircle className="h-3 w-3" />
                              <span className="hidden sm:inline ml-1">Complete</span>
                            </Button>
                          )}
                          {user?.role === 'supervisor' && assignment.status === 'completed' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateAssignmentStatus(assignment.id, 'active')}
                              className="text-xs h-7"
                            >
                              <XCircle className="h-3 w-3" />
                              <span className="hidden sm:inline ml-1">Reopen</span>
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditAssignment(assignment)}
                            className="text-xs h-7"
                          >
                            <Edit className="h-3 w-3" />
                            <span className="hidden sm:inline ml-1">Edit</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => deleteAssignment(assignment.id)}
                            className="text-xs h-7"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span className="hidden sm:inline ml-1">Delete</span>
                          </Button>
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

      {/* Edit Assignment Dialog */}
      <Dialog open={isEditAssignmentOpen} onOpenChange={setIsEditAssignmentOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Assignment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="edit-due-date">Due Date</Label>
              <Input
                id="edit-due-date"
                type="date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
              />
            </div>
            <Button onClick={updateAssignment} className="w-full">
              Update Assignment
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
