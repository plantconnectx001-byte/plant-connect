import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { 
  ClipboardList, 
  Plus, 
  Edit, 
  Trash2, 
  Copy, 
  Search, 
  Filter,
  Calendar,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';

interface Checklist {
  id: string;
  name: string;
  type: string;
  plant_name: string;
  zone_name: string;
  frequency: string;
  status: string;
  general_questions: any[];
  equipment_questions: any[];
  created_at: string;
  created_by_name: string;
}

interface Plant {
  id: string;
  name: string;
}

interface Zone {
  id: string;
  name: string;
  plant_id: string;
  plant_name: string;
}

export const ChecklistLibrary = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [checklists, setChecklists] = useState<Checklist[]>([]);
  const [plants, setPlants] = useState<Plant[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddChecklistOpen, setIsAddChecklistOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [plantFilter, setPlantFilter] = useState('all');
  const [zoneFilter, setZoneFilter] = useState('all');
  const [newChecklist, setNewChecklist] = useState({
    name: '',
    type: 'safety',
    plant_id: '',
    zone_id: '',
    frequency: 'daily',
    status: 'active',
    general_questions: [],
    equipment_questions: []
  });

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    try {
      const { data: checklistsData } = await supabase
        .from('checklists')
        .select(`*, plants(name), zones(name)`) 
        .order('created_at', { ascending: false });

      const { data: plantsData } = await supabase
        .from('plants')
        .select('id, name')
        .order('name');

      const { data: zonesData } = await supabase
        .from('zones')
        .select(`id, name, plant_id, plants(name)`) 
        .order('name');

      setChecklists(checklistsData?.map((c: any) => ({
        ...c,
        plant_name: c.plants?.name || 'Unknown',
        zone_name: c.zones?.name || 'All Zones',
        created_by_name: 'Unknown'
      })) || []);

      setPlants(plantsData || []);
      setZones(zonesData?.map((z: any) => ({ ...z, plant_name: z.plants?.name || 'Unknown' })) || []);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const createChecklist = async () => {
    try {
      const zoneIdToInsert = newChecklist.zone_id === 'ALL_ZONES' ? null : newChecklist.zone_id || null;
      const { error } = await supabase
        .from('checklists')
        .insert([{ ...newChecklist, zone_id: zoneIdToInsert, created_by: user?.id }]);
      if (error) throw error;
      toast({ title: 'Checklist created', description: 'New checklist has been created successfully' });
      setIsAddChecklistOpen(false);
      setNewChecklist({ name: '', type: 'safety', plant_id: '', zone_id: '', frequency: 'daily', status: 'active', general_questions: [], equipment_questions: [] });
      fetchData();
    } catch (error: any) {
      toast({ title: 'Error creating checklist', description: error.message, variant: 'destructive' });
    }
  };

  const updateChecklistStatus = async (checklistId: string, status: string) => {
    try {
      const { error } = await supabase.from('checklists').update({ status }).eq('id', checklistId);
      if (error) throw error;
      toast({ title: 'Checklist updated', description: `Checklist status changed to ${status}` });
      fetchData();
    } catch (error) {
      console.error('Error updating checklist:', error);
      toast({ title: 'Error updating checklist', description: 'Failed to update checklist status', variant: 'destructive' });
    }
  };

  const duplicateChecklist = async (checklist: Checklist) => {
    try {
      const { error } = await supabase
        .from('checklists')
        .insert([{ name: `${checklist.name} (Copy)`, type: checklist.type, plant_id: (checklist as any).plant_id, zone_id: (checklist as any).zone_id, frequency: checklist.frequency, status: 'active', general_questions: checklist.general_questions, equipment_questions: checklist.equipment_questions, created_by: user?.id }]);
      if (error) throw error;
      toast({ title: 'Checklist duplicated', description: 'Checklist has been duplicated successfully' });
      fetchData();
    } catch (error: any) {
      toast({ title: 'Error duplicating checklist', description: error.message, variant: 'destructive' });
    }
  };

  const deleteChecklist = async (checklistId: string) => {
    if (!confirm('Are you sure you want to delete this checklist?')) return;
    try {
      const { error } = await supabase.from('checklists').delete().eq('id', checklistId);
      if (error) throw error;
      toast({ title: 'Checklist deleted', description: 'Checklist has been deleted successfully' });
      fetchData();
    } catch (error: any) {
      toast({ title: 'Error deleting checklist', description: error.message, variant: 'destructive' });
    }
  };

  const filteredChecklists = useMemo(() => {
    return checklists.filter((c) => {
      const matchesSearch = `${c.name} ${c.plant_name} ${c.zone_name}`.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
      const matchesType = typeFilter === 'all' || c.type === typeFilter;
      const matchesPlant = plantFilter === 'all' || (c as any).plant_id === plantFilter;
      const matchesZone = zoneFilter === 'all' || (c as any).zone_id === zoneFilter || (zoneFilter === 'ALL_ZONES' && (c as any).zone_id == null);
      return matchesSearch && matchesStatus && matchesType && matchesPlant && matchesZone;
    });
  }, [checklists, searchTerm, statusFilter, typeFilter, plantFilter, zoneFilter]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <ClipboardList className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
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

  const zonesForPlant = zones.filter(z => z.plant_id === plantFilter || plantFilter === 'all');

  return (
    <div className="space-y-4 sm:space-y-6 p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Checklist Library</h1>
          <p className="text-muted-foreground text-sm sm:text-base">Browse and manage all checklist templates used across the plant</p>
        </div>
        <Button className="rounded-xl w-full sm:w-auto" onClick={() => navigate('/checklist-library/new')}>
          <Plus className="mr-2 h-4 w-4" />
          Create New Checklist
        </Button>
      </div>

      {/* Filters */}
      <Card className="rounded-2xl">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="rounded-xl w-full sm:min-w-[120px]"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
            <Select value={plantFilter} onValueChange={setPlantFilter}>
              <SelectTrigger className="rounded-xl w-full sm:min-w-[140px]"><SelectValue placeholder="Plant" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Plants</SelectItem>
                {plants.map(p => (<SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>))}
              </SelectContent>
            </Select>
            <Select value={zoneFilter} onValueChange={setZoneFilter}>
              <SelectTrigger className="rounded-xl w-full sm:min-w-[140px]"><SelectValue placeholder="Zone" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Zones</SelectItem>
                {zonesForPlant.map(z => (<SelectItem key={z.id} value={z.id}>{z.name}</SelectItem>))}
              </SelectContent>
            </Select>
            <div className="w-full sm:ml-auto sm:relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search by name" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9 rounded-xl w-full sm:w-[260px]" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Responsive Cards Grid */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
        {filteredChecklists.map((c) => (
          <Card key={c.id} className="rounded-2xl">
            <CardContent className="p-6 space-y-4">
              <div className="text-sm text-muted-foreground">Checklist Name</div>
              <div className="text-lg font-semibold">{c.name}</div>

              <div className="space-y-2 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-muted-foreground">Applies to</span>
                  <Badge variant="secondary">{c.plant_name}</Badge>
                  <Badge variant="secondary">{c.zone_name}</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-muted-foreground">Questions</span>
                  <Badge variant="secondary">{c.general_questions.length} General</Badge>
                  <Badge variant="secondary">{(() => {
                    // Calculate questions per equipment properly
                    const equipmentQuestions = c.equipment_questions || [];
                    if (equipmentQuestions.length === 0) return '0 per Equipment';
                    
                    // Check if using shared mode (all questions have equipment: 'SHARED')
                    const isSharedMode = equipmentQuestions.every((q: any) => q.equipment === 'SHARED');
                    
                    if (isSharedMode) {
                      // In shared mode, show total count as "per Equipment"
                      return `${equipmentQuestions.length} per Equipment`;
                    } else {
                      // In per-equipment mode, calculate unique questions per equipment
                      const uniqueEquipmentNames = [...new Set(equipmentQuestions.map((q: any) => q.equipment))];
                      const questionsPerEquipment = equipmentQuestions.length / uniqueEquipmentNames.length;
                      return `${Math.round(questionsPerEquipment)} per Equipment`;
                    }
                  })()}</Badge>
                </div>
              </div>

              <div className="flex  flex-wrap items-center gap-3 pt-2">
                <Button variant="outline" className="rounded-xl" onClick={() => navigate(`/checklist-library/${c.id}/edit`)}>Edit</Button>
                <Button variant="outline" className="rounded-xl" onClick={() => duplicateChecklist(c)}>Duplicate</Button>
                <Button variant="outline" className="rounded-xl" onClick={() => updateChecklistStatus(c.id, c.status === 'active' ? 'inactive' : 'active')}>{c.status === 'active' ? 'Deactivate' : 'Activate'}</Button>
                <Button variant="destructive" className="rounded-xl ml-auto" onClick={() => deleteChecklist(c.id)}>Delete</Button>
              </div>

              <div className="text-xs text-muted-foreground pt-1">Last Updated: {new Date(c.created_at).toLocaleDateString()}</div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};
