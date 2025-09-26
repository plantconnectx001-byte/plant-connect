import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Activity, Search, Filter, Download, User, Clock, AlertCircle, CheckCircle, FileText, Settings } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface ActivityLogEntry {
  id: string;
  user_name: string;
  action_type: string;
  description: string;
  details: any;
  ip_address: string;
  created_at: string;
}

export const ActivityLog = () => {
  const { user } = useAuth();
  const [activities, setActivities] = useState<ActivityLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState('all');

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchActivityLog();
    }
  }, [user]);

  // Refresh when filters change
  useEffect(() => {
    if (user?.role === 'admin') {
      fetchActivityLog(true);
    }
  }, [actionFilter]);

  // Set up real-time subscription for activity log
  useEffect(() => {
    if (user?.role === 'admin') {
      const subscription = supabase
        .channel('activity_log_changes')
        .on('postgres_changes', 
          { 
            event: 'INSERT', 
            schema: 'public', 
            table: 'activity_log' 
          }, 
          (payload) => {
            console.log('New activity detected:', payload);
            // Refresh the activity log when new activities are added
            fetchActivityLog(true);
          }
        )
        .subscribe((status) => {
          console.log('Activity log subscription status:', status);
        });

      // Also set up a periodic refresh every 30 seconds as a fallback
      const interval = setInterval(() => {
        console.log('Periodic refresh of activity log');
        fetchActivityLog(true);
      }, 30000);

      return () => {
        subscription.unsubscribe();
        clearInterval(interval);
      };
    }
  }, [user]);

  const fetchActivityLog = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      
      // Use the same simple approach as AdminDashboard
      const { data: activity, error: activityError } = await supabase
        .from('activity_log')
        .select('id, user_id, action_type, description, created_at, details, ip_address')
        .order('created_at', { ascending: false })
        .limit(100); // Show more activities than dashboard
      
      if (activityError) {
        console.error('Error fetching activity:', activityError);
        throw activityError;
      }

      // Get user names for activity (same as dashboard)
      const userIds = [...new Set(activity?.map(a => a.user_id).filter(Boolean) || [])];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, name')
        .in('user_id', userIds);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p.name]) || []);

      // Format activity data (same as dashboard)
      const formattedActivity = activity?.map(entry => ({
        ...entry,
        user_name: profileMap.get(entry.user_id) || 'Unknown User',
        ip_address: entry.ip_address?.toString() || 'N/A'
      })) || [];

      console.log('Activity log data:', {
        activity: activity?.length,
        formattedActivity: formattedActivity.length,
        profileMap: profileMap.size
      });

      setActivities(formattedActivity);
      setLastUpdated(new Date());
    } catch (error) {
      console.error('Error fetching activity log:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const logActivity = async (actionType: string, description: string, details: any = {}) => {
    try {
      const { error } = await supabase
        .from('activity_log')
        .insert([{
          user_id: user?.id,
          action_type: actionType,
          description,
          details,
          ip_address: '127.0.0.1' // In production, get real IP
        }]);

      if (error) throw error;
    } catch (error) {
      console.error('Error logging activity:', error);
    }
  };

  const exportActivityLog = () => {
    const csvData = [
      ['Timestamp', 'User', 'Action', 'Description', 'IP Address'],
      ...activities.map(activity => [
        new Date(activity.created_at).toLocaleString(),
        activity.user_name,
        activity.action_type,
        activity.description,
        activity.ip_address
      ])
    ];

    const csvContent = csvData.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `activity-log-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);

    toast({
      title: 'Activity log exported',
      description: 'Activity log has been downloaded as CSV',
    });
  };

  const getActionIcon = (actionType: string) => {
    switch (actionType) {
      case 'login':
        return <User className="h-4 w-4 text-blue-500" />;
      case 'logout':
        return <User className="h-4 w-4 text-gray-500" />;
      case 'checklist_completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'issue_created':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      case 'user_created':
        return <User className="h-4 w-4 text-purple-500" />;
      case 'system_config':
        return <Settings className="h-4 w-4 text-orange-500" />;
      default:
        return <Activity className="h-4 w-4 text-gray-500" />;
    }
  };

  const getActionBadgeVariant = (actionType: string) => {
    switch (actionType) {
      case 'login':
        return 'default';
      case 'logout':
        return 'secondary';
      case 'checklist_completed':
        return 'default';
      case 'issue_created':
        return 'destructive';
      case 'user_created':
        return 'default';
      case 'system_config':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  const filteredActivities = activities.filter(activity => {
    const matchesSearch = searchTerm === '' || 
      activity.user_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      activity.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      activity.action_type.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesAction = actionFilter === 'all' || activity.action_type === actionFilter;
    
    return matchesSearch && matchesAction;
  });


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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Activity Logs</h1>
          <p className="text-muted-foreground">Monitor system activities and user actions</p>
          {lastUpdated && (
            <p className="text-sm text-muted-foreground mt-1">
              Last updated: {lastUpdated.toLocaleTimeString()}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => fetchActivityLog(true)} disabled={refreshing}>
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </Button>
          <Button variant="outline" onClick={async () => {
            await logActivity('system', 'Test activity logged from Activity Log page', { test: true });
            fetchActivityLog();
          }}>
            Test Log
          </Button>
          <Button variant="outline" onClick={exportActivityLog}>
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search activities..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Select value={actionFilter} onValueChange={setActionFilter}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actions</SelectItem>
                <SelectItem value="user_management">User Management</SelectItem>
                <SelectItem value="checklist_management">Checklist Management</SelectItem>
                <SelectItem value="completion">Completion</SelectItem>
                <SelectItem value="assignment">Assignment</SelectItem>
                <SelectItem value="issue_management">Issue Management</SelectItem>
                <SelectItem value="system">System</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Activity Log Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            System Activity Log
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : filteredActivities.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground">
              <Activity className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p>No activity found for the selected period</p>
              <p className="text-sm mt-2">Activities loaded: {activities.length}</p>
              <p className="text-sm">Filtered activities: {filteredActivities.length}</p>
              <p className="text-sm">Action filter: {actionFilter}</p>
            </div>
          ) : (
            <div>
              <div className="overflow-x-auto">
                <Table className="w-full">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-auto">Timestamp</TableHead>
                      <TableHead className="hidden md:table-cell w-auto">User</TableHead>
                      <TableHead className="w-auto">Action</TableHead>
                      <TableHead className="hidden lg:table-cell w-auto">Description</TableHead>
                      <TableHead className="hidden xl:table-cell w-auto">IP Address</TableHead>
                      <TableHead className="w-auto">Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredActivities.map((activity) => (
                      <TableRow key={activity.id}>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <Clock className="h-3 w-3 text-muted-foreground" />
                              {new Date(activity.created_at).toLocaleString()}
                            </div>
                            <div className="text-xs text-muted-foreground md:hidden">
                              <User className="h-3 w-3 inline mr-1" />
                              {activity.user_name}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <div className="flex items-center gap-2">
                            <User className="h-3 w-3 text-muted-foreground" />
                            {activity.user_name}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getActionIcon(activity.action_type)}
                            <Badge variant={getActionBadgeVariant(activity.action_type)}>
                              {activity.action_type.replace('_', ' ')}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell className="hidden lg:table-cell max-w-xs truncate">
                          {activity.description}
                        </TableCell>
                        <TableCell className="hidden xl:table-cell">
                          <code className="text-xs bg-muted px-2 py-1 rounded">
                            {activity.ip_address}
                          </code>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            {activity.details && Object.keys(activity.details).length > 0 ? (
                              <Button size="sm" variant="outline" onClick={() => {
                                alert(JSON.stringify(activity.details, null, 2));
                              }}>
                                <FileText className="h-3 w-3 mr-1" />
                                <span className="hidden sm:inline">View</span>
                              </Button>
                            ) : (
                              <span className="text-muted-foreground text-sm">-</span>
                            )}
                            <div className="text-xs text-muted-foreground lg:hidden truncate max-w-[200px]">
                              {activity.description}
                            </div>
                            <div className="text-xs text-muted-foreground xl:hidden">
                              <code className="bg-muted px-1 py-0.5 rounded text-xs">
                                {activity.ip_address}
                              </code>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

