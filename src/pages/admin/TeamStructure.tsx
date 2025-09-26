import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Users, 
  Building, 
  UserCog, 
  Wrench,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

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
  manager_id?: string | null;
  supervisor_id?: string | null;
  manager_name?: string | null;
  supervisor_name?: string | null;
  // Dynamic data from foreign keys
  plant?: { id: string; name: string; code: string } | null;
  zone?: { id: string; name: string; code: string } | null;
  area?: { id: string; name: string; code: string } | null;
}

interface PlantStructure {
  plant: { id: string; name: string; code: string };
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
        .select('id, name, code')
        .order('name');

      // Fetch all users with their team assignments using the new structure
      const { data: usersData, error } = await supabase
        .from('profiles')
        .select(`
          *,
          plant:plants(id, name, code),
          zone:zones(id, name, code),
          area:areas(id, name, code),
          manager:profiles!manager_id(name),
          supervisor:profiles!supervisor_id(name)
        `)
        .order('created_at');

      if (error) throw error;

      // Initialize all plants first
      const plantMap = new Map<string, PlantStructure>();
      
      // Add all plants, even if they have no users
      (plantsData || []).forEach((plant: any) => {
        plantMap.set(plant.id, {
          plant: plant,
          managers: [],
          supervisors: [],
          technicians: [],
          zones: {}
        });
      });

      (usersData || []).forEach((user: any) => {
        const plantId = user.plant_id;
        if (!plantId || !plantMap.has(plantId)) return;

        const plantData = plantMap.get(plantId)!;
        const userProfile: UserProfile = {
          id: user.id,
          user_id: user.user_id,
          name: user.name,
          email: user.email,
          role: user.role,
          plant_id: user.plant_id,
          zone_id: user.zone_id,
          area_id: user.area_id,
          status: user.status,
          manager_id: user.manager_id,
          supervisor_id: user.supervisor_id,
          manager_name: user.manager?.name || null,
          supervisor_name: user.supervisor?.name || null,
          plant: user.plant,
          zone: user.zone,
          area: user.area,
        };

        if (user.role === 'manager') {
          plantData.managers.push(userProfile);
        } else if (user.role === 'supervisor') {
          plantData.supervisors.push(userProfile);
          const zoneName = user.zone?.name || 'No Zone';
          if (!plantData.zones[zoneName]) {
            plantData.zones[zoneName] = {
              supervisors: [],
              technicians: [],
              areas: {}
            };
          }
          plantData.zones[zoneName].supervisors.push(userProfile);
        } else if (user.role === 'technician') {
          plantData.technicians.push(userProfile);
          const zoneName = user.zone?.name || 'No Zone';
          const areaName = user.area?.name || 'No Area';
          
          if (!plantData.zones[zoneName]) {
            plantData.zones[zoneName] = {
              supervisors: [],
              technicians: [],
              areas: {}
            };
          }
          plantData.zones[zoneName].technicians.push(userProfile);
          
          if (!plantData.zones[zoneName].areas[areaName]) {
            plantData.zones[zoneName].areas[areaName] = {
              technicians: []
            };
          }
          plantData.zones[zoneName].areas[areaName].technicians.push(userProfile);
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

      <div className="space-y-4">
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
              <Card key={plant.plant.id} className="rounded-2xl">
                <CardHeader>
                  <Collapsible open={expandedPlants.has(plant.plant.id)} onOpenChange={() => togglePlant(plant.plant.id)}>
                    <CollapsibleTrigger asChild>
                      <div className="flex items-center justify-between cursor-pointer">
                        <div className="flex items-center gap-3">
                          <Building className="h-5 w-5 text-primary" />
                          <div>
                            <CardTitle className="text-xl">{plant.plant.name}</CardTitle>
                            <CardDescription>
                              {plant.managers.length} managers, {plant.supervisors.length} supervisors, {plant.technicians.length} technicians
                            </CardDescription>
                          </div>
                        </div>
                        {expandedPlants.has(plant.plant.id) ? (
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
    </div>
    </div>
  );
};
