import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  ClipboardList, 
  Search, 
  Filter,
  Eye,
  Calendar,
  MapPin,
  Factory,
  Users,
  CheckCircle,
  Clock,
  AlertTriangle
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';

interface Checklist {
  id: string;
  name: string;
  type: string;
  plant_id: string;
  plant_name: string;
  zone_id: string | null;
  zone_name: string;
  frequency: string;
  status: string;
  general_questions: any[];
  equipment_questions: any[];
  created_at: string;
  created_by: string;
  created_by_name: string;
  total_assignments?: number;
  completed_assignments?: number;
  pending_assignments?: number;
}

interface Zone {
  id: string;
  name: string;
  plant_id: string;
}

export const ManagerChecklists = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [checklists, setChecklists] = useState<Checklist[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [zoneFilter, setZoneFilter] = useState('all');
  const [frequencyFilter, setFrequencyFilter] = useState('all');

  useEffect(() => {
    console.log('ManagerChecklists useEffect triggered:', { 
      user: user ? { id: user.id, role: user.role, plant_id: user.plant_id } : null 
    });
    
    if (user?.role === 'manager' && user?.plant_id) {
      fetchData();
    } else if (user?.role === 'manager' && !user?.plant_id) {
      console.warn('Manager user found but no plant_id assigned');
      setLoading(false);
    }
  }, [user]);

  const fetchData = async () => {
    try {
      setLoading(true);
      console.log('Fetching data for manager:', { userId: user?.id, plantId: user?.plant_id, role: user?.role });

      if (!user?.plant_id) {
        throw new Error('Manager plant_id is required but not found');
      }

      // First, test basic checklist access
      console.log('Testing basic checklist access...');
      const { data: testData, error: testError } = await supabase
        .from('checklists')
        .select('id, name, plant_id')
        .limit(5);
      
      console.log('Basic checklist test:', { testData, testError });
      
      if (testError) {
        console.error('Basic checklist access failed:', testError);
        throw testError;
      }

      // Fetch checklists for the manager's plant
      const { data: checklistsData, error: checklistsError } = await supabase
        .from('checklists')
        .select(`
          *,
          plants(name),
          zones(name)
        `)
        .eq('plant_id', user?.plant_id)
        .order('created_at', { ascending: false });

      console.log('Checklists query result:', { checklistsData, checklistsError });
      if (checklistsError) {
        console.error('Error fetching checklists with joins:', checklistsError);
        
        // Fallback: try without joins
        console.log('Trying fallback query without joins...');
        const { data: fallbackData, error: fallbackError } = await supabase
          .from('checklists')
          .select('*')
          .eq('plant_id', user?.plant_id)
          .order('created_at', { ascending: false });
        
        console.log('Fallback query result:', { fallbackData, fallbackError });
        
        if (fallbackError) {
          throw fallbackError;
        }
        
        // Use fallback data
        const processedChecklists = fallbackData?.map((c: any) => ({
          ...c,
          plant_name: 'Unknown Plant', // Will be fetched separately
          zone_name: 'Unknown Zone',   // Will be fetched separately
          created_by_name: 'Unknown User', // Will be fetched separately
          total_assignments: 0,
          completed_assignments: 0,
          pending_assignments: 0
        })) || [];
        
        setChecklists(processedChecklists);
        setZones([]);
        setLoading(false);
        return;
      }

      // Fetch zones for the manager's plant
      const { data: zonesData, error: zonesError } = await supabase
        .from('zones')
        .select('id, name, plant_id')
        .eq('plant_id', user?.plant_id)
        .order('name');

      console.log('Zones query result:', { zonesData, zonesError });
      if (zonesError) {
        console.error('Error fetching zones:', zonesError);
        throw zonesError;
      }

      // Fetch assignment statistics for each checklist
      const checklistIds = checklistsData?.map(c => c.id) || [];
      let assignmentStats = {};

      if (checklistIds.length > 0) {
        const { data: assignmentsData, error: assignmentsError } = await supabase
          .from('checklist_assignments')
          .select('checklist_id, status')
          .in('checklist_id', checklistIds);

        console.log('Assignments query result:', { assignmentsData, assignmentsError });
        if (assignmentsError) {
          console.warn('Error fetching assignment statistics:', assignmentsError);
        } else if (assignmentsData) {
          assignmentStats = assignmentsData.reduce((acc, assignment) => {
            if (!acc[assignment.checklist_id]) {
              acc[assignment.checklist_id] = { total: 0, completed: 0, pending: 0 };
            }
            acc[assignment.checklist_id].total++;
            if (assignment.status === 'completed') {
              acc[assignment.checklist_id].completed++;
            } else if (assignment.status === 'pending' || assignment.status === 'in_progress') {
              acc[assignment.checklist_id].pending++;
            }
            return acc;
          }, {});
        }
      }

      // Fetch creator names separately
      const creatorIds = [...new Set(checklistsData?.map(c => c.created_by).filter(Boolean) || [])];
      let creatorMap = {};
      
      if (creatorIds.length > 0) {
        const { data: creators, error: creatorsError } = await supabase
          .from('profiles')
          .select('user_id, name')
          .in('user_id', creatorIds);
        
        if (creatorsError) {
          console.warn('Error fetching creator names:', creatorsError);
        } else {
          creatorMap = creators?.reduce((acc, creator) => {
            acc[creator.user_id] = creator.name;
            return acc;
          }, {} as Record<string, string>) || {};
        }
      }

      // Process checklists data
      const processedChecklists = checklistsData?.map((c: any) => ({
        ...c,
        plant_name: c.plants?.name || 'Unknown Plant',
        zone_name: c.zones?.name || 'All Zones',
        created_by_name: creatorMap[c.created_by] || 'Unknown User',
        total_assignments: assignmentStats[c.id]?.total || 0,
        completed_assignments: assignmentStats[c.id]?.completed || 0,
        pending_assignments: assignmentStats[c.id]?.pending || 0
      })) || [];

      setChecklists(processedChecklists || []);
      setZones(zonesData || []);
      
      console.log('Data fetch completed successfully:', {
        checklistsCount: processedChecklists?.length || 0,
        zonesCount: zonesData?.length || 0
      });

    } catch (error) {
      console.error('Error fetching data:', error);
      toast({
        title: 'Error',
        description: 'Failed to load checklists. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const filteredChecklists = useMemo(() => {
    return checklists.filter((checklist) => {
      const matchesSearch = `${checklist.name} ${checklist.type} ${checklist.zone_name}`.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === 'all' || checklist.status === statusFilter;
      const matchesType = typeFilter === 'all' || checklist.type === typeFilter;
      const matchesZone = zoneFilter === 'all' || 
        (zoneFilter === 'plant_wide' && checklist.zone_id === null) ||
        checklist.zone_id === zoneFilter;
      const matchesFrequency = frequencyFilter === 'all' || checklist.frequency === frequencyFilter;
      
      return matchesSearch && matchesStatus && matchesType && matchesZone && matchesFrequency;
    });
  }, [checklists, searchTerm, statusFilter, typeFilter, zoneFilter, frequencyFilter]);

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'active': return 'default';
      case 'inactive': return 'secondary';
      default: return 'outline';
    }
  };

  const getTypeBadgeVariant = (type: string) => {
    switch (type) {
      case 'safety': return 'destructive';
      case 'maintenance': return 'default';
      case 'quality': return 'secondary';
      case 'inspection': return 'outline';
      default: return 'outline';
    }
  };

  const getFrequencyBadgeVariant = (frequency: string) => {
    switch (frequency) {
      case 'daily': return 'default';
      case 'weekly': return 'secondary';
      case 'monthly': return 'outline';
      default: return 'outline';
    }
  };

  if (!user || user.role !== 'manager') {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <ClipboardList className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Access denied. Manager privileges required.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading checklists...</p>
          <p className="text-sm text-muted-foreground mt-2">This may take a moment</p>
        </div>
      </div>
    );
  }

  if (!user?.plant_id) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <ClipboardList className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">Plant Assignment Required</h3>
          <p className="text-muted-foreground">
            Your account needs to be assigned to a plant to view checklists.
          </p>
          <p className="text-sm text-muted-foreground mt-2">
            Please contact an administrator to assign you to a plant.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            Plant Checklists - {user?.plant}
          </h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            View and manage all checklists across your plant
          </p>
        </div>
        <Button 
          variant="outline" 
          className="rounded-xl w-full sm:w-auto"
          onClick={() => navigate('/manager-dashboard')}
        >
          <Factory className="mr-2 h-4 w-4" />
          Back to Dashboard
        </Button>
      </div>

      {/* Filters */}
      <Card className="rounded-2xl">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="rounded-xl w-full sm:min-w-[120px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>

            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="rounded-xl w-full sm:min-w-[140px]">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="safety">Safety</SelectItem>
                <SelectItem value="maintenance">Maintenance</SelectItem>
                <SelectItem value="quality">Quality</SelectItem>
                <SelectItem value="inspection">Inspection</SelectItem>
              </SelectContent>
            </Select>

            <Select value={zoneFilter} onValueChange={setZoneFilter}>
              <SelectTrigger className="rounded-xl w-full sm:min-w-[140px]">
                <SelectValue placeholder="Filter by Zone" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Zones</SelectItem>
                <SelectItem value="plant_wide">Plant-wide Only</SelectItem>
                {zones.map(zone => (
                  <SelectItem key={zone.id} value={zone.id}>
                    {zone.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={frequencyFilter} onValueChange={setFrequencyFilter}>
              <SelectTrigger className="rounded-xl w-full sm:min-w-[120px]">
                <SelectValue placeholder="Frequency" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Frequencies</SelectItem>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>

            <div className="w-full sm:ml-auto sm:relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Search checklists..." 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
                className="pl-9 rounded-xl w-full sm:w-[260px]" 
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Statistics Cards */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="rounded-2xl">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Checklists</p>
                <p className="text-2xl font-bold">{checklists.length}</p>
              </div>
              <ClipboardList className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active Checklists</p>
                <p className="text-2xl font-bold text-green-600">
                  {checklists.filter(c => c.status === 'active').length}
                </p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>


        <Card className="rounded-2xl">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Assignments</p>
                <p className="text-2xl font-bold text-orange-600">
                  {checklists.reduce((sum, c) => sum + c.total_assignments, 0)}
                </p>
              </div>
              <Users className="h-8 w-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Checklists Grid */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
        {filteredChecklists.map((checklist) => (
          <Card key={checklist.id} className="rounded-2xl hover:shadow-lg transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <CardTitle className="text-lg line-clamp-2">{checklist.name}</CardTitle>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Factory className="h-4 w-4" />
                    <span>{checklist.plant_name}</span>
                  </div>
                </div>
                <Badge variant={getStatusBadgeVariant(checklist.status)}>
                  {checklist.status}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Zone Information */}
              <div className="flex items-center gap-2 text-sm">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Scope:</span>
                <Badge variant={checklist.zone_id ? "outline" : "default"}>
                  {checklist.zone_name}
                </Badge>
              </div>

              {/* Type and Frequency */}
              <div className="flex items-center gap-2">
                <Badge variant={getTypeBadgeVariant(checklist.type)}>
                  {checklist.type}
                </Badge>
                <Badge variant={getFrequencyBadgeVariant(checklist.frequency)}>
                  {checklist.frequency}
                </Badge>
              </div>

              {/* Questions Count */}
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">General Questions:</span>
                  <span className="font-medium">{checklist.general_questions.length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Equipment Questions:</span>
                  <span className="font-medium">
                    {(() => {
                      const equipmentQuestions = checklist.equipment_questions || [];
                      if (equipmentQuestions.length === 0) return '0';
                      
                      const isSharedMode = equipmentQuestions.every((q: any) => q.equipment === 'SHARED');
                      if (isSharedMode) {
                        return `${equipmentQuestions.length} per Equipment`;
                      } else {
                        const uniqueEquipmentNames = [...new Set(equipmentQuestions.map((q: any) => q.equipment))];
                        const questionsPerEquipment = equipmentQuestions.length / uniqueEquipmentNames.length;
                        return `${Math.round(questionsPerEquipment)} per Equipment`;
                      }
                    })()}
                  </span>
                </div>
              </div>

              {/* Assignment Statistics */}
              {checklist.total_assignments > 0 && (
                <div className="space-y-2 p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Total Assignments:</span>
                    <span className="font-medium">{checklist.total_assignments}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Completed:</span>
                    <span className="font-medium text-green-600">{checklist.completed_assignments}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Pending:</span>
                    <span className="font-medium text-orange-600">{checklist.pending_assignments}</span>
                  </div>
                </div>
              )}

              {/* Created By */}
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Users className="h-3 w-3" />
                <span>Created by: {checklist.created_by_name}</span>
              </div>

              {/* Created Date */}
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Calendar className="h-3 w-3" />
                <span>{new Date(checklist.created_at).toLocaleDateString()}</span>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="rounded-xl flex-1"
                  onClick={() => navigate(`/checklists/${checklist.id}/view`)}
                >
                  <Eye className="mr-2 h-4 w-4" />
                  View
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Empty State */}
      {filteredChecklists.length === 0 && !loading && (
        <Card className="rounded-2xl">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <ClipboardList className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Checklists Found</h3>
            <p className="text-muted-foreground text-center max-w-md">
              {searchTerm || statusFilter !== 'all' || typeFilter !== 'all' || zoneFilter !== 'all' || frequencyFilter !== 'all'
                ? 'No checklists match your current filters. Try adjusting your search criteria.'
                : 'No checklists have been created in your plant yet. Contact an administrator to create checklists.'}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
