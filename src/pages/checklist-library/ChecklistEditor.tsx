import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChevronLeft, ChevronDown, ChevronUp, Save, Plus, Calendar, Clock } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { Switch } from '@/components/ui/switch';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { logChecklistActivity } from '@/utils/activityLogger';

interface Plant { id: string; name: string; }
interface Zone { id: string; name: string; plant_id: string; }
interface Area { id: string; name: string; zone_id: string; }
interface Equipment { id: string; name: string; plant_id: string; zone_id: string | null }

interface GeneralCheckpoint { id: string; title: string; description?: string; type: 'toggle' | 'text'; options?: string[] }
interface EquipmentCheckpoint { id: string; equipment: string; parameter: string; type: 'numeric' | 'select'; unit?: string; options?: string[]; minValue?: number; maxValue?: number }

const DEFAULT_EQUIPMENT_PARAMETERS: Array<{ parameter: string; type: 'numeric' | 'select'; unit?: string }> = [
  { parameter: 'Level', type: 'numeric' },
  { parameter: 'Pressure', type: 'numeric' },
  { parameter: 'Temperature', type: 'numeric' },
  { parameter: 'Leaks', type: 'select' },
  { parameter: 'Noise & Vibration', type: 'select' },
  { parameter: 'Alarm', type: 'select' },
  { parameter: 'Control Panel', type: 'select' },
  { parameter: 'Running', type: 'select' },
  { parameter: 'Suction Pressure', type: 'numeric' },
  { parameter: 'Discharge Pressure', type: 'numeric' },
  { parameter: 'Meter', type: 'select' },
  { parameter: 'Lubrication', type: 'select' },
  { parameter: 'Bearing', type: 'select' },
];

const PARAMETER_OPTIONS = [
  'Level', 'Pressure', 'Temperature', 'Leaks', 'Noise & Vibration',
  'Alarm', 'Control Panel', 'Running', 'Suction Pressure', 'Discharge Pressure',
  'Meter', 'Lubrication', 'Bearing'
];

const UNIT_OPTIONS = ['-', 'bar', 'psi', 'kPa', '°C', '°F', 'L', 'm³', 'A', 'V', 'kW'];

export const ChecklistEditor = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams();

  const [plants, setPlants] = useState<Plant[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [equipments, setEquipments] = useState<Equipment[]>([]);

  const [saving, setSaving] = useState(false);

  const [details, setDetails] = useState({
    name: '',
    type: 'safety',
    frequency: 'weekly',
    schedule: 'Mon 8am',
    plant_id: '',
    zone_id: '',
    area_id: '',
    scheduled_date: null as Date | null,
    scheduled_time: '',
  });

  const [general, setGeneral] = useState<GeneralCheckpoint[]>([]);
  const [equipment, setEquipment] = useState<EquipmentCheckpoint[]>([]);

  const [expandGeneral, setExpandGeneral] = useState(true);
  const [expandEquipment, setExpandEquipment] = useState(true);

  const [selectedEquipmentIds, setSelectedEquipmentIds] = useState<string[]>([]);
  const [useSharedChecklist, setUseSharedChecklist] = useState(true);
  const [customEquipment, setCustomEquipment] = useState('');
  const [customParameter, setCustomParameter] = useState('');
  const [customUnit, setCustomUnit] = useState('');

  useEffect(() => {
    const loadRefs = async () => {
      const { data: p } = await supabase.from('plants').select('id, name').order('name');
      const { data: z } = await supabase.from('zones').select('id, name, plant_id').order('name');
      setPlants(p || []);
      setZones(z || []);
    };
    loadRefs();
  }, []);

  // Load areas when zone changes
  useEffect(() => {
    const loadAreas = async () => {
      if (!details.zone_id || details.zone_id === 'ALL_ZONES') {
        setAreas([]);
        return;
      }
      const { data: a } = await supabase
        .from('areas')
        .select('id, name, zone_id')
        .eq('zone_id', details.zone_id)
        .order('name');
      setAreas(a || []);
    };
    loadAreas();
  }, [details.zone_id]);

  // Load equipment inventory filtered by plant/zone
  useEffect(() => {
    const loadEquip = async () => {
      if (!details.plant_id) { setEquipments([]); return; }

      try {
        // 1) Determine relevant zone ids
        let zoneIds: string[] = [];
        if (details.zone_id && details.zone_id !== 'ALL_ZONES') {
          zoneIds = [details.zone_id];
        } else {
          const { data: zonesForPlant } = await supabase
            .from('zones')
            .select('id')
            .eq('plant_id', details.plant_id);
          zoneIds = (zonesForPlant || []).map((z: any) => z.id);
        }
        if (zoneIds.length === 0) { setEquipments([]); return; }

        // 2) Get area ids within those zones
        const { data: areasForZones } = await supabase
          .from('areas')
          .select('id, zone_id')
          .in('zone_id', zoneIds);
        const areaIds = (areasForZones || []).map((a: any) => a.id);
        if (areaIds.length === 0) { setEquipments([]); return; }

        // 3) Load equipment for those areas
        const { data: equipRows } = await supabase
          .from('equipment')
          .select('id, name, area_id')
          .in('area_id', areaIds)
          .order('name');
        setEquipments((equipRows || []).map((e: any) => ({ id: e.id, name: e.name, plant_id: details.plant_id, zone_id: details.zone_id || null })));
      } catch (e) {
        console.error('Error loading equipment inventory:', e);
        setEquipments([]);
      }
    };
    loadEquip();
  }, [details.plant_id, details.zone_id]);

  useEffect(() => {
    if (!id) return;
    const loadChecklist = async () => {
      const { data, error } = await supabase
        .from('checklists')
        .select('*')
        .eq('id', id)
        .single();
      if (error) {
        toast({ title: 'Error', description: 'Failed to load checklist', variant: 'destructive' });
        return;
      }
      setDetails({
        name: data.name || '',
        type: data.type || 'safety',
        frequency: data.frequency || 'weekly',
        schedule: (data as any).schedule || 'Mon 8am',
        plant_id: data.plant_id || '',
        zone_id: data.zone_id || '',
        area_id: (data as any).area_id || '',
        scheduled_date: data.scheduled_date ? new Date(data.scheduled_date) : null,
        scheduled_time: data.scheduled_time || '',
      });
      setGeneral((data.general_questions as any[]) || []);
      setEquipment((data.equipment_questions as any[]) || []);
      // try to infer selected equipment names from equipment_questions
      const names = new Set<string>();
      ((data.equipment_questions as any[]) || []).forEach((eq: any) => names.add(eq.equipment));
      // map names to ids when inventory loads later
      setSelectedEquipmentIds([]); // will be reconciled by user
    };
    loadChecklist();
  }, [id]);

  const zonesForPlant = useMemo(() => zones.filter(z => z.plant_id === details.plant_id), [zones, details.plant_id]);
  const areasForZone = useMemo(() => areas, [areas]);
  const filteredEquipments = useMemo(() => equipments, [equipments]);

  const addGeneral = () => {
    setGeneral(prev => [...prev, { id: crypto.randomUUID(), title: '', description: '', type: 'toggle' }]);
  };

  const addTemplateForSelected = () => {
    // Generate equipment checkpoint rows based on selected equipment(s) and mode
    if (useSharedChecklist) {
      // One shared parameter list - show only once in editor
      const rows: EquipmentCheckpoint[] = DEFAULT_EQUIPMENT_PARAMETERS.map(p => ({
        id: crypto.randomUUID(),
        equipment: 'SHARED', // Special marker for shared checkpoints
        parameter: p.parameter,
        type: p.type,
        unit: p.unit || '',
      }));
      setEquipment(rows);
    } else {
      // Duplicate parameter list per selected equipment name
      const selected = filteredEquipments.filter(e => selectedEquipmentIds.includes(e.id));
      const rows: EquipmentCheckpoint[] = [];
      selected.forEach(e => {
        DEFAULT_EQUIPMENT_PARAMETERS.forEach(p => {
          rows.push({
            id: crypto.randomUUID(),
            equipment: e.name,
            parameter: p.parameter,
            type: p.type,
            unit: p.unit || '',
          });
        });
      });
      setEquipment(rows);
    }
  };

  const addManualEquipmentCheckpoint = () => {
    setEquipment(prev => [
      ...prev,
      { id: crypto.randomUUID(), equipment: useSharedChecklist ? 'ALL' : (filteredEquipments[0]?.name || ''), parameter: '', type: 'numeric', unit: '' }
    ]);
  };

  const addCustomEquipmentCheckpoint = () => {
    if (!customEquipment.trim()) return;
    setEquipment(prev => [
      ...prev,
      { id: crypto.randomUUID(), equipment: customEquipment, parameter: customParameter || 'Custom Parameter', type: 'numeric', unit: customUnit }
    ]);
    setCustomEquipment('');
    setCustomParameter('');
    setCustomUnit('');
  };

  const toggleSelected = (id: string) => {
    setSelectedEquipmentIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const save = async () => {
    if (!user) return;
    if (!details.name || !details.plant_id || !details.type) {
      toast({ title: 'Missing required fields', description: 'Name, Type and Plant are required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const scheduleString = details.scheduled_date 
        ? `${format(details.scheduled_date, 'MMM dd, yyyy')} - ${details.scheduled_time || '8am'}`
        : details.schedule;
      
      // Expand shared checkpoints for each selected equipment when saving
      let equipmentQuestions = equipment;
      if (useSharedChecklist) {
        const selectedEquipmentNames = filteredEquipments
          .filter(e => selectedEquipmentIds.includes(e.id))
          .map(e => e.name);
        
        equipmentQuestions = [];
        selectedEquipmentNames.forEach(equipmentName => {
          equipment.forEach(checkpoint => {
            if (checkpoint.equipment === 'SHARED') {
              equipmentQuestions.push({
                ...checkpoint,
                equipment: equipmentName,
                id: crypto.randomUUID() // Generate new ID for each equipment
              });
            } else {
              equipmentQuestions.push(checkpoint);
            }
          });
        });
      }

      const payload = {
        name: details.name,
        type: details.type,
        frequency: details.frequency,
        schedule: scheduleString,
        plant_id: details.plant_id,
        zone_id: (details.zone_id === 'ALL_ZONES' || !details.zone_id) ? null : details.zone_id,
        area_id: details.area_id || null,
        scheduled_date: details.scheduled_date ? details.scheduled_date.toISOString().split('T')[0] : null,
        scheduled_time: details.scheduled_time || null,
        status: 'active',
        general_questions: general as any,
        equipment_questions: equipmentQuestions as any,
      };
      if (id) {
        const { error } = await supabase.from('checklists').update(payload).eq('id', id);
        if (error) throw error;
        
        // Log activity for update
        await logChecklistActivity.updated(
          id,
          details.name,
          user.id,
          { name: details.name, type: details.type, frequency: details.frequency }
        );
      } else {
        const { data, error } = await supabase.from('checklists').insert([{ ...payload, created_by: user.id }]).select();
        if (error) throw error;
        
        // Log activity for creation
        if (data && data[0]) {
          await logChecklistActivity.created(
            data[0].id,
            details.name,
            user.id
          );
        }
      }
      toast({ title: 'Saved', description: 'Checklist saved successfully' });
      navigate('/checklist-library');
    } catch (e: any) {
      toast({ title: 'Error saving', description: e.message || 'Failed to save checklist', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  if (!user || user.role !== 'admin') return null;

  return (
    <div className="space-y-6 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{id ? 'Edit Checklist' : 'Create Checklist'}</h1>
          <p className="text-muted-foreground">Define checkpoints, general questions, and equipment checks</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="rounded-xl" onClick={() => navigate('/checklist-library')}>Discard Changes</Button>
          <Button className="rounded-xl" onClick={save} disabled={saving}><Save className="h-4 w-4 mr-2" />{saving ? 'Saving...' : 'Save Changes'}</Button>
        </div>
      </div>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle>General Details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-2 col-span-full">
  <Label>Checklist Name</Label>
  <Input
    placeholder="Enter checklist name"
    value={details.name}
    onChange={(e) => setDetails({ ...details, name: e.target.value })}
  />
</div>

          <div className="space-y-2">
            <Label>Frequency</Label>
            <Select value={details.frequency} onValueChange={(v) => setDetails({ ...details, frequency: v })}>
              <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
                <SelectItem value="once">Only Once</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Checklist Date & Time</Label>
            <div className="flex gap-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="flex-1 justify-start text-left font-normal">
                    <Calendar className="mr-2 h-4 w-4" />
                    {details.scheduled_date ? format(details.scheduled_date, "PPP") : "Pick date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <CalendarComponent
                    mode="single"
                    selected={details.scheduled_date || undefined}
                    onSelect={(date) => setDetails({ ...details, scheduled_date: date || null })}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              <Input 
                type="time" 
                value={details.scheduled_time} 
                onChange={(e) => setDetails({ ...details, scheduled_time: e.target.value })}
                className="w-32"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle>Applies to</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-2">
            <Label>Plant</Label>
            <Select value={details.plant_id} onValueChange={(v) => setDetails({ ...details, plant_id: v, zone_id: '', area_id: '' })}>
              <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select plant" /></SelectTrigger>
              <SelectContent>
                {plants.map(p => (<SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Zone</Label>
            <Select value={details.zone_id} onValueChange={(v) => setDetails({ ...details, zone_id: v, area_id: '' })} disabled={!details.plant_id}>
              <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select zone" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL_ZONES">All Zones</SelectItem>
                {zonesForPlant.map(z => (<SelectItem key={z.id} value={z.id}>{z.name}</SelectItem>))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Area</Label>
            <Select value={details.area_id} onValueChange={(v) => setDetails({ ...details, area_id: v })} disabled={!details.zone_id || details.zone_id === 'ALL_ZONES'}>
              <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select area" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL_AREAS">All Areas</SelectItem>
                {areasForZone.map(a => (<SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>



      <Card className="rounded-2xl">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>General Checkpoints</CardTitle>
            <Button variant="ghost" onClick={() => setExpandGeneral(v => !v)} className="rounded-xl">
              {expandGeneral ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </Button>
          </div>
        </CardHeader>
        {expandGeneral && (
          <CardContent className="space-y-3">
            {general.length === 0 && (
              <div className="text-sm text-muted-foreground">No checkpoints yet.</div>
            )}
            {general.map((g, idx) => (
              <div key={g.id} className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 p-3 border rounded-xl">
                <div className="sm:col-span-2 lg:col-span-3">
                  <Label>Title</Label>
                  <Input value={g.title} onChange={(e) => setGeneral(prev => prev.map((x, i) => i === idx ? { ...x, title: e.target.value } : x))} />
                </div>
                <div className="sm:col-span-2 lg:col-span-5">
                  <Label>Description</Label>
                  <Textarea value={g.description || ''} onChange={(e) => setGeneral(prev => prev.map((x, i) => i === idx ? { ...x, description: e.target.value } : x))} />
                </div>
                <div className="sm:col-span-1 lg:col-span-2">
                  <Label>Type</Label>
                  <Select value={g.type} onValueChange={(v: any) => setGeneral(prev => prev.map((x, i) => i === idx ? { ...x, type: v } : x))}>
                    <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="toggle">Toggle</SelectItem>
                      <SelectItem value="text">Text</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="sm:col-span-1 lg:col-span-2 flex items-end justify-end">
                  <Button variant="outline" onClick={() => setGeneral(prev => prev.filter((_, i) => i !== idx))} className="rounded-xl">Delete</Button>
                </div>
              </div>
            ))}
            <Button onClick={addGeneral} className="rounded-xl"><Plus className="h-4 w-4 mr-2" />Add another Checkpoint</Button>
          </CardContent>
        )}
      </Card>

      <Card className="rounded-2xl">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Equipment</CardTitle>
          </div>
          <CardDescription>Select equipment from inventory. Filtered by Plant and Zone.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {filteredEquipments.length === 0 && (<div className="text-sm text-muted-foreground">No equipment found for this selection.</div>)}
            {filteredEquipments.map(eq => (
              <Button key={eq.id} type="button" variant={selectedEquipmentIds.includes(eq.id) ? 'default' : 'outline'} className="rounded-xl" onClick={() => toggleSelected(eq.id)}>
                {eq.name}
              </Button>
            ))}
          </div>
          
          {/* Custom Equipment Section */}
          <div className="border-t pt-4">
            <Label className="text-sm font-medium mb-2 block">Add Custom Equipment</Label>
            <div className="grid gap-2 grid-cols-1 sm:grid-cols-4">
              <Input 
                placeholder="Equipment name" 
                value={customEquipment} 
                onChange={(e) => setCustomEquipment(e.target.value)}
                className="sm:col-span-2"
              />
              <Input 
                placeholder="Parameter" 
                value={customParameter} 
                onChange={(e) => setCustomParameter(e.target.value)}
                className="sm:col-span-1"
              />
              <div className="flex gap-2">
                <Input 
                  placeholder="Unit" 
                  value={customUnit} 
                  onChange={(e) => setCustomUnit(e.target.value)}
                  className="flex-1"
                />
                <Button onClick={addCustomEquipmentCheckpoint} disabled={!customEquipment.trim()} className="rounded-xl">
                  <Plus className="h-4 w-4 mr-2" /> Add
                </Button>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <Switch id="shared" checked={useSharedChecklist} onCheckedChange={setUseSharedChecklist} />
            <Label htmlFor="shared">Use one shared set of checkpoints for all selected equipment</Label>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button type="button" onClick={addTemplateForSelected} className="rounded-xl">
              <Plus className="h-4 w-4 mr-2" /> Add default checkpoints
            </Button>
            <Button type="button" variant="outline" onClick={addManualEquipmentCheckpoint} className="rounded-xl">
              <Plus className="h-4 w-4 mr-2" /> Add checkpoint
            </Button>
          </div>
        </CardContent>
      </Card>


      <Card className="rounded-2xl">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Equipment Checkpoints</CardTitle>
            <Button variant="ghost" onClick={() => setExpandEquipment(v => !v)} className="rounded-xl">
              {expandEquipment ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </Button>
          </div>
          <CardDescription>Manage parameter checks per equipment or shared.</CardDescription>
        </CardHeader>
        {expandEquipment && (
          <CardContent className="space-y-3">
            {equipment.length === 0 && (
              <div className="text-sm text-muted-foreground">No equipment checkpoints yet. Use "Add default checkpoints" above or add manually.</div>
            )}
            {equipment.map((eItem, idx) => (
              <div key={eItem.id} className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 p-3 border rounded-xl">
                <div className="sm:col-span-1 lg:col-span-3">
                  <Label>Equipment</Label>
                  {useSharedChecklist ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-1">
                        {selectedEquipmentIds.map(id => {
                          const eq = filteredEquipments.find(e => e.id === id);
                          return eq ? (
                            <span key={id} className="px-2 py-1 bg-primary/10 text-primary text-xs rounded-full">
                              {eq.name}
                            </span>
                          ) : null;
                        })}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Shared parameters for all selected equipment
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Select value={eItem.equipment} onValueChange={(v) => {
                        setEquipment(prev => prev.map((x, i) => i === idx ? { ...x, equipment: v } : x));
                      }}>
                        <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select equipment" /></SelectTrigger>
                        <SelectContent>
                          {filteredEquipments.map(eq => (
                            <SelectItem key={eq.id} value={eq.name}>{eq.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
                <div className="sm:col-span-1 lg:col-span-3">
                  <Label>Parameter</Label>
                  <Input 
                    placeholder="e.g., Pressure" 
                    value={eItem.parameter} 
                    onChange={(e) => setEquipment(prev => prev.map((x, i) => i === idx ? { ...x, parameter: e.target.value } : x))} 
                  />
                </div>
                <div className="sm:col-span-1 lg:col-span-2">
                  <Label>Units</Label>
                  <Select value={eItem.unit || ''} onValueChange={(v) => {
                    setEquipment(prev => prev.map((x, i) => i === idx ? { ...x, unit: v === '-' ? '' : v } : x));
                  }}>
                    <SelectTrigger className="rounded-xl"><SelectValue placeholder="Units" /></SelectTrigger>
                    <SelectContent>
                      {UNIT_OPTIONS.map(u => (<SelectItem key={u} value={u}>{u}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="sm:col-span-1 lg:col-span-2 flex items-end justify-end">
                  <Button variant="outline" onClick={() => setEquipment(prev => prev.filter((_, i) => i !== idx))} className="rounded-xl">Delete</Button>
                </div>
                {eItem.type === 'numeric' && (
                  <div className="sm:col-span-2 lg:col-span-12 grid grid-cols-2 gap-3">
                    <div>
                      <Label>Min</Label>
                      <Input type="number" value={eItem.minValue ?? ''} onChange={(e) => setEquipment(prev => prev.map((x, i) => i === idx ? { ...x, minValue: e.target.value ? Number(e.target.value) : undefined } : x))} />
                    </div>
                    <div>
                      <Label>Max</Label>
                      <Input type="number" value={eItem.maxValue ?? ''} onChange={(e) => setEquipment(prev => prev.map((x, i) => i === idx ? { ...x, maxValue: e.target.value ? Number(e.target.value) : undefined } : x))} />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        )}
      </Card>
    </div>
  );
};
