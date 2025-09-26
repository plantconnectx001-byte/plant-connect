import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ClipboardList, Calendar, MapPin, Play, Eye } from 'lucide-react';
import { Link } from 'react-router-dom';

interface Checklist {
  id: string;
  name: string;
  type: string;
  plant_name: string;
  zone_name: string;
  frequency: string;
  status: string;
  created_at: string;
}

export const ChecklistList = () => {
  const { user } = useAuth();
  const [checklists, setChecklists] = useState<Checklist[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchChecklists();
    }
  }, [user]);

  const fetchChecklists = async () => {
    try {
      let checklistsData;
      
      if (user?.role === 'technician') {
        // For technicians, only show checklists assigned to them
        const { data: assignments } = await supabase
          .from('checklist_assignments' as any)
          .select('checklist_id')
          .eq('user_id', user.id)
          .eq('status', 'active');

        if (!assignments || assignments.length === 0) {
          setChecklists([]);
          return;
        }

        const checklistIds = assignments.map(a => a.checklist_id);
        const { data, error } = await supabase
          .from('checklists')
          .select(`
            *,
            plants(name),
            zones(name)
          `)
          .in('id', checklistIds)
          .eq('status', 'active');

        checklistsData = data;
        if (error) throw error;
      } else {
        // For other roles, show all active checklists
        const { data, error } = await supabase
          .from('checklists')
          .select(`
            *,
            plants(name),
            zones(name)
          `)
          .eq('status', 'active');

        checklistsData = data;
        if (error) throw error;
      }

      const formattedData = checklistsData?.map(item => ({
        id: item.id,
        name: item.name,
        type: item.type,
        plant_name: item.plants?.name || 'Unknown',
        zone_name: item.zones?.name || 'All Zones',
        frequency: item.frequency,
        status: item.status,
        created_at: item.created_at,
      })) || [];

      setChecklists(formattedData);
    } catch (error) {
      console.error('Error fetching checklists:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Checklists</h1>
          <p className="text-muted-foreground">Manage and execute inspection checklists</p>
        </div>
        {user.role !== 'technician' && (
          <Link to="/checklists/create">
            <Button>
              <ClipboardList className="mr-2 h-4 w-4" />
              Create Checklist
            </Button>
          </Link>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5" />
            Available Checklists
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : checklists.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground">
              <ClipboardList className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p>No checklists available</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-auto">Name</TableHead>
                    <TableHead className="w-auto">Type</TableHead>
                    <TableHead className="hidden md:table-cell w-auto">Plant</TableHead>
                    <TableHead className="hidden lg:table-cell w-auto">Zone</TableHead>
                    <TableHead className="hidden xl:table-cell w-auto">Frequency</TableHead>
                    <TableHead className="w-auto">Status</TableHead>
                    <TableHead className="w-auto">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {checklists.map((checklist) => (
                    <TableRow key={checklist.id}>
                      <TableCell className="font-medium">
                        <div className="space-y-1">
                          <div>{checklist.name}</div>
                          <div className="text-xs text-muted-foreground md:hidden">
                            <MapPin className="h-3 w-3 inline mr-1" />
                            {checklist.plant_name}
                          </div>
                          <div className="text-xs text-muted-foreground lg:hidden">
                            {checklist.zone_name}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{checklist.type}</Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <div className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {checklist.plant_name}
                        </div>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">{checklist.zone_name}</TableCell>
                      <TableCell className="hidden xl:table-cell">
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {checklist.frequency}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={checklist.status === 'active' ? 'default' : 'secondary'}>
                          {checklist.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Link to={`/checklists/${checklist.id}/execute`}>
                            <Button size="sm" variant="default" className="text-xs h-7 w-full">
                              <Play className="mr-1 h-3 w-3" />
                              <span className="hidden sm:inline">Start</span>
                            </Button>
                          </Link>
                          <Link to={`/checklists/${checklist.id}`}>
                            <Button size="sm" variant="outline" className="text-xs h-7 w-full">
                              <Eye className="mr-1 h-3 w-3" />
                              <span className="hidden sm:inline">View</span>
                            </Button>
                          </Link>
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
    </div>
  );
};