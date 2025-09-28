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
  assigned_by_name?: string;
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
        
        const assignedChecklistIds = supervisorAssignments?.map((a: any) => a.checklist_id) || [];
        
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
      } else if (user?.role === 'admin') {
        // Admins only see assignments they made to supervisors
        // They don't see assignments made by supervisors to technicians
        assignmentsQuery = assignmentsQuery
          .eq('assigned_by', user.id) // Only assignments made by this admin
          .in('user_id', usersData?.map(u => u.user_id) || []); // Only to supervisors
      } else if (user?.role === 'manager') {
        // Managers can view all assignments but cannot edit/delete
        // No additional filtering needed - they see everything
        console.log('Manager viewing all assignments');
      }

      const { data: assignmentsData, error: assignmentsError } = await assignmentsQuery;

      console.log('Assignments query:', { assignmentsData, assignmentsError });

      // Fetch assigned_by names separately
      const assignedByIds = [...new Set((assignmentsData || []).map((a: any) => a.assigned_by))];
      const { data: assignedByData } = await supabase
        .from('profiles' as any)
        .select('user_id, name')
        .in('user_id', assignedByIds);

      setChecklists((checklistsData || []).map((c: any) => ({
        ...c,
        plant_name: c.plants?.name || 'Unknown',
        zone_name: c.zones?.name || 'All Zones',
        area_name: 'All Areas' // Since we removed areas relationship
      })));

      setUsers(usersData || []);

      // Process assignments with manual name lookup
      const mappedAssignments = (assignmentsData || []).map((assignment: any) => {
        // Find the user name from the appropriate user list
        const user = usersData?.find((u: any) => u.user_id === assignment.user_id);
        const user_name = user?.name || 'Unknown User';
        
        // Find the assigned by name from the fetched data
        const assignedBy = assignedByData?.find((u: any) => u.user_id === assignment.assigned_by);
        const assigned_by_name = (assignedBy as any)?.name || 'Unknown';
        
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
        // Get all supervisors to filter for supervisor-to-technician assignments only
        const { data: supervisorsData } = await supabase
          .from('profiles' as any)
          .select('user_id')
          .eq('role', 'supervisor');
        
        const supervisorIds = supervisorsData?.map((s: any) => s.user_id) || [];
        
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
          .in('assigned_by', supervisorIds) // Only assignments made by supervisors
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
      const zoneMatch = checklist.zone_id === null || eligibleUser.zone_id === checklist.zone_id;
      
      return plantMatch && zoneMatch;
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

    if (!user?.id) {
      toast({
        title: 'Authentication error',
        description: 'User not authenticated',
        variant: 'destructive'
      });
      return;
    }

    // Validation - due date is required only for supervisors
    if (user?.role === 'supervisor' && !dueDate) {
      toast({
        title: 'Missing due date',
        description: 'Due date is required for supervisor assignments',
        variant: 'destructive'
      });
      return;
    }

    try {
      // Create assignments using only existing database fields
      const assignmentInserts = selectedUsers.map(userId => {
        const baseAssignment: any = {
          checklist_id: selectedChecklist,
          user_id: userId,
          assigned_by: user?.id
          // Don't set status - let database use default
        };

        // Due date handling based on user role - ALWAYS provide a due_date
        let dueDateValue = null;
        
        if (user?.role === 'admin') {
          // Admins don't set due dates - use a placeholder date
          const placeholderDate = new Date();
          placeholderDate.setDate(placeholderDate.getDate() + 30); // 30 days from now
          dueDateValue = placeholderDate.toISOString().split('T')[0];
          console.log('Admin assignment - using placeholder due date:', dueDateValue);
        } else if (user?.role === 'supervisor') {
          // Supervisors set the actual due date
          if (dueDate) {
            dueDateValue = dueDate;
            console.log('Supervisor assignment - using provided due date:', dueDateValue);
          } else {
            // Fallback if no due date provided
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            dueDateValue = tomorrow.toISOString().split('T')[0];
            console.log('Supervisor assignment - using fallback due date:', dueDateValue);
          }
        } else {
          // Fallback for other roles
          const tomorrow = new Date();
          tomorrow.setDate(tomorrow.getDate() + 1);
          dueDateValue = tomorrow.toISOString().split('T')[0];
          console.log('Other role assignment - using fallback due date:', dueDateValue);
        }
        
        // Ensure we always have a valid due date
        if (!dueDateValue) {
          const fallbackDate = new Date();
          fallbackDate.setDate(fallbackDate.getDate() + 1);
          dueDateValue = fallbackDate.toISOString().split('T')[0];
          console.log('Emergency fallback due date:', dueDateValue);
        }
        
        baseAssignment.due_date = dueDateValue;

        // Don't add notes for now to simplify debugging
        // if (instructions) {
        //   baseAssignment.notes = instructions;
        // }
        
        // Don't add any other fields - let the database use defaults

        console.log('Final assignment object:', baseAssignment);
        console.log('Due date value:', baseAssignment.due_date);
        console.log('Due date type:', typeof baseAssignment.due_date);
        console.log('Due date is null/undefined:', baseAssignment.due_date == null);

        return baseAssignment;
      });

      console.log('Creating assignments with data:', assignmentInserts);
      console.log('Current user:', user);
      console.log('User role:', user?.role);
      console.log('User ID:', user?.id);
      
      // Test database connection first
      const { data: testData, error: testError } = await supabase
        .from('checklist_assignments' as any)
        .select('id')
        .limit(1);
      
      if (testError) {
        console.error('Database connection test failed:', testError);
        throw new Error(`Database connection failed: ${testError.message}`);
      }
      
      console.log('Database connection test passed');
      
      // Check user permissions
      const { data: userProfile, error: profileError } = await supabase
        .from('profiles' as any)
        .select('role, user_id')
        .eq('user_id', user?.id)
        .single();
      
      if (profileError) {
        console.error('Profile lookup failed:', profileError);
        throw new Error(`Profile lookup failed: ${profileError.message}`);
      }
      
      console.log('User profile:', userProfile);
      
      if (!userProfile || !['admin', 'supervisor', 'manager'].includes((userProfile as any).role)) {
        throw new Error('Insufficient permissions to create assignments');
      }
      
      const { error } = await supabase
        .from('checklist_assignments' as any)
        .insert(assignmentInserts);

      if (error) {
        console.error('Assignment creation error:', error);
        console.error('Error details:', {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code
        });
        console.error('Full error object:', error);
        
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

      // Note: Recurring assignments will be handled in a future update
      // For now, only single assignments are supported

      // Send notifications
      for (const userId of selectedUsers) {
        if (user?.role === 'admin') {
          await NotificationService.notifyChecklistAssignment(
            user.id,
            userId,
            checklists.find(c => c.id === selectedChecklist)?.name || 'Unknown Checklist'
          );
        } else if (user?.role === 'supervisor') {
          await NotificationService.notifyChecklistAssignment(
            user.id,
            userId,
            checklists.find(c => c.id === selectedChecklist)?.name || 'Unknown Checklist'
          );
        }
      }

      toast({
        title: 'Success',
        description: `Assignments created successfully`,
      });

      // Reset form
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
      setIsAssignOpen(false);

      // Refresh data
      fetchData();
    } catch (error) {
      console.error('Error creating assignments:', error);
      toast({
        title: 'Error',
        description: 'Failed to create assignments',
        variant: 'destructive'
      });
    }
  };

  const updateAssignmentStatus = async (assignmentId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('checklist_assignments' as any)
        .update({ status: newStatus })
        .eq('id', assignmentId);

      if (error) throw error;

      // Use the new status sync service to sync with submissions
      const { StatusSyncService } = await import('@/lib/statusSync');
      const syncResult = await StatusSyncService.syncAssignmentToSubmission(
        assignmentId, 
        newStatus as 'active' | 'completed' | 'pending' | 'in_progress'
      );
      
      if (!syncResult.success) {
        console.error('Error syncing submission status:', syncResult.error);
        // Don't throw error here - assignment is already updated
      }

      toast({
        title: 'Success',
        description: `Assignment marked as ${newStatus}`,
      });

      fetchData();
    } catch (error) {
      console.error('Error updating assignment:', error);
      toast({
        title: 'Error',
        description: 'Failed to update assignment',
        variant: 'destructive'
      });
    }
  };

  const deleteAssignment = async (assignmentId: string) => {
    try {
      const { error } = await supabase
        .from('checklist_assignments' as any)
        .delete()
        .eq('id', assignmentId);

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Assignment deleted successfully',
      });

      fetchData();
    } catch (error) {
      console.error('Error deleting assignment:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete assignment',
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
        title: 'Success',
        description: 'Assignment updated successfully',
      });

      setIsEditAssignmentOpen(false);
      setEditingAssignment(null);
      setEditDueDate('');
      fetchData();
    } catch (error) {
      console.error('Error updating assignment:', error);
      toast({
        title: 'Error',
        description: 'Failed to update assignment',
        variant: 'destructive'
      });
    }
  };

  const filteredAssignments = useMemo(() => {
    return assignments.filter(assignment => {
      const matchesSearch = assignment.user_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           assignment.checklist_name?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === 'all' || assignment.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [assignments, searchTerm, statusFilter]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Loading assignments...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Checklist Assignments</h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            {user?.role === 'admin' ? 'Assign checklists to supervisors' : 
             user?.role === 'supervisor' ? 'Assign checklists to technicians' : 
             'View checklist assignments'}
          </p>
        </div>
        {(user?.role === 'admin' || user?.role === 'supervisor') && (
          <Dialog open={isAssignOpen} onOpenChange={setIsAssignOpen}>
            <DialogTrigger asChild>
              <Button className="rounded-xl w-full sm:w-auto">
                <UserPlus className="h-4 w-4 mr-2" />
                Assign Checklist
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Assign Checklist</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="checklist">Checklist</Label>
                  <Select value={selectedChecklist} onValueChange={setSelectedChecklist}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a checklist" />
                    </SelectTrigger>
                    <SelectContent>
                      {checklists.map((checklist) => (
                        <SelectItem key={checklist.id} value={checklist.id}>
                          {checklist.name} ({checklist.plant_name} - {checklist.zone_name})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="users">Assign to</Label>
                  <div className="space-y-2 max-h-40 overflow-y-auto border rounded-md p-2">
                    {selectedChecklist && getEligibleUsers(checklists.find(c => c.id === selectedChecklist)!).map((user) => (
                      <div key={user.user_id} className="flex items-center space-x-2">
                        <Checkbox
                          id={user.user_id}
                          checked={selectedUsers.includes(user.user_id)}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setSelectedUsers([...selectedUsers, user.user_id]);
                            } else {
                              setSelectedUsers(selectedUsers.filter(id => id !== user.user_id));
                            }
                          }}
                        />
                        <Label htmlFor={user.user_id} className="text-sm">
                          {user.name} ({user.role})
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Admin note about due dates */}
                {user?.role === 'admin' && (
                  <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
                    <p className="text-sm text-blue-800">
                      <strong>Note:</strong> As an admin, you assign checklists to supervisors. 
                      Supervisors will set the due dates when they assign to technicians.
                    </p>
                  </div>
                )}

                {user?.role === 'supervisor' && (
                  <>
                    {/* Due Date - Required for supervisors only */}
                    <div>
                      <Label htmlFor="dueDate">Due Date *</Label>
                      <Input
                        id="dueDate"
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        required
                      />
                    </div>

                    {/* Assignment Type - Simplified */}
                    <div>
                      <Label htmlFor="assignmentType">Assignment Type</Label>
                      <Select value="single" onValueChange={() => {}}>
                        <SelectTrigger>
                          <SelectValue placeholder="Single Assignment" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="single">Single Assignment</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-sm text-muted-foreground mt-1">
                        Recurring assignments will be available in a future update
                      </p>
                    </div>

                    {/* Recurring Assignment Fields - Temporarily disabled */}
                    {false && assignmentType === 'recurring' && (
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
                    placeholder="Add any special instructions..."
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                  />
                </div>

                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setIsAssignOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={createAssignments} className="w-full">
                    Create Assignments
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}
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
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Search assignments..."
                className="pl-9 rounded-xl w-[260px]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Assignments Table with Tabs */}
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
          {user?.role === 'admin' ? (
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="supervisors">Supervisor Assignments</TabsTrigger>
                <TabsTrigger value="technicians">Technician Assignments</TabsTrigger>
              </TabsList>
              
              <TabsContent value="supervisors">
                {filteredAssignments.length === 0 ? (
                  <div className="text-center p-8 text-muted-foreground">
                    <ClipboardList className="mx-auto h-12 w-12 mb-4 opacity-50" />
                    <p>No supervisor assignments found</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table className="w-full">
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-auto">Supervisor</TableHead>
                          <TableHead className="hidden md:table-cell w-auto">Checklist</TableHead>
                          <TableHead className="hidden lg:table-cell w-auto">Scope</TableHead>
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
                              <Badge
                                variant={
                                  assignment.status === 'completed' ? 'default' :
                                  assignment.status === 'overdue' ? 'destructive' :
                                  'secondary'
                                }
                              >
                                {assignment.status === 'active' ? 'Pending' : 
                                 assignment.status === 'completed' ? 'Completed' : 
                                 assignment.status === 'overdue' ? 'Overdue' : 
                                 assignment.status}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                {assignment.status === 'active' && (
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
                                {assignment.status === 'completed' && (
                                  <div className="text-xs text-muted-foreground">
                                    <CheckCircle className="h-3 w-3 inline mr-1" />
                                    Completed
                                  </div>
                                )}
                                {assignment.status !== 'completed' && (
                                  <>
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
                                  </>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </TabsContent>
              
              <TabsContent value="technicians">
                {technicianAssignments.length === 0 ? (
                  <div className="text-center p-8 text-muted-foreground">
                    <ClipboardList className="mx-auto h-12 w-12 mb-4 opacity-50" />
                    <p>No technician assignments found</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table className="w-full">
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-auto">Technician</TableHead>
                          <TableHead className="hidden md:table-cell w-auto">Checklist</TableHead>
                          <TableHead className="hidden lg:table-cell w-auto">Scope</TableHead>
                          <TableHead className="w-auto">Assigned By</TableHead>
                          <TableHead className="w-auto">Due Date</TableHead>
                          <TableHead className="w-auto">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {technicianAssignments.map((assignment) => (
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
                              <div className="text-sm font-medium">{assignment.assigned_by_name}</div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                {assignment.due_date ? new Date(assignment.due_date).toLocaleDateString() : 'No due date'}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  assignment.status === 'completed' ? 'default' :
                                  assignment.status === 'overdue' ? 'destructive' :
                                  'secondary'
                                }
                              >
                                {assignment.status === 'active' ? 'Pending' : 
                                 assignment.status === 'completed' ? 'Completed' : 
                                 assignment.status === 'overdue' ? 'Overdue' : 
                                 assignment.status}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          ) : (
            // Original table for supervisors and managers
            filteredAssignments.length === 0 ? (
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
                        {user?.role === 'supervisor' ? 'Technician' : 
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
                          <Badge
                            variant={
                              assignment.status === 'completed' ? 'default' :
                              assignment.status === 'overdue' ? 'destructive' :
                              'secondary'
                            }
                          >
                            {assignment.status === 'active' ? 'Pending' : 
                             assignment.status === 'completed' ? 'Completed' : 
                             assignment.status === 'overdue' ? 'Overdue' : 
                             assignment.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            {assignment.status === 'active' && (
                              <Button
                                size="sm"
                                variant="success"
                                onClick={() => updateAssignmentStatus(assignment.id, 'completed')}
                                className="text-xs h-7"
                              >
                                <CheckCircle className="h-3 w-3" />
                                <span className="hidden sm:inline ml-1">Complete</span>
                              </Button>
                            )}
                            {assignment.status === 'completed' && (
                              <div className="text-xs text-muted-foreground">
                                <CheckCircle className="h-3 w-3 inline mr-1" />
                                Completed
                              </div>
                            )}
                            {assignment.status !== 'completed' && (
                              <>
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
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )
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
            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setIsEditAssignmentOpen(false)}>
                Cancel
              </Button>
              <Button onClick={updateAssignment}>
                Update Assignment
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
