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
  plant: string;
  zone: string | null;
  area: string | null;
  status: string;
  last_active: string;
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

  useEffect(() => {
    if (user) {
      fetchTeamData();
    }
  }, [user]);

  const fetchTeamData = async () => {
    try {
      let query = supabase.from('profiles').select('*');
      
      // Filter based on user role and scope
      if (user?.role === 'manager') {
        // Managers see all users in their plant
        query = query.eq('plant', user.plant);
      } else if (user?.role === 'supervisor') {
        // Supervisors see users in their zone
        query = query.eq('plant', user.plant).eq('zone', user.zone);
      } else if (user?.role === 'admin') {
        // Admins see all users
        query = query;
      } else {
        // Technicians see only themselves
        query = query.eq('user_id', user?.id);
      }

      const { data: members, error } = await query;
      if (error) throw error;

      setTeamMembers(members || []);

      // Calculate stats
      const activeMembers = (members || []).filter(m => m.status === 'active').length;
      const supervisors = (members || []).filter(m => m.role === 'supervisor').length;
      const technicians = (members || []).filter(m => m.role === 'technician').length;

      setStats({
        totalMembers: (members || []).length,
        activeMembers,
        supervisors,
        technicians,
        pendingAssignments: 0, // TODO: Calculate from assignments
        completedThisWeek: 0 // TODO: Calculate from submissions
      });

    } catch (error) {
      console.error('Error fetching team data:', error);
      toast({
        title: 'Error loading team data',
        description: 'Failed to load team information',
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
      return `Managing all zones and areas in ${user.plant}`;
    } else if (user?.role === 'supervisor') {
      return `Managing all areas in ${user.plant} - ${user.zone}`;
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
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Team Management</h1>
          <p className="text-muted-foreground">{getScopeDescription()}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="rounded-xl">
            <ClipboardList className="h-4 w-4 mr-2" />
            Assign Checklist
          </Button>
          <Button className="rounded-xl">
            <Users className="h-4 w-4 mr-2" />
            Add Team Member
          </Button>
        </div>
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
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Active</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMembers.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell className="font-medium">{member.name}</TableCell>
                    <TableCell>
                      <Badge variant={getRoleBadgeVariant(member.role)}>
                        {member.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm">
                        <MapPin className="h-3 w-3" />
                        {member.plant}
                        {member.zone && ` - ${member.zone}`}
                        {member.area && ` - ${member.area}`}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={member.status === 'active' ? 'default' : 'secondary'}>
                        {member.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {member.last_active ? new Date(member.last_active).toLocaleDateString() : 'Never'}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline">
                          View Assignments
                        </Button>
                        <Button size="sm" variant="outline">
                          Assign Checklist
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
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
