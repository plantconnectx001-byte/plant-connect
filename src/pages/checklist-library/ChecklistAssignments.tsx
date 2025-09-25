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
import { 
  Users, 
  ClipboardList, 
  UserPlus, 
  Search, 
  Filter,
  MapPin,
  Calendar,
  CheckCircle,
  XCircle
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';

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
  plant: string;
  zone: string | null;
  area: string | null;
  status: string;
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
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed' | 'overdue'>('all');

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    try {
      // Fetch checklists with plant/zone/area names
      const { data: checklistsData } = await supabase
        .from('checklists')
        .select(`
          *,
          plants(name),
          zones(name),
          areas(name)
        `)
        .eq('status', 'active');

      // Fetch users
      const { data: usersData } = await supabase
        .from('profiles')
        .select('*')
        .eq('status', 'active')
        .in('role', ['technician', 'supervisor', 'manager']);

      // Fetch assignments with user and checklist names
      const { data: assignmentsData } = await supabase
        .from('checklist_assignments')
        .select(`
          *,
          profiles(name),
          checklists(name)
        `);

      setChecklists((checklistsData || []).map((c: any) => ({
        ...c,
        plant_name: c.plants?.name || 'Unknown',
        zone_name: c.zones?.name || 'All Zones',
        area_name: c.areas?.name || 'All Areas'
      })));

      setUsers(usersData || []);

      setAssignments((assignmentsData || []).map((a: any) => ({
        ...a,
        user_name: a.profiles?.name || 'Unknown',
        checklist_name: a.checklists?.name || 'Unknown'
      })));

    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getEligibleUsers = (checklist: Checklist) => {
    return users.filter(user => {
      // Only supervisors and technicians can be assigned checklists
      if (!['supervisor', 'technician'].includes(user.role)) {
        return false;
      }
      
      // Check if user's scope matches checklist scope
      const plantMatch = user.plant === checklist.plant_name;
      const zoneMatch = !checklist.zone_id || user.zone === checklist.zone_name || user.zone === null;
      const areaMatch = !checklist.area_id || user.area === checklist.area_name || user.area === null;
      
      return plantMatch && zoneMatch && areaMatch;
    });
  };

  const createAssignments = async () => {
    if (!selectedChecklist || selectedUsers.length === 0 || !dueDate) {
      toast({
        title: 'Missing information',
        description: 'Please select a checklist, users, and due date',
        variant: 'destructive'
      });
      return;
    }

    try {
      const assignmentInserts = selectedUsers.map(userId => ({
        checklist_id: selectedChecklist,
        user_id: userId,
        assigned_by: user?.id,
        due_date: dueDate,
        status: 'active'
      }));

      const { error } = await supabase
        .from('checklist_assignments')
        .insert(assignmentInserts);

      if (error) throw error;

      toast({
        title: 'Assignments created',
        description: `${selectedUsers.length} assignment(s) created successfully`
      });

      setIsAssignOpen(false);
      setSelectedChecklist('');
      setSelectedUsers([]);
      setDueDate('');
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
        .from('checklist_assignments')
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

  const filteredAssignments = useMemo(() => {
    return assignments.filter(assignment => {
      const matchesStatus = statusFilter === 'all' || assignment.status === statusFilter;
      const matchesSearch = !searchTerm || 
        `${assignment.user_name} ${assignment.checklist_name}`.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [assignments, statusFilter, searchTerm]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <Users className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Access denied. Admin privileges required.</p>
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
          <p className="text-muted-foreground">Assign checklists to users based on their scope and responsibilities</p>
        </div>
        <Dialog open={isAssignOpen} onOpenChange={setIsAssignOpen}>
          <DialogTrigger asChild>
            <Button className="rounded-xl">
              <UserPlus className="mr-2 h-4 w-4" />
              Assign Checklist
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Assign Checklist to Users</DialogTitle>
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
                      
                      return eligibleUsers.map(user => (
                        <div key={user.user_id} className="flex items-center space-x-2">
                          <Checkbox
                            id={user.user_id}
                            checked={selectedUsers.includes(user.user_id)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedUsers(prev => [...prev, user.user_id]);
                              } else {
                                setSelectedUsers(prev => prev.filter(id => id !== user.user_id));
                              }
                            }}
                          />
                          <Label htmlFor={user.user_id} className="flex-1">
                            {user.name} ({user.role}) - {user.plant}
                            {user.zone && ` - ${user.zone}`}
                            {user.area && ` - ${user.area}`}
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

              <div>
                <Label htmlFor="dueDate">Due Date</Label>
                <Input
                  id="dueDate"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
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
          <div className="flex flex-wrap items-center gap-3">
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
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Checklist</TableHead>
                  <TableHead>Scope</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAssignments.map((assignment) => (
                  <TableRow key={assignment.id}>
                    <TableCell className="font-medium">{assignment.user_name}</TableCell>
                    <TableCell>{assignment.checklist_name}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <MapPin className="h-3 w-3" />
                        Plant A - Zone B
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
                      <div className="flex gap-2">
                        {assignment.status === 'active' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateAssignmentStatus(assignment.id, 'completed')}
                          >
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Mark Complete
                          </Button>
                        )}
                        {assignment.status === 'completed' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateAssignmentStatus(assignment.id, 'active')}
                          >
                            <XCircle className="h-3 w-3 mr-1" />
                            Reopen
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
