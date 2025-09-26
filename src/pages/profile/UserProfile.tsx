import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { User, Save, Edit, MapPin, Shield, Users } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { fetchProfileWithDetails, ProfileWithDetails, getLocationPath } from '@/lib/profileHelpers';

interface UserProfileData {
  id: string;
  user_id: string;
  name: string;
  email: string;
  phone?: string;
  department?: string;
  role: string;
  plant_id: string | null;
  zone_id: string | null;
  area_id: string | null;
  status: string;
  manager_name?: string | null;
  supervisor_name?: string | null;
  // Dynamic data from foreign keys
  plant?: { id: string; name: string; code: string } | null;
  zone?: { id: string; name: string; code: string } | null;
  area?: { id: string; name: string; code: string } | null;
}

export const UserProfile = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    name: '',
    email: '',
  });

  useEffect(() => {
    if (user) {
      fetchProfile();
    }
  }, [user]);

  const fetchProfile = async () => {
    setLoading(true);
    try {
      // Try to use the new helper function first
      try {
        const profileData = await fetchProfileWithDetails(user?.id || '');
        
        if (!profileData) {
          throw new Error('Profile not found');
        }

        // Also fetch manager and supervisor names
        const { data: managerData } = await supabase
          .from('profiles')
          .select('name')
          .eq('id', profileData.manager_id)
          .single();

        const { data: supervisorData } = await supabase
          .from('profiles')
          .select('name')
          .eq('id', profileData.supervisor_id)
          .single();

        const fullProfileData: UserProfileData = {
          ...profileData,
          manager_name: managerData?.name || null,
          supervisor_name: supervisorData?.name || null,
        };

        setProfile(fullProfileData);
        setEditData({
          name: profileData.name,
          email: profileData.email,
        });
        return;
      } catch (helperError) {
        console.log('Helper function failed, falling back to direct query:', helperError);
      }

      // Fallback to direct query (for before migration)
      const { data, error } = await supabase
        .from('profiles')
        .select(`
          *,
          manager:profiles!manager_id(name),
          supervisor:profiles!supervisor_id(name)
        `)
        .eq('user_id', user?.id)
        .single();

      if (error) throw error;

      const profileData: UserProfileData = {
        id: data.id,
        user_id: data.user_id,
        name: data.name,
        email: data.email,
        phone: data.phone,
        department: data.department,
        role: data.role,
        plant_id: data.plant_id || null,
        zone_id: data.zone_id || null,
        area_id: data.area_id || null,
        status: data.status,
        manager_name: data.manager?.name || null,
        supervisor_name: data.supervisor?.name || null,
        // For old data structure, create mock objects
        plant: data.plant ? { id: '', name: data.plant, code: '' } : null,
        zone: data.zone ? { id: '', name: data.zone, code: '' } : null,
        area: data.area ? { id: '', name: data.area, code: '' } : null,
      };

      setProfile(profileData);
      setEditData({
        name: data.name,
        email: data.email,
      });
    } catch (error) {
      console.error('Error fetching profile:', error);
      toast({ title: 'Error', description: 'Failed to load profile', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const saveProfile = async () => {
    setSaving(true);
    try {
      const { data, error } = await supabase.rpc('update_user_profile', {
        new_name: editData.name,
        new_email: editData.email,
      });

      if (error) throw error;

      toast({
        title: 'Profile updated',
        description: 'Your profile has been updated successfully',
      });

      setIsEditing(false);
      fetchProfile(); // Refresh profile data
    } catch (error: any) {
      console.error('Error updating profile:', error);
      toast({
        title: 'Error updating profile',
        description: error.message || 'Failed to update profile',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case 'admin': return 'destructive';
      case 'manager': return 'default';
      case 'supervisor': return 'secondary';
      case 'technician': return 'outline';
      default: return 'outline';
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'admin': return <Shield className="h-4 w-4" />;
      case 'manager': return <Users className="h-4 w-4" />;
      case 'supervisor': return <Users className="h-4 w-4" />;
      case 'technician': return <User className="h-4 w-4" />;
      default: return <User className="h-4 w-4" />;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <User className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Profile not found.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">My Profile</h1>
          <p className="text-muted-foreground">Manage your personal information and view your role details.</p>
        </div>
        <Button
          onClick={() => setIsEditing(!isEditing)}
          variant={isEditing ? "outline" : "default"}
        >
          <Edit className="mr-2 h-4 w-4" />
          {isEditing ? 'Cancel' : 'Edit Profile'}
        </Button>
      </div>

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-3">
        {/* Profile Information */}
        <Card className="lg:col-span-2 rounded-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Personal Information
            </CardTitle>
            <CardDescription>
              Update your basic profile information. Role and team assignments can only be changed by administrators.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
              <div>
                <Label htmlFor="name">Full Name</Label>
                {isEditing ? (
                  <Input
                    id="name"
                    value={editData.name}
                    onChange={(e) => setEditData(prev => ({ ...prev, name: e.target.value }))}
                    className="rounded-xl"
                  />
                ) : (
                  <p className="text-sm font-medium mt-1">{profile.name}</p>
                )}
              </div>

              <div>
                <Label htmlFor="email">Email</Label>
                {isEditing ? (
                  <Input
                    id="email"
                    type="email"
                    value={editData.email}
                    onChange={(e) => setEditData(prev => ({ ...prev, email: e.target.value }))}
                    className="rounded-xl"
                  />
                ) : (
                  <p className="text-sm font-medium mt-1">{profile.email}</p>
                )}
              </div>

            </div>

            {isEditing && (
              <div className="flex gap-2 pt-4">
                <Button onClick={saveProfile} disabled={saving} className="rounded-xl">
                  <Save className="mr-2 h-4 w-4" />
                  {saving ? 'Saving...' : 'Save Changes'}
                </Button>
                <Button
                  onClick={() => {
                    setIsEditing(false);
                    setEditData({
                      name: profile.name,
                      email: profile.email,
                    });
                  }}
                  variant="outline"
                  className="rounded-xl"
                >
                  Cancel
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Role & Team Information */}
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Role & Team
            </CardTitle>
            <CardDescription>
              Your role and team assignments (read-only)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Role</Label>
              <div className="flex items-center gap-2 mt-1">
                {getRoleIcon(profile.role)}
                <Badge variant={getRoleBadgeVariant(profile.role)}>
                  {profile.role}
                </Badge>
              </div>
            </div>

            <div>
              <Label>Status</Label>
              <Badge variant={profile.status === 'active' ? 'default' : 'secondary'} className="mt-1">
                {profile.status}
              </Badge>
            </div>

            {profile.role !== 'admin' && (
              <div>
                <Label className="flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  Assignment Scope
                </Label>
                <div className="space-y-1 mt-1 text-sm">
                  <p><strong>Location:</strong> {getLocationPath(profile)}</p>
                  {profile.plant && <p><strong>Plant:</strong> {profile.plant.name}</p>}
                  {profile.zone && <p><strong>Zone:</strong> {profile.zone.name}</p>}
                  {profile.area && <p><strong>Area:</strong> {profile.area.name}</p>}
                </div>
              </div>
            )}

            {profile.manager_name && (
              <div>
                <Label>Reports to Manager</Label>
                <p className="text-sm font-medium mt-1">{profile.manager_name}</p>
              </div>
            )}

            {profile.supervisor_name && (
              <div>
                <Label>Reports to Supervisor</Label>
                <p className="text-sm font-medium mt-1">{profile.supervisor_name}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
