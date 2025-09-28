import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Users, UserPlus, Edit, Trash2, MapPin, Filter, Search, ChevronDown } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { fetchAllProfilesWithDetails, ProfileWithDetails, getLocationPath, getDisplayName } from '@/lib/profileHelpers';
import { logUserActivity } from '@/utils/activityLogger';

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
  created_at: string;
  manager_id?: string | null;
  supervisor_id?: string | null;
  // Dynamic data from foreign keys
  plant?: { id: string; name: string; code: string } | null;
  zone?: { id: string; name: string; code: string } | null;
  area?: { id: string; name: string; code: string } | null;
}

export const UserManagement = () => {
  const { user } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [plants, setPlants] = useState<Array<{id: string, name: string}>>([]);
  const [zones, setZones] = useState<Array<{id: string, name: string, plant_id: string}>>([]);
  const [areas, setAreas] = useState<Array<{id: string, name: string, zone_id: string}>>([]);
  const [loading, setLoading] = useState(true);
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [isTeamAssignmentOpen, setIsTeamAssignmentOpen] = useState(false);
  const [isUserEditOpen, setIsUserEditOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [selectedManager, setSelectedManager] = useState<string>('');
  const [selectedSupervisor, setSelectedSupervisor] = useState<string>('');
  const [selectedZone, setSelectedZone] = useState<string>('');
  const [selectedArea, setSelectedArea] = useState<string>('');
  const [editUserData, setEditUserData] = useState({
    name: '',
    email: '',
    role: '',
    plant_id: '',
    zone_id: '',
    area_id: '',
    status: ''
  });
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'technician',
    plant: '',
    zone: '',
    area: ''
  });

  // Filters
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | 'technician' | 'supervisor' | 'manager' | 'admin'>('all');
  const [plantFilter, setPlantFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Test function to check RPC function and profile creation
  const testRPCFunction = async () => {
    try {
      console.log('Testing RPC functions...');
      
      // Test the new test function
      const { data: testData, error: testError } = await supabase.rpc('test_profile_creation');
      console.log('Profile creation test result:', { testData, testError });
      
      // Test ensure_user_profile
      const { data: ensureData, error: ensureError } = await supabase.rpc('ensure_user_profile', {
        user_email: 'test@example.com'
      });
      console.log('Ensure profile result:', { ensureData, ensureError });
      
      // Test create_user_profile
      const { data: createData, error: createError } = await supabase.rpc('create_user_profile', {
        user_email: 'test2@example.com',
        user_name: 'Test User',
        user_role: 'technician'
      });
      console.log('Create profile result:', { createData, createError });
      
      // Test profile query
      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('email', 'test@example.com')
        .limit(1);
      
      console.log('Profile query result:', { profiles, profileError });
      
      // Test fix missing profiles function
      const { data: fixData, error: fixError } = await supabase.rpc('fix_missing_profiles');
      console.log('Fix missing profiles result:', { fixData, fixError });
      
      toast({
        title: "RPC Test Complete",
        description: `Functions tested. Check console for details.`,
      });
    } catch (err) {
      console.error('RPC test error:', err);
      toast({
        title: "RPC Test Error",
        description: `Error: ${err}`,
        variant: 'destructive',
      });
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchUsers();
    }
  }, [user]);

  const fetchUsers = async () => {
    try {
      // Try to use the new helper function first
      try {
        const profilesWithDetails = await fetchAllProfilesWithDetails();
        
        // Convert to UserProfile format
        const usersWithDefaults = profilesWithDetails.map((profile) => ({
          id: profile.id,
          user_id: profile.user_id,
          name: profile.name,
          email: profile.email,
          role: profile.role,
          plant_id: profile.plant_id,
          zone_id: profile.zone_id,
          area_id: profile.area_id,
          status: profile.status || 'active',
          created_at: profile.created_at,
          manager_id: profile.manager_id || null,
          supervisor_id: profile.supervisor_id || null,
          // Dynamic data from foreign keys
          plant: profile.plant,
          zone: profile.zone,
          area: profile.area,
        }));
        
        setUsers(usersWithDefaults);
        return;
      } catch (helperError) {
        console.log('Helper function failed, falling back to direct query:', helperError);
      }

      // Fallback to direct query (for before migration)
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      // Ensure all users have the required fields with defaults
      const usersWithDefaults = (data || []).map((user: any) => ({
        ...user,
        area: user.area || null,
        manager_id: user.manager_id || null,
        supervisor_id: user.supervisor_id || null,
        // For old data structure, create mock objects
        plant: user.plant ? { name: user.plant } : null,
        zone: user.zone ? { name: user.zone } : null,
        area: user.area ? { name: user.area } : null,
      }));
      
      setUsers(usersWithDefaults);
    } catch (error) {
      console.error('Error fetching users:', error);
      toast({
        title: 'Error',
        description: 'Failed to load users',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchReferenceData = async () => {
    try {
      // Fetch plants
      const { data: plantsData } = await supabase
        .from('plants')
        .select('id, name')
        .order('name');
      setPlants(plantsData || []);

      // Fetch zones
      const { data: zonesData } = await supabase
        .from('zones')
        .select('id, name, plant_id')
        .order('name');
      setZones(zonesData || []);

      // Fetch areas
      const { data: areasData } = await supabase
        .from('areas')
        .select('id, name, zone_id')
        .order('name');
      setAreas(areasData || []);
    } catch (error) {
      console.error('Error fetching reference data:', error);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchUsers();
      fetchReferenceData();
    }
  }, [user]);

  const createUser = async () => {
    // RBAC validation
    if (newUser.role === 'manager' && !newUser.plant) {
      toast({
        title: 'Validation Error',
        description: 'Managers must be assigned to a plant',
        variant: 'destructive',
      });
      return;
    }
    
    if (newUser.role === 'supervisor' && (!newUser.plant || !newUser.zone)) {
      toast({
        title: 'Validation Error',
        description: 'Supervisors must be assigned to both plant and zone',
        variant: 'destructive',
      });
      return;
    }

    try {
      console.log('Creating user with data:', { email: newUser.email, name: newUser.name, role: newUser.role });
      
      // Step 1: Create user in auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: newUser.email,
        password: newUser.password,
        options: {
          data: {
            name: newUser.name,
            role: newUser.role
          }
        }
      });

      if (authError) {
        console.error('Auth signup error:', authError);
        throw authError;
      }

      console.log('User created in auth:', authData);

      // Step 2: Wait for trigger to create profile (with retry logic)
      let profileCreated = false;
      let retryCount = 0;
      const maxRetries = 3;
      
      while (!profileCreated && retryCount < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds
        
        const { data: profiles, error: profileError } = await supabase
          .from('profiles')
          .select('user_id, name, email, role')
          .eq('email', newUser.email)
          .limit(1);

        console.log(`Profile check attempt ${retryCount + 1}:`, { profiles, profileError });

        if (profiles && profiles.length > 0) {
          profileCreated = true;
          console.log('Profile found via trigger:', profiles[0]);
        } else {
          retryCount++;
          console.log(`Profile not found, retry ${retryCount}/${maxRetries}`);
        }
      }

      // Step 3: If profile still not created, create it manually
      if (!profileCreated) {
        console.log('Profile not created by trigger, creating manually...');
        
        const { data: createResult, error: createError } = await supabase
          .rpc('create_user_profile', {
            user_email: newUser.email,
            user_name: newUser.name,
            user_role: newUser.role
          });
        
        console.log('Manual profile creation result:', { createResult, createError });
        
        if (createError) {
          console.error('Error creating profile manually:', createError);
          throw new Error(`Failed to create user profile: ${createError.message}`);
        }
        
        if (!createResult?.success) {
          throw new Error(`Failed to create user profile: ${createResult?.error || 'Unknown error'}`);
        }
        
        console.log('Profile created manually:', createResult);
      }

      // Step 4: Get the final profile to ensure it exists
      const { data: finalProfiles, error: finalProfileError } = await supabase
        .from('profiles')
        .select('user_id, name, email, role')
        .eq('email', newUser.email)
        .limit(1);

      if (finalProfileError || !finalProfiles || finalProfiles.length === 0) {
        throw new Error('Failed to verify profile creation');
      }

      console.log('Final profile verification:', finalProfiles[0]);

      // Step 5: Update the profile with plant/zone/area information
      if (newUser.role !== 'admin') {
        const updateData: any = {};
        
        if (newUser.plant) updateData.plant_id = newUser.plant;
        if (newUser.zone && newUser.zone !== 'none') updateData.zone_id = newUser.zone;
        if (newUser.area && newUser.area !== 'none') updateData.area_id = newUser.area;
        
        if (Object.keys(updateData).length > 0) {
          const { error: updateError } = await supabase
            .from('profiles')
            .update(updateData)
            .eq('user_id', finalProfiles[0].user_id);
          
          if (updateError) {
            console.warn('Failed to update profile with location data:', updateError);
            // Don't fail the entire operation for this
          }
        }
      }

      // Step 6: Log activity
      await logUserActivity.created(
        finalProfiles[0].user_id,
        newUser.name,
        user?.id || 'system'
      );

      toast({
        title: 'User created successfully',
        description: `${newUser.name} has been created and can now log in with their credentials.`,
      });

      // Step 7: Reset form and refresh data
      setIsAddUserOpen(false);
      setNewUser({
        name: '',
        email: '',
        password: '',
        role: 'technician',
        plant: '',
        zone: '',
        area: ''
      });

      // Refresh the users list
      await fetchUsers();
      
    } catch (error: any) {
      console.error('Error creating user:', error);
      toast({
        title: 'Error creating user',
        description: error.message || 'Failed to create user. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const updateUserStatus = async (userId: string, status: string) => {
    try {
      // Check if current user is admin
      if (user?.role !== 'admin') {
        toast({
          title: 'Access Denied',
          description: 'Only admins can update user status',
          variant: 'destructive',
        });
        return;
      }

      // Use RPC function for admin updates to bypass RLS
      const { data, error } = await supabase.rpc('admin_update_user_profile', {
        target_user_id: userId,
        new_status: status
      });

      if (error) throw error;

      // Find the user to get their name for logging
      const targetUser = users.find(u => u.user_id === userId);
      if (targetUser) {
        await logUserActivity.statusChanged(
          userId,
          targetUser.name,
          status,
          user?.id || 'system'
        );
      }

      toast({
        title: 'User updated',
        description: `User status changed to ${status}`,
      });

      fetchUsers();
    } catch (error) {
      console.error('Error updating user:', error);
      toast({
        title: 'Error updating user',
        description: 'Failed to update user status',
        variant: 'destructive',
      });
    }
  };

  const assignTeamMember = async () => {
    if (!selectedUser) return;

    try {
      // Check if current user is admin
      if (user?.role !== 'admin') {
        toast({
          title: 'Access Denied',
          description: 'Only admins can assign team members',
          variant: 'destructive',
        });
        return;
      }
      const updateData: any = {};
      
      if (selectedUser.role === 'supervisor' && selectedManager) {
        updateData.manager_id = selectedManager;
        if (selectedZone) {
          updateData.zone_id = selectedZone;
        }
      } else if (selectedUser.role === 'technician' && selectedSupervisor) {
        updateData.supervisor_id = selectedSupervisor;
        if (selectedArea) {
          updateData.area_id = selectedArea;
        }
      }

      // Use RPC function for admin updates to bypass RLS
      const { data, error } = await supabase.rpc('admin_update_user_profile', {
        target_user_id: selectedUser.user_id,
        new_manager_id: updateData.manager_id,
        new_supervisor_id: updateData.supervisor_id,
        new_zone_id: updateData.zone_id,
        new_area_id: updateData.area_id
      });

      if (error) throw error;

      toast({
        title: 'Team assignment updated',
        description: `${selectedUser.name} has been assigned to their team`,
      });

      setIsTeamAssignmentOpen(false);
      setSelectedUser(null);
      setSelectedManager('');
      setSelectedSupervisor('');
      setSelectedZone('');
      setSelectedArea('');
      fetchUsers();
    } catch (error: any) {
      toast({
        title: 'Error assigning team member',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const openTeamAssignment = (userProfile: UserProfile) => {
    setSelectedUser(userProfile);
    setSelectedManager(userProfile.manager_id || '');
    setSelectedSupervisor(userProfile.supervisor_id || '');
    setSelectedZone(userProfile.zone_id || '');
    setSelectedArea(userProfile.area_id || '');
    setIsTeamAssignmentOpen(true);
  };

  const openUserEdit = (userProfile: UserProfile) => {
    setSelectedUser(userProfile);
    setEditUserData({
      name: userProfile.name,
      email: userProfile.email,
      role: userProfile.role,
      plant_id: userProfile.plant_id || '',
      zone_id: userProfile.zone_id || '',
      area_id: userProfile.area_id || '',
      status: userProfile.status
    });
    setIsUserEditOpen(true);
  };

  const saveUserEdit = async () => {
    if (!selectedUser) return;

    try {
      // Check if current user is admin
      if (user?.role !== 'admin') {
        toast({
          title: 'Access Denied',
          description: 'Only admins can edit user profiles',
          variant: 'destructive',
        });
        return;
      }
      const updateData: any = {
        name: editUserData.name,
        email: editUserData.email,
        role: editUserData.role,
        plant_id: editUserData.plant_id || null,
        zone_id: editUserData.zone_id || null,
        area_id: editUserData.area_id || null,
        status: editUserData.status
      };

      // Clear team assignments when changing roles
      if (editUserData.role === 'admin') {
        updateData.manager_id = null;
        updateData.supervisor_id = null;
        updateData.plant_id = null;
        updateData.zone_id = null;
        updateData.area_id = null;
      } else if (editUserData.role === 'manager') {
        updateData.supervisor_id = null;
        updateData.zone_id = null;
        updateData.area_id = null;
      } else if (editUserData.role === 'supervisor') {
        updateData.area_id = null;
      }

      // Use RPC function for admin updates to bypass RLS
      const { data, error } = await supabase.rpc('admin_update_user_profile', {
        target_user_id: selectedUser.user_id,
        new_name: updateData.name,
        new_email: updateData.email,
        new_role: updateData.role,
        new_plant_id: updateData.plant_id,
        new_zone_id: updateData.zone_id,
        new_area_id: updateData.area_id,
        new_status: updateData.status,
        new_manager_id: updateData.manager_id,
        new_supervisor_id: updateData.supervisor_id
      });

      if (error) throw error;

      // Log activity
      await logUserActivity.updated(
        selectedUser.user_id,
        editUserData.name,
        user?.id || 'system',
        {
          name: editUserData.name,
          email: editUserData.email,
          role: editUserData.role,
          status: editUserData.status,
          plant_id: editUserData.plant_id,
          zone_id: editUserData.zone_id,
          area_id: editUserData.area_id
        }
      );

      toast({
        title: 'User updated',
        description: 'User information has been updated successfully',
      });

      setIsUserEditOpen(false);
      setSelectedUser(null);
      fetchUsers();
    } catch (error: any) {
      toast({
        title: 'Error updating user',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const changeUserRole = async (userId: string, newRole: string) => {
    try {
      // Check if current user is admin
      if (user?.role !== 'admin') {
        toast({
          title: 'Access Denied',
          description: 'Only admins can change user roles',
          variant: 'destructive',
        });
        return;
      }

      // Additional admin check - verify current user is still admin
      const { data: currentUserData } = await supabase
        .from('profiles')
        .select('role')
        .eq('user_id', user.id)
        .single();

      if (!currentUserData || currentUserData.role !== 'admin') {
        toast({
          title: 'Access Denied',
          description: 'Admin privileges required',
          variant: 'destructive',
        });
        return;
      }

      // Get current user data
      const currentUser = users.find(u => u.user_id === userId);
      if (!currentUser) {
        toast({
          title: 'Error',
          description: 'User not found',
          variant: 'destructive',
        });
        return;
      }

      // Don't update if role is the same
      if (currentUser.role === newRole) {
        return;
      }

      console.log('Changing role for user:', userId, 'from', currentUser.role, 'to', newRole);
      console.log('Current user role:', user?.role);
      
      // Show immediate feedback
      toast({
        title: 'Updating role...',
        description: `Changing ${currentUser.name} from ${currentUser.role} to ${newRole}`,
      });

      // Prepare update data
      const updateData: any = { role: newRole };

      // Clear team assignments when changing roles
      if (newRole === 'admin') {
        updateData.manager_id = null;
        updateData.supervisor_id = null;
        updateData.plant_id = null;
        updateData.zone_id = null;
        updateData.area_id = null;
      } else if (newRole === 'manager') {
        updateData.supervisor_id = null;
        updateData.zone_id = null;
        updateData.area_id = null;
        // Keep plant assignment
      } else if (newRole === 'supervisor') {
        updateData.area_id = null;
        // Keep plant and zone assignments
      }
      // For technician, keep all assignments

      console.log('Update data:', updateData);

      // Use RPC function for admin updates to bypass RLS
      const { data, error } = await supabase.rpc('admin_update_user_profile', {
        target_user_id: userId,
        new_role: updateData.role,
        new_plant_id: updateData.plant_id,
        new_zone_id: updateData.zone_id,
        new_area_id: updateData.area_id,
        new_manager_id: updateData.manager_id,
        new_supervisor_id: updateData.supervisor_id
      });

      console.log('Update result:', { data, error });

      if (error) {
        console.error('Database error:', error);
        throw error;
      } else if (!data || data.length === 0) {
        throw new Error('No rows were updated. User might not exist or you might not have permission.');
      } else {
        console.log('Successfully updated user:', data[0]);
      }

      toast({
        title: 'Role updated',
        description: `User role changed to ${newRole}`,
      });

      fetchUsers();
    } catch (error: any) {
      console.error('Error updating role:', error);
      toast({
        title: 'Error updating role',
        description: error.message || 'Failed to update user role',
        variant: 'destructive',
      });
    }
  };

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case 'admin':
        return 'destructive';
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

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchesStatus = statusFilter === 'all' || u.status === statusFilter;
      const matchesRole = roleFilter === 'all' || u.role === roleFilter;
      const matchesPlant = plantFilter === 'all' || getDisplayName(u.plant) === plantFilter;
      const needle = searchTerm.toLowerCase();
      const matchesSearch = !needle || `${u.name} ${u.email} ${u.role} ${getDisplayName(u.plant)} ${getDisplayName(u.zone) ?? ''}`.toLowerCase().includes(needle);
      return matchesStatus && matchesRole && matchesPlant && matchesSearch;
    });
  }, [users, statusFilter, roleFilter, plantFilter, searchTerm]);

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

  const uniquePlants = Array.from(new Set(users.map(u => getDisplayName(u.plant))));

  return (
    <div className="space-y-4 sm:space-y-6 p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Users</h1>
          <p className="text-muted-foreground text-sm sm:text-base">Create, deactivate, and assign roles/locations to users</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Dialog open={isAddUserOpen} onOpenChange={setIsAddUserOpen}>
            <DialogTrigger asChild>
              <Button className="rounded-xl w-full sm:w-auto">
                <UserPlus className="mr-2 h-4 w-4" />
                Create User
              </Button>
            </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New User</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  value={newUser.name}
                  onChange={(e) => setNewUser(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Enter full name"
                />
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={newUser.email}
                  onChange={(e) => setNewUser(prev => ({ ...prev, email: e.target.value }))}
                  placeholder="Enter email address"
                />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={newUser.password}
                  onChange={(e) => setNewUser(prev => ({ ...prev, password: e.target.value }))}
                  placeholder="Enter password"
                />
              </div>
              <div>
                <Label htmlFor="role">Role</Label>
                <Select value={newUser.role} onValueChange={(value) => setNewUser(prev => ({ ...prev, role: value }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="technician">Technician</SelectItem>
                    <SelectItem value="supervisor">Supervisor</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {/* RBAC-based location assignment */}
              {newUser.role === 'admin' && (
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-sm text-muted-foreground">
                    <strong>Admin:</strong> No location assignment needed. Admins have access to all data.
                  </p>
                </div>
              )}
              
              {newUser.role === 'manager' && (
                <div>
                  <Label htmlFor="plant">Plant Assignment (Required for Managers)</Label>
                  <Select value={newUser.plant} onValueChange={(value) => setNewUser(prev => ({ ...prev, plant: value, zone: '', area: '' }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select plant" />
                    </SelectTrigger>
                    <SelectContent>
                      {plants.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground mt-1">
                    Managers control all zones and areas within their assigned plant.
                  </p>
                </div>
              )}
              
              {newUser.role === 'supervisor' && (
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="plant">Plant Assignment (Required for Supervisors)</Label>
                    <Select value={newUser.plant} onValueChange={(value) => setNewUser(prev => ({ ...prev, plant: value, zone: '', area: '' }))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select plant" />
                      </SelectTrigger>
                      <SelectContent>
                        {plants.map((p) => (
                          <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {newUser.plant && (
                    <div>
                      <Label htmlFor="zone">Zone Assignment (Required for Supervisors)</Label>
                      <Select value={newUser.zone} onValueChange={(value) => setNewUser(prev => ({ ...prev, zone: value, area: '' }))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select zone" />
                        </SelectTrigger>
                        <SelectContent>
                          {zones.filter(z => z.plant_id === newUser.plant).map((z) => (
                            <SelectItem key={z.id} value={z.id}>{z.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground mt-1">
                        Supervisors manage all areas within their assigned zone.
                      </p>
                    </div>
                  )}
                </div>
              )}
              
              {newUser.role === 'technician' && (
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="plant">Plant Assignment (Required for Technicians)</Label>
                    <Select value={newUser.plant} onValueChange={(value) => setNewUser(prev => ({ ...prev, plant: value, zone: '', area: '' }))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select plant" />
                      </SelectTrigger>
                      <SelectContent>
                        {plants.map((p) => (
                          <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {newUser.plant && (
                    <div>
                      <Label htmlFor="zone">Zone Assignment (Optional for Technicians)</Label>
                      <Select value={newUser.zone} onValueChange={(value) => setNewUser(prev => ({ ...prev, zone: value, area: '' }))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select zone (optional)" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No specific zone</SelectItem>
                          {zones.filter(z => z.plant_id === newUser.plant).map((z) => (
                            <SelectItem key={z.id} value={z.id}>{z.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  
                  {newUser.plant && newUser.zone && newUser.zone !== 'none' && (
                    <div>
                      <Label htmlFor="area">Area Assignment (Optional for Technicians)</Label>
                      <Select value={newUser.area} onValueChange={(value) => setNewUser(prev => ({ ...prev, area: value }))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select area (optional)" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No specific area</SelectItem>
                          {areas.filter(a => a.zone_id === newUser.zone).map((a) => (
                            <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              )}
              <Button onClick={createUser} className="w-full">
                Create User
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        </div>

        {/* Team Assignment Dialog */}
        <Dialog open={isTeamAssignmentOpen} onOpenChange={setIsTeamAssignmentOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Assign Team Member</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {selectedUser && (
                <div>
                  <p className="text-sm text-muted-foreground mb-4">
                    Assigning: <strong>{selectedUser.name}</strong> ({selectedUser.role})
                  </p>
                  
                  {selectedUser.role === 'supervisor' && (
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="manager">Assign to Manager</Label>
                        <Select value={selectedManager} onValueChange={setSelectedManager}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select manager" />
                          </SelectTrigger>
                          <SelectContent>
                            {users.filter(u => u.role === 'manager' && u.plant_id === selectedUser.plant_id).map((manager) => (
                              <SelectItem key={manager.user_id} value={manager.user_id}>
                                {manager.name} ({getDisplayName(manager.plant)})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div>
                        <Label htmlFor="zone">Assign to Zone</Label>
                        <Select value={selectedZone} onValueChange={setSelectedZone}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select zone" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">No specific zone</SelectItem>
                            {zones.filter(z => z.plant_id === selectedUser.plant_id).map((zone) => (
                              <SelectItem key={zone.id} value={zone.id}>
                                {zone.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}
                  
                  {selectedUser.role === 'technician' && (
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="supervisor">Assign to Supervisor</Label>
                        <Select value={selectedSupervisor} onValueChange={setSelectedSupervisor}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select supervisor" />
                          </SelectTrigger>
                          <SelectContent>
                            {users.filter(u => u.role === 'supervisor' && u.plant_id === selectedUser.plant_id).map((supervisor) => (
                              <SelectItem key={supervisor.user_id} value={supervisor.user_id}>
                                {supervisor.name} ({getDisplayName(supervisor.plant)} - {getDisplayName(supervisor.zone) || 'No zone'})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      {selectedSupervisor && (
                        <div>
                          <Label htmlFor="area">Assign to Area</Label>
                          <Select value={selectedArea} onValueChange={setSelectedArea}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select area" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">No specific area</SelectItem>
                              {areas.filter(a => {
                                const supervisor = users.find(u => u.user_id === selectedSupervisor);
                                return supervisor && a.zone_id === supervisor.zone_id;
                              }).map((area) => (
                                <SelectItem key={area.id} value={area.id}>
                                  {area.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>
                  )}
                  
                  <Button onClick={assignTeamMember} className="w-full mt-4">
                    Assign Team Member
                  </Button>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* User Edit Dialog */}
        <Dialog open={isUserEditOpen} onOpenChange={setIsUserEditOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Edit User</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {selectedUser && (
                <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
                  <div>
                    <Label htmlFor="edit-name">Full Name</Label>
                    <Input
                      id="edit-name"
                      value={editUserData.name}
                      onChange={(e) => setEditUserData(prev => ({ ...prev, name: e.target.value }))}
                      className="rounded-xl"
                    />
                  </div>

                  <div>
                    <Label htmlFor="edit-email">Email</Label>
                    <Input
                      id="edit-email"
                      type="email"
                      value={editUserData.email}
                      onChange={(e) => setEditUserData(prev => ({ ...prev, email: e.target.value }))}
                      className="rounded-xl"
                    />
                  </div>

                  <div>
                    <Label htmlFor="edit-role">Role</Label>
                    <Select value={editUserData.role} onValueChange={(value) => setEditUserData(prev => ({ ...prev, role: value }))}>
                      <SelectTrigger className="rounded-xl">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">Admin</SelectItem>
                        <SelectItem value="manager">Manager</SelectItem>
                        <SelectItem value="supervisor">Supervisor</SelectItem>
                        <SelectItem value="technician">Technician</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="edit-status">Status</Label>
                    <Select value={editUserData.status} onValueChange={(value) => setEditUserData(prev => ({ ...prev, status: value }))}>
                      <SelectTrigger className="rounded-xl">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {editUserData.role !== 'admin' && (
                    <>
                      <div>
                        <Label htmlFor="edit-plant">Plant</Label>
                        <Select value={editUserData.plant_id} onValueChange={(value) => setEditUserData(prev => ({ ...prev, plant_id: value, zone_id: '', area_id: '' }))}>
                          <SelectTrigger className="rounded-xl">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {plants.map((plant) => (
                              <SelectItem key={plant.id} value={plant.id}>
                                {plant.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {(editUserData.role === 'supervisor' || editUserData.role === 'technician') && editUserData.plant_id && (
                        <div>
                          <Label htmlFor="edit-zone">Zone</Label>
                          <Select value={editUserData.zone_id} onValueChange={(value) => setEditUserData(prev => ({ ...prev, zone_id: value, area_id: '' }))}>
                            <SelectTrigger className="rounded-xl">
                              <SelectValue placeholder="Select zone" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">No specific zone</SelectItem>
                              {zones.filter(z => z.plant_id === editUserData.plant_id).map((zone) => (
                                <SelectItem key={zone.id} value={zone.id}>
                                  {zone.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      {editUserData.role === 'technician' && editUserData.plant_id && editUserData.zone_id && editUserData.zone_id !== 'none' && (
                        <div>
                          <Label htmlFor="edit-area">Area</Label>
                          <Select value={editUserData.area_id} onValueChange={(value) => setEditUserData(prev => ({ ...prev, area_id: value }))}>
                            <SelectTrigger className="rounded-xl">
                              <SelectValue placeholder="Select area" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">No specific area</SelectItem>
                              {areas.filter(a => a.zone_id === editUserData.zone_id).map((area) => (
                                <SelectItem key={area.id} value={area.id}>
                                  {area.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </>
                  )}

                  <div className="md:col-span-2 flex gap-2 pt-4">
                    <Button onClick={saveUserEdit} className="rounded-xl">
                      Save Changes
                    </Button>
                    {(selectedUser?.role === 'supervisor' || selectedUser?.role === 'technician') && (
                      <Button 
                        onClick={() => {
                          setIsUserEditOpen(false);
                          openTeamAssignment(selectedUser);
                        }} 
                        variant="outline" 
                        className="rounded-xl"
                      >
                        Team Assignment
                      </Button>
                    )}
                    <Button 
                      onClick={() => setIsUserEditOpen(false)} 
                      variant="outline" 
                      className="rounded-xl"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters Bar */}
      <Card className="rounded-2xl">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
              <SelectTrigger className="w-full sm:min-w-[140px] rounded-xl">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>

            <Select value={plantFilter} onValueChange={setPlantFilter}>
              <SelectTrigger className="w-full sm:min-w-[180px] rounded-xl">
                <SelectValue placeholder="Plant" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Location / Plant Area</SelectItem>
                {uniquePlants.map((p) => (
                  <SelectItem key={p} value={p}>{p}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={roleFilter} onValueChange={(v: any) => setRoleFilter(v)}>
              <SelectTrigger className="w-full sm:min-w-[140px] rounded-xl">
                <SelectValue placeholder="Role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Role</SelectItem>
                <SelectItem value="technician">Technician</SelectItem>
                <SelectItem value="supervisor">Supervisor</SelectItem>
                <SelectItem value="manager">Manager</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
              </SelectContent>
            </Select>

           

            <div className="ml-auto relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name"
                className="pl-9 rounded-xl w-full sm:w-[260px]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            System Users
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground">
              <Users className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p>No users found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-auto">Name</TableHead>
                    <TableHead className="hidden md:table-cell w-auto">Email</TableHead>
                    <TableHead className="w-auto">Role</TableHead>
                    <TableHead className="hidden lg:table-cell w-auto">Plant</TableHead>
                    <TableHead className="hidden xl:table-cell w-auto">Zone</TableHead>
                    <TableHead className="hidden xl:table-cell w-auto">Area</TableHead>
                    <TableHead className="w-auto">Status</TableHead>
                    <TableHead className="w-auto">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                {filteredUsers.map((userProfile) => (
                  <TableRow key={userProfile.id}>
                    <TableCell className="font-medium">
                      <div className="space-y-1">
                        <div>{userProfile.name}</div>
                        <div className="text-xs text-muted-foreground md:hidden">{userProfile.email}</div>
                        <div className="text-xs text-muted-foreground lg:hidden flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {getDisplayName(userProfile.plant)}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">{userProfile.email}</TableCell>
                    <TableCell>
                      <Badge variant={getRoleBadgeVariant(userProfile.role)}>
                        {userProfile.role}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <div className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {getDisplayName(userProfile.plant)}
                      </div>
                    </TableCell>
                    <TableCell className="hidden xl:table-cell">{getDisplayName(userProfile.zone)}</TableCell>
                    <TableCell className="hidden xl:table-cell">{getDisplayName(userProfile.area)}</TableCell>
                    <TableCell>
                      <Badge variant={userProfile.status === 'active' ? 'default' : 'secondary'}>
                        {userProfile.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <Button 
                          size="sm" 
                          variant="outline-info"
                          onClick={() => openUserEdit(userProfile)}
                          className="text-xs h-7"
                        >
                          <Edit className="h-3 w-3" />
                          <span className="hidden sm:inline ml-1">Edit</span>
                        </Button>
                        {userProfile.role !== 'admin' && userProfile.user_id !== user?.id && (
                          <Button 
                            size="sm" 
                            variant={userProfile.status === 'active' ? 'outline-warning' : 'outline-success'}
                            onClick={() => updateUserStatus(
                              userProfile.user_id, 
                              userProfile.status === 'active' ? 'inactive' : 'active'
                            )}
                            className="text-xs h-7"
                          >
                            <span className="hidden sm:inline">
                              {userProfile.status === 'active' ? 'Deactivate' : 'Activate'}
                            </span>
                            <span className="sm:hidden">
                              {userProfile.status === 'active' ? 'Off' : 'On'}
                            </span>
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
    </div>
  );
};