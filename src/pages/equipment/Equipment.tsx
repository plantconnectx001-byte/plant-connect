import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Wrench, Plus, Edit, Trash2, Search } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface Equipment {
  id: string;
  name: string;
  equipment_no: string;
  type: string;
  status: string;
  area_name: string;
  zone_name: string;
  plant_name: string;
  specifications: any;
  created_at: string;
}

interface Area {
  id: string;
  name: string;
  zone_id: string;
  zone_name: string;
  plant_name: string;
}

export const Equipment = () => {
  const { user } = useAuth();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [plants, setPlants] = useState<Array<{id: string, name: string}>>([]);
  const [zones, setZones] = useState<Array<{id: string, name: string, plant_id: string}>>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddEquipmentOpen, setIsAddEquipmentOpen] = useState(false);
  const [isEditEquipmentOpen, setIsEditEquipmentOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [newEquipment, setNewEquipment] = useState({
    name: '',
    equipment_no: '',
    type: '',
    plant_id: '',
    zone_id: '',
    area_id: '',
    status: 'active'
  });
  const [editEquipmentData, setEditEquipmentData] = useState({
    id: '',
    name: '',
    equipment_no: '',
    type: '',
    area_id: '',
    status: 'active',
    specifications: ''
  });

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    try {
      // Fetch equipment with area, zone, and plant names
      const { data: equipmentData } = await supabase
        .from('equipment')
        .select(`
          *,
          areas(name, zones(name, plants(name)))
        `)
        .order('equipment_no');

      // Fetch plants
      const { data: plantsData } = await supabase
        .from('plants')
        .select('id, name')
        .order('name');

      // Fetch zones
      const { data: zonesData } = await supabase
        .from('zones')
        .select('id, name, plant_id')
        .order('name');

      // Fetch areas for dropdown
      const { data: areasData } = await supabase
        .from('areas')
        .select(`
          id,
          name,
          zone_id,
          zones(name, plants(name))
        `)
        .order('name');

      setEquipment(equipmentData?.map(e => ({
        ...e,
        area_name: e.areas?.name || 'Unknown',
        zone_name: e.areas?.zones?.name || 'Unknown',
        plant_name: e.areas?.zones?.plants?.name || 'Unknown'
      })) || []);

      setPlants(plantsData || []);
      setZones(zonesData || []);
      setAreas(areasData?.map(a => ({
        id: a.id,
        name: a.name,
        zone_id: a.zone_id,
        zone_name: a.zones?.name || 'Unknown',
        plant_name: a.zones?.plants?.name || 'Unknown'
      })) || []);
    } catch (error) {
      console.error('Error fetching equipment:', error);
    } finally {
      setLoading(false);
    }
  };

  const createEquipment = async () => {
    try {
      const { error } = await supabase
        .from('equipment')
        .insert([{
          name: newEquipment.name,
          equipment_no: newEquipment.equipment_no,
          type: newEquipment.type,
          area_id: newEquipment.area_id,
          status: newEquipment.status
        }]);

      if (error) throw error;

      toast({
        title: 'Equipment created',
        description: 'New equipment has been created successfully',
      });

      setIsAddEquipmentOpen(false);
      setNewEquipment({
        name: '',
        equipment_no: '',
        type: '',
        plant_id: '',
        zone_id: '',
        area_id: '',
        status: 'active'
      });
      fetchData();
    } catch (error: any) {
      toast({
        title: 'Error creating equipment',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const updateEquipmentStatus = async (equipmentId: string, status: string) => {
    try {
      const { error } = await supabase
        .from('equipment')
        .update({ status })
        .eq('id', equipmentId);

      if (error) throw error;

      toast({
        title: 'Equipment updated',
        description: `Equipment status changed to ${status}`,
      });

      fetchData();
    } catch (error) {
      console.error('Error updating equipment:', error);
      toast({
        title: 'Error updating equipment',
        description: 'Failed to update equipment status',
        variant: 'destructive',
      });
    }
  };

  const editEquipment = (equipment: Equipment) => {
    setEditEquipmentData({
      id: equipment.id,
      name: equipment.name,
      equipment_no: equipment.equipment_no,
      type: equipment.type,
      area_id: equipment.area_id,
      status: equipment.status,
      specifications: equipment.specifications || ''
    });
    setIsEditEquipmentOpen(true);
  };

  const deleteEquipment = async (equipmentId: string) => {
    if (!confirm('Are you sure you want to delete this equipment? This action cannot be undone.')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('equipment')
        .delete()
        .eq('id', equipmentId);

      if (error) throw error;

      toast({
        title: 'Equipment deleted',
        description: 'Equipment has been successfully deleted',
      });

      fetchData();
    } catch (error) {
      console.error('Error deleting equipment:', error);
      toast({
        title: 'Error deleting equipment',
        description: 'Failed to delete equipment',
        variant: 'destructive',
      });
    }
  };

  const saveEquipmentEdit = async () => {
    try {
      const { error } = await supabase
        .from('equipment')
        .update({
          name: editEquipmentData.name,
          equipment_no: editEquipmentData.equipment_no,
          type: editEquipmentData.type,
          area_id: editEquipmentData.area_id,
          status: editEquipmentData.status,
          specifications: editEquipmentData.specifications ? JSON.parse(editEquipmentData.specifications) : null
        })
        .eq('id', editEquipmentData.id);

      if (error) throw error;

      toast({
        title: 'Equipment updated',
        description: 'Equipment has been successfully updated',
      });

      setIsEditEquipmentOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error updating equipment:', error);
      toast({
        title: 'Error updating equipment',
        description: 'Failed to update equipment',
        variant: 'destructive',
      });
    }
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'active':
        return 'default';
      case 'inactive':
        return 'secondary';
      case 'maintenance':
        return 'destructive';
      default:
        return 'outline';
    }
  };

  const filteredEquipment = equipment.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.equipment_no.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.type.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  if (!user || user.role !== 'admin') {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <Wrench className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Access denied. Admin privileges required.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Equipment Management</h1>
          <p className="text-muted-foreground">Manage equipment inventory and maintenance status</p>
        </div>
        <Dialog open={isAddEquipmentOpen} onOpenChange={setIsAddEquipmentOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Equipment
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Equipment</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="equipment-name">Equipment Name</Label>
                <Input
                  id="equipment-name"
                  value={newEquipment.name}
                  onChange={(e) => setNewEquipment(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Enter equipment name"
                />
              </div>
              <div>
                <Label htmlFor="equipment-no">Equipment Number</Label>
                <Input
                  id="equipment-no"
                  value={newEquipment.equipment_no}
                  onChange={(e) => setNewEquipment(prev => ({ ...prev, equipment_no: e.target.value }))}
                  placeholder="Enter equipment number"
                />
              </div>
              <div>
                <Label htmlFor="equipment-type">Type</Label>
                <Input
                  id="equipment-type"
                  value={newEquipment.type}
                  onChange={(e) => setNewEquipment(prev => ({ ...prev, type: e.target.value }))}
                  placeholder="Enter equipment type"
                />
              </div>
              <div>
                <Label htmlFor="equipment-plant">Plant</Label>
                <Select value={newEquipment.plant_id} onValueChange={(value) => {
                  setNewEquipment(prev => ({ ...prev, plant_id: value, zone_id: '', area_id: '' }));
                }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select plant" />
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
              <div>
                <Label htmlFor="equipment-zone">Zone</Label>
                <Select value={newEquipment.zone_id} onValueChange={(value) => {
                  setNewEquipment(prev => ({ ...prev, zone_id: value, area_id: '' }));
                }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select zone" />
                  </SelectTrigger>
                  <SelectContent>
                    {zones.filter(zone => zone.plant_id === newEquipment.plant_id).map((zone) => (
                      <SelectItem key={zone.id} value={zone.id}>
                        {zone.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="equipment-area">Area</Label>
                <Select value={newEquipment.area_id} onValueChange={(value) => setNewEquipment(prev => ({ ...prev, area_id: value }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select area" />
                  </SelectTrigger>
                  <SelectContent>
                    {areas.filter(area => area.zone_id === newEquipment.zone_id).map((area) => (
                      <SelectItem key={area.id} value={area.id}>
                        {area.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="equipment-status">Status</Label>
                <Select value={newEquipment.status} onValueChange={(value) => setNewEquipment(prev => ({ ...prev, status: value }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                    <SelectItem value="maintenance">Maintenance</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={createEquipment} className="w-full">
                Create Equipment
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wrench className="h-5 w-5" />
            Equipment Inventory
          </CardTitle>
          <div className="flex gap-4 mt-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search equipment..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="maintenance">Maintenance</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : filteredEquipment.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground">
              <Wrench className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p>No equipment found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-auto">Equipment No</TableHead>
                    <TableHead className="hidden md:table-cell w-auto">Name</TableHead>
                    <TableHead className="w-auto">Type</TableHead>
                    <TableHead className="w-auto">Status</TableHead>
                    <TableHead className="hidden lg:table-cell w-auto">Area</TableHead>
                    <TableHead className="hidden xl:table-cell w-auto">Zone</TableHead>
                    <TableHead className="hidden xl:table-cell w-auto">Plant</TableHead>
                    <TableHead className="hidden lg:table-cell w-auto">Created</TableHead>
                    <TableHead className="w-auto">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredEquipment.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">
                        <div className="space-y-1">
                          <div>{item.equipment_no}</div>
                          <div className="text-xs text-muted-foreground md:hidden">
                            {item.name}
                          </div>
                          <div className="text-xs text-muted-foreground lg:hidden">
                            {item.area_name}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">{item.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{item.type}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusBadgeVariant(item.status)}>
                          {item.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">{item.area_name}</TableCell>
                      <TableCell className="hidden xl:table-cell">{item.zone_name}</TableCell>
                      <TableCell className="hidden xl:table-cell">{item.plant_name}</TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {new Date(item.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Button size="sm" variant="outline" className="text-xs h-7" onClick={() => editEquipment(item)}>
                            <Edit className="h-3 w-3" />
                            <span className="hidden sm:inline ml-1">Edit</span>
                          </Button>
                          <Button size="sm" variant="outline" className="text-xs h-7 text-destructive hover:text-destructive" onClick={() => deleteEquipment(item.id)}>
                            <Trash2 className="h-3 w-3" />
                            <span className="hidden sm:inline ml-1">Delete</span>
                          </Button>
                          <Select value={item.status} onValueChange={(value) => updateEquipmentStatus(item.id, value)}>
                            <SelectTrigger className="w-20 h-7 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="active">Active</SelectItem>
                              <SelectItem value="inactive">Inactive</SelectItem>
                              <SelectItem value="maintenance">Maintenance</SelectItem>
                            </SelectContent>
                          </Select>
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

      {/* Edit Equipment Dialog */}
      <Dialog open={isEditEquipmentOpen} onOpenChange={setIsEditEquipmentOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Equipment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="edit-equipment-name">Equipment Name</Label>
              <Input
                id="edit-equipment-name"
                value={editEquipmentData.name}
                onChange={(e) => setEditEquipmentData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Enter equipment name"
              />
            </div>
            <div>
              <Label htmlFor="edit-equipment-no">Equipment Number</Label>
              <Input
                id="edit-equipment-no"
                value={editEquipmentData.equipment_no}
                onChange={(e) => setEditEquipmentData(prev => ({ ...prev, equipment_no: e.target.value }))}
                placeholder="Enter equipment number"
              />
            </div>
            <div>
              <Label htmlFor="edit-equipment-type">Equipment Type</Label>
              <Input
                id="edit-equipment-type"
                value={editEquipmentData.type}
                onChange={(e) => setEditEquipmentData(prev => ({ ...prev, type: e.target.value }))}
                placeholder="Enter equipment type"
              />
            </div>
            <div>
              <Label htmlFor="edit-equipment-area">Area</Label>
              <Select value={editEquipmentData.area_id} onValueChange={(value) => setEditEquipmentData(prev => ({ ...prev, area_id: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select area" />
                </SelectTrigger>
                <SelectContent>
                  {areas.map((area) => (
                    <SelectItem key={area.id} value={area.id}>
                      {area.name} ({area.zone_name} - {area.plant_name})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="edit-equipment-status">Status</Label>
              <Select value={editEquipmentData.status} onValueChange={(value) => setEditEquipmentData(prev => ({ ...prev, status: value }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="maintenance">Maintenance</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="edit-equipment-specs">Specifications (JSON)</Label>
              <Textarea
                id="edit-equipment-specs"
                value={editEquipmentData.specifications}
                onChange={(e) => setEditEquipmentData(prev => ({ ...prev, specifications: e.target.value }))}
                placeholder="Enter specifications as JSON"
                rows={3}
              />
            </div>
            <div className="flex gap-2 pt-4">
              <Button onClick={saveEquipmentEdit} className="flex-1">
                Save Changes
              </Button>
              <Button variant="outline" onClick={() => setIsEditEquipmentOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

