import React, { useState, useEffect, useMemo } from 'react';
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
import { MapPin, Plus, Edit, Trash2, Building, Map, Search } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface Plant {
  id: string;
  name: string;
  code: string;
  location: string;
  created_at: string;
  zones_count?: number;
  areas_count?: number;
}

interface Zone {
  id: string;
  name: string;
  code: string;
  plant_name: string;
  created_at: string;
  areas_count?: number;
}

interface Area {
  id: string;
  name: string;
  code: string;
  zone_name: string;
  plant_name: string;
  created_at: string;
}

export const Locations = () => {
  const { user } = useAuth();
  const [plants, setPlants] = useState<Plant[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'plants' | 'zones' | 'areas'>('plants');
  const [isAddPlantOpen, setIsAddPlantOpen] = useState(false);
  const [isAddZoneOpen, setIsAddZoneOpen] = useState(false);
  const [isAddAreaOpen, setIsAddAreaOpen] = useState(false);
  const [newPlant, setNewPlant] = useState({ name: '', code: '', location: '' });
  const [newZone, setNewZone] = useState({ name: '', code: '', plant_id: '' });
  const [newArea, setNewArea] = useState({ name: '', code: '', zone_id: '' });

  const [searchPlants, setSearchPlants] = useState('');
  const [searchZones, setSearchZones] = useState('');
  const [searchAreas, setSearchAreas] = useState('');

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    try {
      // Plants: read precomputed counts directly
      const { data: plantsData } = await supabase
        .from('plants')
        .select('id, name, code, location, created_at, zones_count, areas_count')
        .order('name');

      // Zones: read precomputed area count and plant name
      const { data: zonesData } = await supabase
        .from('zones')
        .select(`id, name, code, created_at, areas_count, plants(name)`)  
        .order('name');

      // Areas with zone and plant names
      const { data: areasData } = await supabase
        .from('areas')
        .select(`id, name, code, created_at, zones(name, plants(name))`)
        .order('name');

      setPlants((plantsData || []) as any);

      setZones((zonesData || []).map((z: any) => ({
        id: z.id,
        name: z.name,
        code: z.code,
        created_at: z.created_at,
        plant_name: z.plants?.name || 'Unknown',
        areas_count: z.areas_count ?? 0,
      })));

      setAreas((areasData || []).map((a: any) => ({
        id: a.id,
        name: a.name,
        code: a.code,
        created_at: a.created_at,
        zone_name: a.zones?.name || 'Unknown',
        plant_name: a.zones?.plants?.name || 'Unknown'
      })));
    } catch (error) {
      console.error('Error fetching locations:', error);
    } finally {
      setLoading(false);
    }
  };

  const createPlant = async () => {
    try {
      const { error } = await supabase
        .from('plants')
        .insert([newPlant]);

      if (error) throw error;

      toast({
        title: 'Plant created',
        description: 'New plant has been created successfully',
      });

      setIsAddPlantOpen(false);
      setNewPlant({ name: '', code: '', location: '' });
      fetchData();
    } catch (error: any) {
      toast({
        title: 'Error creating plant',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const createZone = async () => {
    try {
      const { error } = await supabase
        .from('zones')
        .insert([newZone]);

      if (error) throw error;

      toast({
        title: 'Zone created',
        description: 'New zone has been created successfully',
      });

      setIsAddZoneOpen(false);
      setNewZone({ name: '', code: '', plant_id: '' });
      fetchData();
    } catch (error: any) {
      toast({
        title: 'Error creating zone',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const createArea = async () => {
    try {
      const { error } = await supabase
        .from('areas')
        .insert([newArea]);

      if (error) throw error;

      toast({
        title: 'Area created',
        description: 'New area has been created successfully',
      });

      setIsAddAreaOpen(false);
      setNewArea({ name: '', code: '', zone_id: '' });
      fetchData();
    } catch (error: any) {
      toast({
        title: 'Error creating area',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <MapPin className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Access denied. Admin privileges required.</p>
        </div>
      </div>
    );
  }

  const filteredPlants = useMemo(() => plants.filter(p => p.name.toLowerCase().includes(searchPlants.toLowerCase())), [plants, searchPlants]);
  const filteredZones = useMemo(() => zones.filter(z => `${z.name} ${z.plant_name}`.toLowerCase().includes(searchZones.toLowerCase())), [zones, searchZones]);
  const filteredAreas = useMemo(() => areas.filter(a => `${a.name} ${a.zone_name} ${a.plant_name}`.toLowerCase().includes(searchAreas.toLowerCase())), [areas, searchAreas]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Location Management</h1>
          <p className="text-muted-foreground">Manage plants, zones, and areas</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex space-x-1 bg-muted p-1 rounded-xl w-fit">
        <Button
          variant={activeTab === 'plants' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('plants')}
          className="flex items-center gap-2 rounded-lg"
        >
          <Building className="h-4 w-4" />
          Plants
        </Button>
        <Button
          variant={activeTab === 'zones' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('zones')}
          className="flex items-center gap-2 rounded-lg"
        >
          <Map className="h-4 w-4" />
          Zones
        </Button>
        <Button
          variant={activeTab === 'areas' ? 'default' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('areas')}
          className="flex items-center gap-2 rounded-lg"
        >
          <MapPin className="h-4 w-4" />
          Areas
        </Button>
      </div>

      {/* Plants Tab */}
      {activeTab === 'plants' && (
        <Card className="rounded-2xl">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Building className="h-5 w-5" />
                Plants
              </CardTitle>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="Search" className="pl-9 rounded-xl" value={searchPlants} onChange={(e) => setSearchPlants(e.target.value)} />
                </div>
                <Dialog open={isAddPlantOpen} onOpenChange={setIsAddPlantOpen}>
                  <DialogTrigger asChild>
                    <Button className="rounded-xl">
                      <Plus className="mr-2 h-4 w-4" />
                      Add Plant
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create New Plant</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="plant-name">Plant Name</Label>
                        <Input
                          id="plant-name"
                          value={newPlant.name}
                          onChange={(e) => setNewPlant(prev => ({ ...prev, name: e.target.value }))}
                          placeholder="Enter plant name"
                        />
                      </div>
                      <div>
                        <Label htmlFor="plant-code">Plant Code</Label>
                        <Input
                          id="plant-code"
                          value={newPlant.code}
                          onChange={(e) => setNewPlant(prev => ({ ...prev, code: e.target.value }))}
                          placeholder="Enter plant code"
                        />
                      </div>
                      <div>
                        <Label htmlFor="plant-location">Location</Label>
                        <Input
                          id="plant-location"
                          value={newPlant.location}
                          onChange={(e) => setNewPlant(prev => ({ ...prev, location: e.target.value }))}
                          placeholder="Enter location"
                        />
                      </div>
                      <Button onClick={createPlant} className="w-full">
                        Create Plant
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center p-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Zones</TableHead>
                    <TableHead>Areas</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPlants.map((plant) => (
                    <TableRow key={plant.id}>
                      <TableCell className="font-medium">{plant.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{plant.code}</Badge>
                      </TableCell>
                      <TableCell>{plant.location}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{plant.zones_count ?? 0}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{plant.areas_count ?? 0}</Badge>
                      </TableCell>
                      <TableCell>
                        {new Date(plant.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline">
                            <Edit className="h-3 w-3 mr-1" />
                            Edit
                          </Button>
                          <Button size="sm" variant="outline">
                            <Trash2 className="h-3 w-3 mr-1" />
                            Delete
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
      )}

      {/* Zones Tab */}
      {activeTab === 'zones' && (
        <Card className="rounded-2xl">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Map className="h-5 w-5" />
                Zones
              </CardTitle>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="Search" className="pl-9 rounded-xl" value={searchZones} onChange={(e) => setSearchZones(e.target.value)} />
                </div>
                <Dialog open={isAddZoneOpen} onOpenChange={setIsAddZoneOpen}>
                  <DialogTrigger asChild>
                    <Button className="rounded-xl">
                      <Plus className="mr-2 h-4 w-4" />
                      Add Zone
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create New Zone</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="zone-name">Zone Name</Label>
                        <Input
                          id="zone-name"
                          value={newZone.name}
                          onChange={(e) => setNewZone(prev => ({ ...prev, name: e.target.value }))}
                          placeholder="Enter zone name"
                        />
                      </div>
                      <div>
                        <Label htmlFor="zone-code">Zone Code</Label>
                        <Input
                          id="zone-code"
                          value={newZone.code}
                          onChange={(e) => setNewZone(prev => ({ ...prev, code: e.target.value }))}
                          placeholder="Enter zone code"
                        />
                      </div>
                      <div>
                        <Label htmlFor="zone-plant">Plant</Label>
                        <Select value={newZone.plant_id} onValueChange={(value) => setNewZone(prev => ({ ...prev, plant_id: value }))}>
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
                      <Button onClick={createZone} className="w-full">
                        Create Zone
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Plant</TableHead>
                  <TableHead>Areas</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredZones.map((zone) => (
                  <TableRow key={zone.id}>
                    <TableCell className="font-medium">{zone.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{zone.code}</Badge>
                    </TableCell>
                    <TableCell>{zone.plant_name}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{zone.areas_count ?? 0}</Badge>
                    </TableCell>
                    <TableCell>
                      {new Date(zone.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline">
                          <Edit className="h-3 w-3 mr-1" />
                          Edit
                        </Button>
                        <Button size="sm" variant="outline">
                          <Trash2 className="h-3 w-3 mr-1" />
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Areas Tab */}
      {activeTab === 'areas' && (
        <Card className="rounded-2xl">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                Areas
              </CardTitle>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="Search" className="pl-9 rounded-xl" value={searchAreas} onChange={(e) => setSearchAreas(e.target.value)} />
                </div>
                <Dialog open={isAddAreaOpen} onOpenChange={setIsAddAreaOpen}>
                  <DialogTrigger asChild>
                    <Button className="rounded-xl">
                      <Plus className="mr-2 h-4 w-4" />
                      Add Area
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create New Area</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="area-name">Area Name</Label>
                        <Input
                          id="area-name"
                          value={newArea.name}
                          onChange={(e) => setNewArea(prev => ({ ...prev, name: e.target.value }))}
                          placeholder="Enter area name"
                        />
                      </div>
                      <div>
                        <Label htmlFor="area-code">Area Code</Label>
                        <Input
                          id="area-code"
                          value={newArea.code}
                          onChange={(e) => setNewArea(prev => ({ ...prev, code: e.target.value }))}
                          placeholder="Enter area code"
                        />
                      </div>
                      <div>
                        <Label htmlFor="area-zone">Zone</Label>
                        <Select value={newArea.zone_id} onValueChange={(value) => setNewArea(prev => ({ ...prev, zone_id: value }))}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select zone" />
                          </SelectTrigger>
                          <SelectContent>
                            {zones.map((zone) => (
                              <SelectItem key={zone.id} value={zone.id}>
                                {zone.name} ({zone.plant_name})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <Button onClick={createArea} className="w-full">
                        Create Area
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Zone</TableHead>
                  <TableHead>Plant</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAreas.map((area) => (
                  <TableRow key={area.id}>
                    <TableCell className="font-medium">{area.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{area.code}</Badge>
                    </TableCell>
                    <TableCell>{area.zone_name}</TableCell>
                    <TableCell>{area.plant_name}</TableCell>
                    <TableCell>
                      {new Date(area.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline">
                          <Edit className="h-3 w-3 mr-1" />
                          Edit
                        </Button>
                        <Button size="sm" variant="outline">
                          <Trash2 className="h-3 w-3 mr-1" />
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

