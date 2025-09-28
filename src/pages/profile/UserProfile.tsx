import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  User, 
  Save, 
  Edit, 
  MapPin, 
  Shield, 
  Users, 
  Mail, 
  Phone, 
  Building, 
  Calendar,
  CheckCircle,
  XCircle,
  Crown,
  UserCheck,
  UserCog,
  Settings
} from 'lucide-react';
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
      case 'admin': return <Crown className="h-4 w-4" />;
      case 'manager': return <UserCog className="h-4 w-4" />;
      case 'supervisor': return <UserCheck className="h-4 w-4" />;
      case 'technician': return <User className="h-4 w-4" />;
      default: return <User className="h-4 w-4" />;
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin': return 'text-red-600 bg-red-50 border-red-200';
      case 'manager': return 'text-blue-600 bg-blue-50 border-blue-200';
      case 'supervisor': return 'text-green-600 bg-green-50 border-green-200';
      case 'technician': return 'text-gray-600 bg-gray-50 border-gray-200';
      default: return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-6 sm:space-y-8">
        {/* Header Section */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
            <Avatar className="h-16 w-16 sm:h-20 sm:w-20 border-4 border-white shadow-soft-lg">
              <AvatarImage src="" alt={profile.name} />
              <AvatarFallback className="text-xl sm:text-2xl font-bold bg-gradient-to-br from-primary to-primary/80 text-white">
                {getInitials(profile.name)}
              </AvatarFallback>
            </Avatar>
            <div className="text-center sm:text-left">
              <h1 className="text-2xl sm:text-4xl font-bold text-slate-900">{profile.name}</h1>
              <p className="text-base sm:text-lg text-slate-600 flex items-center justify-center sm:justify-start gap-2 mt-1">
                <Mail className="h-4 w-4" />
                {profile.email}
              </p>
              <div className="flex flex-col sm:flex-row items-center gap-3 mt-3">
                <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border ${getRoleColor(profile.role)}`}>
                  {getRoleIcon(profile.role)}
                  <span className="font-medium capitalize">{profile.role}</span>
                </div>
                <Badge variant={profile.status === 'active' ? 'default' : 'secondary'} className="flex items-center gap-1">
                  {profile.status === 'active' ? <CheckCircle className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                  {profile.status}
                </Badge>
              </div>
            </div>
          </div>
          <Button
            onClick={() => setIsEditing(!isEditing)}
            variant={isEditing ? "outline" : "default"}
            size="lg"
            className="rounded-2xl"
          >
            <Edit className="mr-2 h-4 w-4" />
            {isEditing ? 'Cancel' : 'Edit Profile'}
          </Button>
        </div>

        {/* Main Content Grid */}
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Personal Information Card */}
          <Card className="lg:col-span-2 rounded-3xl shadow-soft border-0 bg-white/80 backdrop-blur-sm">
            <CardHeader className="pb-6">
              <CardTitle className="flex items-center gap-3 text-xl">
                <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
                  <User className="h-5 w-5" />
                </div>
                Personal Information
              </CardTitle>
              <CardDescription className="text-base">
                Update your basic profile information. Role and team assignments can only be changed by administrators.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-sm font-semibold text-slate-700">Full Name</Label>
                  {isEditing ? (
                    <Input
                      id="name"
                      value={editData.name}
                      onChange={(e) => setEditData(prev => ({ ...prev, name: e.target.value }))}
                      className="rounded-xl border-slate-200 focus:border-primary focus:ring-primary/20"
                    />
                  ) : (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="font-medium text-slate-900">{profile.name}</p>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm font-semibold text-slate-700">Email Address</Label>
                  {isEditing ? (
                    <Input
                      id="email"
                      type="email"
                      value={editData.email}
                      onChange={(e) => setEditData(prev => ({ ...prev, email: e.target.value }))}
                      className="rounded-xl border-slate-200 focus:border-primary focus:ring-primary/20"
                    />
                  ) : (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="font-medium text-slate-900">{profile.email}</p>
                    </div>
                  )}
                </div>
              </div>

              {profile.phone && (
                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    <Phone className="h-4 w-4" />
                    Phone Number
                  </Label>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="font-medium text-slate-900">{profile.phone}</p>
                  </div>
                </div>
              )}

              {profile.department && (
                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    <Building className="h-4 w-4" />
                    Department
                  </Label>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="font-medium text-slate-900">{profile.department}</p>
                  </div>
                </div>
              )}

              {isEditing && (
                <div className="flex gap-3 pt-6 border-t border-slate-200">
                  <Button 
                    onClick={saveProfile} 
                    disabled={saving} 
                    className="rounded-xl bg-primary hover:bg-primary/90"
                  >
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
                    className="rounded-xl border-slate-200 hover:bg-slate-50"
                  >
                    Cancel
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Role & Team Information Card */}
          <Card className="rounded-3xl shadow-soft border-0 bg-white/80 backdrop-blur-sm">
            <CardHeader className="pb-6">
              <CardTitle className="flex items-center gap-3 text-xl">
                <div className="p-2 rounded-xl bg-green-50 text-green-600">
                  <Shield className="h-5 w-5" />
                </div>
                Role & Team
              </CardTitle>
              <CardDescription className="text-base">
                Your role and team assignments (read-only)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <Label className="text-sm font-semibold text-slate-700 mb-2 block">Role</Label>
                  <div className="flex items-center gap-3">
                    {getRoleIcon(profile.role)}
                    <Badge variant={getRoleBadgeVariant(profile.role)} className="text-sm">
                      {profile.role}
                    </Badge>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <Label className="text-sm font-semibold text-slate-700 mb-2 block">Status</Label>
                  <Badge variant={profile.status === 'active' ? 'default' : 'secondary'} className="flex items-center gap-1 w-fit">
                    {profile.status === 'active' ? <CheckCircle className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                    {profile.status}
                  </Badge>
                </div>

                {profile.role !== 'admin' && (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <Label className="text-sm font-semibold text-slate-700 mb-3 block flex items-center gap-2">
                      <MapPin className="h-4 w-4" />
                      Assignment Scope
                    </Label>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-slate-600">Location:</span>
                        <span className="font-medium text-slate-900">{getLocationPath(profile)}</span>
                      </div>
                      {profile.plant && (
                        <div className="flex justify-between">
                          <span className="text-slate-600">Plant:</span>
                          <span className="font-medium text-slate-900">{profile.plant.name}</span>
                        </div>
                      )}
                      {profile.zone && (
                        <div className="flex justify-between">
                          <span className="text-slate-600">Zone:</span>
                          <span className="font-medium text-slate-900">{profile.zone.name}</span>
                        </div>
                      )}
                      {profile.area && (
                        <div className="flex justify-between">
                          <span className="text-slate-600">Area:</span>
                          <span className="font-medium text-slate-900">{profile.area.name}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {(profile.manager_name || profile.supervisor_name) && (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <Label className="text-sm font-semibold text-slate-700 mb-3 block flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      Reporting Structure
                    </Label>
                    <div className="space-y-3">
                      {profile.manager_name && (
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                            <UserCog className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-slate-900">Manager</p>
                            <p className="text-sm text-slate-600">{profile.manager_name}</p>
                          </div>
                        </div>
                      )}
                      {profile.supervisor_name && (
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-green-50 text-green-600">
                            <UserCheck className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-slate-900">Supervisor</p>
                            <p className="text-sm text-slate-600">{profile.supervisor_name}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
