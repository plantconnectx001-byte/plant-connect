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
    fetchChecklists();
  }, []);

  const fetchChecklists = async () => {
    try {
      const { data, error } = await supabase
        .from('checklists')
        .select(`
          *,
          plants(name),
          zones(name)
        `)
        .eq('status', 'active');

      if (error) throw error;

      const formattedData = data?.map(item => ({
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
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Plant</TableHead>
                  <TableHead>Zone</TableHead>
                  <TableHead>Frequency</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {checklists.map((checklist) => (
                  <TableRow key={checklist.id}>
                    <TableCell className="font-medium">{checklist.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{checklist.type}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {checklist.plant_name}
                      </div>
                    </TableCell>
                    <TableCell>{checklist.zone_name}</TableCell>
                    <TableCell>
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
                      <div className="flex gap-2">
                        <Link to={`/checklists/${checklist.id}/execute`}>
                          <Button size="sm" variant="default">
                            <Play className="mr-1 h-3 w-3" />
                            Start
                          </Button>
                        </Link>
                        <Link to={`/checklists/${checklist.id}`}>
                          <Button size="sm" variant="outline">
                            <Eye className="mr-1 h-3 w-3" />
                            View
                          </Button>
                        </Link>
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