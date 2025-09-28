import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  Users, 
  MapPin, 
  Building, 
  UserCheck,
  ClipboardList,
  TrendingUp,
  AlertCircle
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface TeamMember {
  id: string;
  user_id: string;
  name: string;
  email: string;
  role: string;
  plant_id: string | null;
  zone_id: string | null;
  area_id: string | null;
  plants: { name: string } | null;
  zones: { name: string } | null;
  areas: { name: string } | null;
  status: string;
  created_at: string;
  updated_at: string;
}

interface TeamStats {
  totalMembers: number;
  activeMembers: number;
  supervisors: number;
  technicians: number;
  pendingAssignments: number;
  completedThisWeek: number;
}

export const TeamManagement = () => {
  const { user } = useAuth();
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [stats, setStats] = useState<TeamStats>({
    totalMembers: 0,
    activeMembers: 0,
    supervisors: 0,
    technicians: 0,
    pendingAssignments: 0,
    completedThisWeek: 0
  });
  const [loading, setLoading] = useState(true);
  const [waitingForPlantId, setWaitingForPlantId] = useState(false);

  useEffect(() => {
    if (user && user.role === 'manager' && user.plant_id) {
      console.log('User changed, fetching team data:', user);
      fetchTeamData();
    } else if (user && user.role === 'manager' && !user.plant_id) {
      console.log('Manager user loaded but plant_id not yet available, waiting...');
      setWaitingForPlantId(true);
      setLoading(false);
    }
  }, [user]);

  // Debug effect to monitor user changes
  useEffect(() => {
    console.log('User object updated:', user);
    if (user?.role === 'manager') {
      console.log('Manager user details:', {
        id: user.id,
        name: user.name,
        plant: user.plant,
        plant_id: user.plant_id,
        zone: user.zone,
        zone_id: user.zone_id
      });
    }
  }, [user]);

  const fetchTeamData = async () => {
    try {
      console.log('Fetching team data for user:', user);
      
      // Wait a bit for user to be fully loaded if needed
      if (!user || !user.id) {
        console.log('User not fully loaded yet, waiting...');
        return;
      }
      
      // First, let's test if we can fetch any profiles at all
      const { data: testData, error: testError } = await supabase
        .from('profiles')
        .select(`
          id, 
          user_id, 
          name, 
          role, 
          plant_id,
          plants(name)
        `)
        .limit(5);
      
      console.log('Test query result:', { testData, testError });
      
      if (testError) {
        console.error('Test query failed:', testError);
        throw new Error(`Database access error: ${testError.message}`);
      }
      
      let query = supabase.from('profiles').select(`
        id,
        user_id,
        name,
        email,
        role,
        status,
        plant_id,
        zone_id,
        area_id,
        plants(name),
        zones(name),
        areas(name),
        created_at,
        updated_at
      `);
      
      // Filter based on user role and scope
      if (user?.role === 'manager') {
        // Managers see all users in their plant
        console.log('Manager filtering by plant_id:', user.plant_id);
        console.log('Manager user object:', user);
        console.log('Plant ID type and value:', { plant_id: user.plant_id, type: typeof user.plant_id, isNull: user.plant_id === null, isUndefined: user.plant_id === undefined });
        if (!user.plant_id) {
          console.error('Manager user has no plant_id assigned');
          console.log('Available user data:', {
            plant: user.plant,
            plant_id: user.plant_id,
            zone: user.zone,
            zone_id: user.zone_id
          });
          
          // Try to work around by filtering with plant name if available
          if (user.plant) {
            console.log('Attempting to filter by plant name as fallback:', user.plant);
            toast({
              title: 'Using Fallback Filter',
              description: `Your account needs to be updated. Using plant name "${user.plant}" as fallback. Please contact an administrator to fix this properly.`,
              variant: 'default'
            });
            // Note: This won't work with the current query structure, but we'll show the error
            toast({
              title: 'Configuration Error',
              description: `Your account is not properly assigned to a plant. Plant: ${user.plant || 'None'}, Plant ID: ${user.plant_id || 'None'}. Please run the SQL script in fix_user_plant_id.sql to fix this.`,
              variant: 'destructive'
            });
            return;
          } else {
            toast({
              title: 'Configuration Error',
              description: `Your account is not properly assigned to a plant. Plant: ${user.plant || 'None'}, Plant ID: ${user.plant_id || 'None'}. Please contact an administrator to fix this.`,
              variant: 'destructive'
            });
            return;
          }
        }
        query = query.eq('plant_id', user.plant_id);
      } else if (user?.role === 'supervisor') {
        // Supervisors see users in their zone
        console.log('Supervisor filtering by plant_id and zone_id:', user.plant_id, user.zone_id);
        if (!user.plant_id || !user.zone_id) {
          console.error('Supervisor user missing plant_id or zone_id assignment');
          toast({
            title: 'Configuration Error',
            description: 'Your account is not properly assigned to a plant and zone. Please contact an administrator.',
            variant: 'destructive'
          });
          return;
        }
        query = query.eq('plant_id', user.plant_id).eq('zone_id', user.zone_id);
      } else if (user?.role === 'admin') {
        // Admins see all users
        console.log('Admin - no filtering');
        query = query;
      } else {
        // Technicians see only themselves
        console.log('Technician filtering by user_id:', user?.id);
        query = query.eq('user_id', user?.id);
      }

      const { data: members, error } = await query;
      
      console.log('Query result:', { members, error });
      
      if (error) {
        console.error('Supabase error:', error);
        throw error;
      }

      setTeamMembers(members || []);

      // Calculate stats
      const activeMembers = (members || []).filter(m => m.status === 'active').length;
      const supervisors = (members || []).filter(m => m.role === 'supervisor').length;
      const technicians = (members || []).filter(m => m.role === 'technician').length;

      console.log('Calculated stats:', { 
        totalMembers: (members || []).length,
        activeMembers,
        supervisors,
        technicians
      });

      setStats({
        totalMembers: (members || []).length,
        activeMembers,
        supervisors,
        technicians,
        pendingAssignments: 0, // TODO: Calculate from assignments
        completedThisWeek: 0 // TODO: Calculate from submissions
      });
      
      setLoading(false);
      setWaitingForPlantId(false);

    } catch (error) {
      console.error('Error fetching team data:', error);
      toast({
        title: 'Error loading team data',
        description: `Failed to load team information: ${error.message}`,
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case 'manager':
        return 'default';
      case 'supervisor':
        return 'secondary';
      case 'technician':
        return 'outline';
      default:
        return 'outline';
    }
  };

  const getScopeDescription = () => {
    if (user?.role === 'manager') {
      return `Managing all zones and areas in ${user.plant || 'your plant'}`;
    } else if (user?.role === 'supervisor') {
      return `Managing all areas in ${user.plant || 'your plant'} - ${user.zone || 'your zone'}`;
    } else if (user?.role === 'admin') {
      return 'Managing all plants, zones, and areas';
    }
    return 'Your team scope';
  };

  const filteredMembers = useMemo(() => {
    return teamMembers.filter(member => {
      // Don't show the current user in their own team view
      if (member.user_id === user?.id) return false;
      
      // Filter based on role hierarchy
      if (user?.role === 'manager') {
        return ['supervisor', 'technician'].includes(member.role);
      } else if (user?.role === 'supervisor') {
        return member.role === 'technician';
      }
      
      return true;
    });
  }, [teamMembers, user]);

  if (!user) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <Users className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Please log in to view team management</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading team information...</p>
        </div>
      </div>
    );
  }

  if (waitingForPlantId) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading your plant assignment...</p>
          <p className="text-sm text-muted-foreground mt-2">This should only take a moment</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Team Management</h1>
          <p className="text-muted-foreground text-sm sm:text-base">{getScopeDescription()}</p>
        </div>
        {user?.role === 'admin' && (
          <div className="flex flex-col sm:flex-row gap-2">
            <Button variant="outline" className="rounded-xl w-full sm:w-auto">
              <ClipboardList className="h-4 w-4 mr-2" />
              Assign Checklist
            </Button>
            <Button className="rounded-xl w-full sm:w-auto">
              <Users className="h-4 w-4 mr-2" />
              Add Team Member
            </Button>
          </div>
        )}
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-2xl">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Members</p>
                <p className="text-2xl font-bold">{stats.totalMembers}</p>
              </div>
              <Users className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active Members</p>
                <p className="text-2xl font-bold text-green-600">{stats.activeMembers}</p>
              </div>
              <UserCheck className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Supervisors</p>
                <p className="text-2xl font-bold text-blue-600">{stats.supervisors}</p>
              </div>
              <Building className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Technicians</p>
                <p className="text-2xl font-bold text-orange-600">{stats.technicians}</p>
              </div>
              <MapPin className="h-8 w-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Team Members Table */}
      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Team Members
          </CardTitle>
          <CardDescription>
            Manage your team members and their assignments
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredMembers.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground">
              <Users className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p>No team members found</p>
              <p className="text-sm">Team members will appear here based on your scope</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-auto">Name</TableHead>
                    <TableHead className="w-auto">Role</TableHead>
                    <TableHead className="hidden md:table-cell w-auto">Location</TableHead>
                    <TableHead className="w-auto">Status</TableHead>
                    <TableHead className="hidden lg:table-cell w-auto">Last Active</TableHead>
                    <TableHead className="w-auto">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredMembers.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell className="font-medium">
                        <div className="space-y-1">
                          <div>{member.name}</div>
                          <div className="text-xs text-muted-foreground md:hidden">
                            <MapPin className="h-3 w-3 inline mr-1" />
                            {member.plants?.name || 'Unknown Plant'}
                            {member.zones?.name && ` - ${member.zones.name}`}
                            {member.areas?.name && ` - ${member.areas.name}`}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getRoleBadgeVariant(member.role)}>
                          {member.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <div className="flex items-center gap-1 text-sm">
                          <MapPin className="h-3 w-3" />
                          {member.plants?.name || 'Unknown Plant'}
                          {member.zones?.name && ` - ${member.zones.name}`}
                          {member.areas?.name && ` - ${member.areas.name}`}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={member.status === 'active' ? 'default' : 'secondary'}>
                          {member.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {member.updated_at ? new Date(member.updated_at).toLocaleDateString() : 'Never'}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Button size="sm" variant="outline" className="text-xs h-7">
                            <span className="hidden sm:inline">View Assignments</span>
                            <span className="sm:hidden">View</span>
                          </Button>
                          {user?.role === 'admin' && (
                            <Button size="sm" variant="outline" className="text-xs h-7">
                              <span className="hidden sm:inline">Assign Checklist</span>
                              <span className="sm:hidden">Assign</span>
                            </Button>
                          )}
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

      {/* Quick Actions */}
      <div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5" />
              Recent Assignments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center p-4 text-muted-foreground">
              <AlertCircle className="mx-auto h-8 w-8 mb-2" />
              <p>No recent assignments</p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Team Performance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center p-4 text-muted-foreground">
              <TrendingUp className="mx-auto h-8 w-8 mb-2" />
              <p>Performance metrics coming soon</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
