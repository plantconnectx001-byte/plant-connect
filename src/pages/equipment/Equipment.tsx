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
  zone_name: string;
  plant_name: string;
}

export const Equipment = () => {
  const { user } = useAuth();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddEquipmentOpen, setIsAddEquipmentOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [newEquipment, setNewEquipment] = useState({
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

      // Fetch areas for dropdown
      const { data: areasData } = await supabase
        .from('areas')
        .select(`
          id,
          name,
          zones(name, plants(name))
        `)
        .order('name');

      setEquipment(equipmentData?.map(e => ({
        ...e,
        area_name: e.areas?.name || 'Unknown',
        zone_name: e.areas?.zones?.name || 'Unknown',
        plant_name: e.areas?.zones?.plants?.name || 'Unknown'
      })) || []);

      setAreas(areasData?.map(a => ({
        id: a.id,
        name: a.name,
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
          ...newEquipment,
          specifications: newEquipment.specifications ? JSON.parse(newEquipment.specifications) : null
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
        area_id: '',
        status: 'active',
        specifications: ''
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
                <Label htmlFor="equipment-area">Area</Label>
                <Select value={newEquipment.area_id} onValueChange={(value) => setNewEquipment(prev => ({ ...prev, area_id: value }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select area" />
                  </SelectTrigger>
                  <SelectContent>
                    {areas.map((area) => (
                      <SelectItem key={area.id} value={area.id}>
                        {area.name} ({area.zone_name}, {area.plant_name})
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
              <div>
                <Label htmlFor="equipment-specs">Specifications (JSON)</Label>
                <Textarea
                  id="equipment-specs"
                  value={newEquipment.specifications}
                  onChange={(e) => setNewEquipment(prev => ({ ...prev, specifications: e.target.value }))}
                  placeholder='{"capacity": "1000L", "pressure": "10 bar"}'
                  rows={3}
                />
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
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Equipment No</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Area</TableHead>
                  <TableHead>Zone</TableHead>
                  <TableHead>Plant</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEquipment.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.equipment_no}</TableCell>
                    <TableCell>{item.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{item.type}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusBadgeVariant(item.status)}>
                        {item.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{item.area_name}</TableCell>
                    <TableCell>{item.zone_name}</TableCell>
                    <TableCell>{item.plant_name}</TableCell>
                    <TableCell>
                      {new Date(item.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline">
                          <Edit className="h-3 w-3 mr-1" />
                          Edit
                        </Button>
                        <Select value={item.status} onValueChange={(value) => updateEquipmentStatus(item.id, value)}>
                          <SelectTrigger className="w-24">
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
          )}
        </CardContent>
      </Card>
    </div>
  );
};

