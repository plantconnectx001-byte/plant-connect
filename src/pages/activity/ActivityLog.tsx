import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  Activity, 
  User, 
  ClipboardList, 
  Plus, 
  Edit, 
  Trash2, 
  CheckCircle,
  Clock,
  AlertCircle,
  Search,
  Filter
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface ActivityLogEntry {
  id: string;
  user_id: string;
  user_name: string;
  action: string;
  entity_type: string;
  entity_id: string;
  entity_name: string;
  details: any;
  timestamp: string;
  ip_address?: string;
  user_agent?: string;
}

export const ActivityLog = () => {
  const { user } = useAuth();
  const [activities, setActivities] = useState<ActivityLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState<'all' | 'create' | 'update' | 'delete' | 'assign'>('all');
  const [entityFilter, setEntityFilter] = useState<'all' | 'user' | 'checklist' | 'assignment'>('all');

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchActivities();
    }
  }, [user]);

  const fetchActivities = async () => {
    try {
      // For now, we'll create mock data since we need to implement activity logging
      // In a real implementation, this would come from an activity_logs table
      const mockActivities: ActivityLogEntry[] = [
        {
          id: '1',
          user_id: user?.id || '',
          user_name: user?.name || 'Admin',
          action: 'create',
          entity_type: 'user',
          entity_id: 'user-123',
          entity_name: 'John Doe',
          details: { role: 'technician', plant: 'Plant A' },
          timestamp: new Date().toISOString(),
          ip_address: '192.168.1.1'
        },
        {
          id: '2',
          user_id: user?.id || '',
          user_name: user?.name || 'Admin',
          action: 'assign',
          entity_type: 'checklist',
          entity_id: 'checklist-456',
          entity_name: 'Safety Inspection',
          details: { assigned_to: 'Jane Smith', due_date: '2024-01-25' },
          timestamp: new Date(Date.now() - 3600000).toISOString(),
          ip_address: '192.168.1.1'
        },
        {
          id: '3',
          user_id: user?.id || '',
          user_name: user?.name || 'Admin',
          action: 'update',
          entity_type: 'checklist',
          entity_id: 'checklist-789',
          entity_name: 'Maintenance Checklist',
          details: { changes: ['frequency', 'schedule'] },
          timestamp: new Date(Date.now() - 7200000).toISOString(),
          ip_address: '192.168.1.1'
        }
      ];

      setActivities(mockActivities);
    } catch (error) {
      console.error('Error fetching activities:', error);
      toast({
        title: 'Error loading activities',
        description: 'Failed to load activity log',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const getActionIcon = (action: string) => {
    switch (action) {
      case 'create':
        return <Plus className="h-4 w-4 text-green-600" />;
      case 'update':
        return <Edit className="h-4 w-4 text-blue-600" />;
      case 'delete':
        return <Trash2 className="h-4 w-4 text-red-600" />;
      case 'assign':
        return <CheckCircle className="h-4 w-4 text-purple-600" />;
      default:
        return <Activity className="h-4 w-4 text-gray-600" />;
    }
  };

  const getActionBadgeVariant = (action: string) => {
    switch (action) {
      case 'create':
        return 'default';
      case 'update':
        return 'secondary';
      case 'delete':
        return 'destructive';
      case 'assign':
        return 'outline';
      default:
        return 'outline';
    }
  };

  const getEntityIcon = (entityType: string) => {
    switch (entityType) {
      case 'user':
        return <User className="h-4 w-4" />;
      case 'checklist':
        return <ClipboardList className="h-4 w-4" />;
      case 'assignment':
        return <CheckCircle className="h-4 w-4" />;
      default:
        return <Activity className="h-4 w-4" />;
    }
  };

  const filteredActivities = useMemo(() => {
    return activities.filter(activity => {
      const matchesSearch = !searchTerm || 
        `${activity.user_name} ${activity.entity_name} ${activity.action}`.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesAction = actionFilter === 'all' || activity.action === actionFilter;
      const matchesEntity = entityFilter === 'all' || activity.entity_type === entityFilter;
      
      return matchesSearch && matchesAction && matchesEntity;
    });
  }, [activities, searchTerm, actionFilter, entityFilter]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <Activity className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Activity Log</h1>
          <p className="text-muted-foreground">Track all system activities and changes</p>
        </div>
        <Button variant="outline" className="rounded-xl">
          <Activity className="h-4 w-4 mr-2" />
          Export Log
        </Button>
      </div>

      {/* Filters */}
      <Card className="rounded-2xl">
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-center gap-3">
            <Select value={actionFilter} onValueChange={(v: any) => setActionFilter(v)}>
              <SelectTrigger className="min-w-[140px] rounded-xl">
                <SelectValue placeholder="Action" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actions</SelectItem>
                <SelectItem value="create">Created</SelectItem>
                <SelectItem value="update">Updated</SelectItem>
                <SelectItem value="delete">Deleted</SelectItem>
                <SelectItem value="assign">Assigned</SelectItem>
              </SelectContent>
            </Select>

            <Select value={entityFilter} onValueChange={(v: any) => setEntityFilter(v)}>
              <SelectTrigger className="min-w-[140px] rounded-xl">
                <SelectValue placeholder="Entity" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Entities</SelectItem>
                <SelectItem value="user">Users</SelectItem>
                <SelectItem value="checklist">Checklists</SelectItem>
                <SelectItem value="assignment">Assignments</SelectItem>
              </SelectContent>
            </Select>

            <div className="ml-auto relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search activities"
                className="pl-9 rounded-xl w-[260px]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Activity Table */}
      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Recent Activities
          </CardTitle>
          <CardDescription>
            All system activities and changes are logged here
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredActivities.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground">
              <Activity className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p>No activities found</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Action</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead>Timestamp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredActivities.map((activity) => (
                  <TableRow key={activity.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getActionIcon(activity.action)}
                        <Badge variant={getActionBadgeVariant(activity.action)}>
                          {activity.action}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{activity.user_name}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getEntityIcon(activity.entity_type)}
                        <span>{activity.entity_name}</span>
                        <Badge variant="outline" className="text-xs">
                          {activity.entity_type}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm text-muted-foreground">
                        {activity.action === 'create' && `Created ${activity.entity_type}`}
                        {activity.action === 'update' && `Updated ${Object.keys(activity.details.changes || {}).join(', ')}`}
                        {activity.action === 'delete' && `Deleted ${activity.entity_type}`}
                        {activity.action === 'assign' && `Assigned to ${activity.details.assigned_to}`}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {new Date(activity.timestamp).toLocaleString()}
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
