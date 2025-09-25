import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Users, 
  MapPin, 
  Building, 
  UserCheck, 
  UserCog, 
  Wrench,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  CheckCircle
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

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
  manager_id?: string | null;
  supervisor_id?: string | null;
  manager_name?: string | null;
  supervisor_name?: string | null;
}

interface PlantStructure {
  plant: string;
  managers: UserProfile[];
  supervisors: UserProfile[];
  technicians: UserProfile[];
  zones: {
    [zone: string]: {
      supervisors: UserProfile[];
      technicians: UserProfile[];
      areas: {
        [area: string]: {
          technicians: UserProfile[];
        };
      };
    };
  };
}

export const TeamStructure = () => {
  const { user } = useAuth();
  const [teamStructure, setTeamStructure] = useState<PlantStructure[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedPlants, setExpandedPlants] = useState<Set<string>>(new Set());
  const [expandedZones, setExpandedZones] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchTeamStructure();
    }
  }, [user]);

  const fetchTeamStructure = async () => {
    setLoading(true);
    try {
      // First, get all available plants
      const { data: plantsData } = await supabase
        .from('plants')
        .select('name')
        .order('name');

      // Fetch all users with their team assignments
      const { data: usersData, error } = await supabase
        .from('profiles')
        .select(`
          *,
          manager:profiles!manager_id(name),
          supervisor:profiles!supervisor_id(name)
        `)
        .order('plant, zone, area, name');

      if (error) throw error;

      // Initialize all plants first
      const plantMap = new Map<string, PlantStructure>();
      
      // Add all plants, even if they have no users
      (plantsData || []).forEach((plant: any) => {
        plantMap.set(plant.name, {
          plant: plant.name,
          managers: [],
          supervisors: [],
          technicians: [],
          zones: {}
        });
      });

      (usersData || []).forEach((user: any) => {
        const plant = user.plant;
        if (!plantMap.has(plant)) {
          plantMap.set(plant, {
            plant,
            managers: [],
            supervisors: [],
            technicians: [],
            zones: {}
          });
        }

        const plantData = plantMap.get(plant)!;
        const userProfile: UserProfile = {
          id: user.id,
          user_id: user.user_id,
          name: user.name,
          email: user.email,
          role: user.role,
          plant: user.plant,
          zone: user.zone,
          area: user.area,
          status: user.status,
          manager_id: user.manager_id,
          supervisor_id: user.supervisor_id,
          manager_name: user.manager?.name || null,
          supervisor_name: user.supervisor?.name || null,
        };

        if (user.role === 'manager') {
          plantData.managers.push(userProfile);
        } else if (user.role === 'supervisor') {
          plantData.supervisors.push(userProfile);
          if (user.zone) {
            if (!plantData.zones[user.zone]) {
              plantData.zones[user.zone] = {
                supervisors: [],
                technicians: [],
                areas: {}
              };
            }
            plantData.zones[user.zone].supervisors.push(userProfile);
          }
        } else if (user.role === 'technician') {
          plantData.technicians.push(userProfile);
          if (user.zone) {
            if (!plantData.zones[user.zone]) {
              plantData.zones[user.zone] = {
                supervisors: [],
                technicians: [],
                areas: {}
              };
            }
            plantData.zones[user.zone].technicians.push(userProfile);
            
            if (user.area) {
              if (!plantData.zones[user.zone].areas[user.area]) {
                plantData.zones[user.zone].areas[user.area] = {
                  technicians: []
                };
              }
              plantData.zones[user.zone].areas[user.area].technicians.push(userProfile);
            }
          }
        }
      });

      setTeamStructure(Array.from(plantMap.values()));
    } catch (error) {
      console.error('Error fetching team structure:', error);
      toast({ title: 'Error', description: 'Failed to load team structure', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const togglePlant = (plant: string) => {
    const newExpanded = new Set(expandedPlants);
    if (newExpanded.has(plant)) {
      newExpanded.delete(plant);
    } else {
      newExpanded.add(plant);
    }
    setExpandedPlants(newExpanded);
  };

  const toggleZone = (plant: string, zone: string) => {
    const key = `${plant}-${zone}`;
    const newExpanded = new Set(expandedZones);
    if (newExpanded.has(key)) {
      newExpanded.delete(key);
    } else {
      newExpanded.add(key);
    }
    setExpandedZones(newExpanded);
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'manager': return <Building className="h-4 w-4" />;
      case 'supervisor': return <UserCog className="h-4 w-4" />;
      case 'technician': return <Wrench className="h-4 w-4" />;
      default: return <UserCheck className="h-4 w-4" />;
    }
  };

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case 'manager': return 'default';
      case 'supervisor': return 'secondary';
      case 'technician': return 'outline';
      default: return 'outline';
    }
  };

  const getAssignmentStatus = (user: UserProfile) => {
    if (user.role === 'supervisor' && !user.manager_id) {
      return { status: 'unassigned', message: 'Not assigned to any manager' };
    }
    if (user.role === 'technician' && !user.supervisor_id) {
      return { status: 'unassigned', message: 'Not assigned to any supervisor' };
    }
    return { status: 'assigned', message: 'Properly assigned' };
  };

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
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Team Structure</h1>
          <p className="text-muted-foreground">View and manage organizational hierarchy across all plants.</p>
        </div>
        <Button onClick={fetchTeamStructure} variant="outline">
          Refresh Structure
        </Button>
      </div>

      <Tabs defaultValue="hierarchy" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="hierarchy">Hierarchy View</TabsTrigger>
          <TabsTrigger value="assignments">Assignment Status</TabsTrigger>
        </TabsList>

        <TabsContent value="hierarchy" className="space-y-4">
          {teamStructure.length === 0 ? (
            <Card className="rounded-2xl">
              <CardContent className="pt-6">
                <div className="text-center p-8 text-muted-foreground">
                  <Users className="mx-auto h-12 w-12 mb-4 opacity-50" />
                  <p>No team structure found.</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            teamStructure.map((plant) => (
              <Card key={plant.plant} className="rounded-2xl">
                <CardHeader>
                  <Collapsible open={expandedPlants.has(plant.plant)} onOpenChange={() => togglePlant(plant.plant)}>
                    <CollapsibleTrigger asChild>
                      <div className="flex items-center justify-between cursor-pointer">
                        <div className="flex items-center gap-3">
                          <Building className="h-5 w-5 text-primary" />
                          <div>
                            <CardTitle className="text-xl">{plant.plant}</CardTitle>
                            <CardDescription>
                              {plant.managers.length} managers, {plant.supervisors.length} supervisors, {plant.technicians.length} technicians
                            </CardDescription>
                          </div>
                        </div>
                        {expandedPlants.has(plant.plant) ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </div>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="space-y-4 mt-4">
                      {/* Managers with their teams */}
                      {plant.managers.length > 0 && (
                        <div>
                          <h4 className="font-semibold mb-3 flex items-center gap-2">
                            <Building className="h-4 w-4" />
                            Managers ({plant.managers.length})
                          </h4>
                          <div className="space-y-4">
                            {plant.managers.map((manager) => {
                              const managerSupervisors = plant.supervisors.filter(s => s.manager_id === manager.user_id);
                              return (
                                <Card key={manager.user_id} className="p-4">
                                  <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2">
                                      {getRoleIcon(manager.role)}
                                      <span className="font-medium">{manager.name}</span>
                                    </div>
                                    <Badge variant={getRoleBadgeVariant(manager.role)}>
                                      {manager.role}
                                    </Badge>
                                  </div>
                                  <p className="text-sm text-muted-foreground mb-3">{manager.email}</p>
                                  <Badge variant={manager.status === 'active' ? 'default' : 'secondary'} className="mb-3">
                                    {manager.status}
                                  </Badge>
                                  
                                  {/* Show supervisors under this manager */}
                                  {managerSupervisors.length > 0 && (
                                    <div className="mt-4 border-t pt-3">
                                      <h5 className="font-medium mb-2 text-sm text-muted-foreground">
                                        Supervisors ({managerSupervisors.length})
                                      </h5>
                                      <div className="space-y-2">
                                        {managerSupervisors.map((supervisor) => {
                                          const supervisorTechnicians = plant.technicians.filter(t => t.supervisor_id === supervisor.user_id);
                                          return (
                                            <div key={supervisor.user_id} className="border rounded-lg p-3 bg-muted/30">
                                              <div className="flex items-center justify-between mb-2">
                                                <div className="flex items-center gap-2">
                                                  {getRoleIcon(supervisor.role)}
                                                  <span className="font-medium text-sm">{supervisor.name}</span>
                                                </div>
                                                <Badge variant={getRoleBadgeVariant(supervisor.role)} className="text-xs">
                                                  {supervisor.role}
                                                </Badge>
                                              </div>
                                              <p className="text-xs text-muted-foreground mb-2">{supervisor.email}</p>
                                              
                                              {/* Show technicians under this supervisor */}
                                              {supervisorTechnicians.length > 0 && (
                                                <div className="mt-2 border-t pt-2">
                                                  <h6 className="font-medium mb-1 text-xs text-muted-foreground">
                                                    Technicians ({supervisorTechnicians.length})
                                                  </h6>
                                                  <div className="space-y-1">
                                                    {supervisorTechnicians.map((technician) => (
                                                      <div key={technician.user_id} className="flex items-center justify-between text-xs bg-background rounded p-2">
                                                        <div className="flex items-center gap-1">
                                                          {getRoleIcon(technician.role)}
                                                          <span>{technician.name}</span>
                                                        </div>
                                                        <Badge variant={getRoleBadgeVariant(technician.role)} className="text-xs">
                                                          {technician.role}
                                                        </Badge>
                                                      </div>
                                                    ))}
                                                  </div>
                                                </div>
                                              )}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}
                                </Card>
                              );
                            })}
                          </div>
                        </div>
                      )}

                    </CollapsibleContent>
                  </Collapsible>
                </CardHeader>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="assignments" className="space-y-4">
          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle>Assignment Status Overview</CardTitle>
              <CardDescription>Track team assignment completeness and identify gaps.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {teamStructure.map((plant) => {
                  const unassignedSupervisors = plant.supervisors.filter(s => !s.manager_id);
                  const unassignedTechnicians = plant.technicians.filter(t => !t.supervisor_id);
                  const totalUsers = plant.managers.length + plant.supervisors.length + plant.technicians.length;
                  
                  return (
                    <div key={plant.plant} className="border rounded-lg p-4">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="font-semibold flex items-center gap-2">
                          <Building className="h-4 w-4" />
                          {plant.plant}
                        </h4>
                        <div className="text-sm text-muted-foreground">
                          {totalUsers} total users ({plant.managers.length} managers, {plant.supervisors.length} supervisors, {plant.technicians.length} technicians)
                        </div>
                      </div>
                      
                      {unassignedSupervisors.length > 0 && (
                        <div className="mb-4">
                          <div className="flex items-center gap-2 mb-2">
                            <AlertCircle className="h-4 w-4 text-amber-500" />
                            <span className="font-medium text-amber-700">Unassigned Supervisors ({unassignedSupervisors.length})</span>
                          </div>
                          <div className="grid gap-2 grid-cols-1 md:grid-cols-2">
                            {unassignedSupervisors.map((supervisor) => (
                              <div key={supervisor.user_id} className="flex items-center justify-between p-2 bg-amber-50 rounded">
                                <span className="font-medium">{supervisor.name}</span>
                                <Badge variant="outline" className="text-amber-600">
                                  Needs Manager Assignment
                                </Badge>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {unassignedTechnicians.length > 0 && (
                        <div className="mb-4">
                          <div className="flex items-center gap-2 mb-2">
                            <AlertCircle className="h-4 w-4 text-amber-500" />
                            <span className="font-medium text-amber-700">Unassigned Technicians ({unassignedTechnicians.length})</span>
                          </div>
                          <div className="grid gap-2 grid-cols-1 md:grid-cols-2">
                            {unassignedTechnicians.map((technician) => (
                              <div key={technician.user_id} className="flex items-center justify-between p-2 bg-amber-50 rounded">
                                <span className="font-medium">{technician.name}</span>
                                <Badge variant="outline" className="text-amber-600">
                                  Needs Supervisor Assignment
                                </Badge>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {totalUsers === 0 ? (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <AlertCircle className="h-4 w-4" />
                          <span className="font-medium">No users assigned to this plant</span>
                        </div>
                      ) : unassignedSupervisors.length === 0 && unassignedTechnicians.length === 0 ? (
                        <div className="flex items-center gap-2 text-green-600">
                          <CheckCircle className="h-4 w-4" />
                          <span className="font-medium">All team members properly assigned</span>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};
