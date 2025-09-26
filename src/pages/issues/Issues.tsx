import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertTriangle, Eye, CheckCircle, Clock, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from '@/hooks/use-toast';

interface Issue {
  id: string;
  title: string;
  description: string;
  equipment_no: string;
  priority: string;
  status: string;
  reported_by_name: string;
  assigned_to_name: string | null;
  created_at: string;
  area_name: string;
}

export const Issues = () => {
  const { user } = useAuth();
  const [issues, setIssues] = useState<Issue[]>([]);
  const [filteredIssues, setFilteredIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchIssues();
  }, [user]);

  useEffect(() => {
    filterIssues();
  }, [issues, statusFilter, priorityFilter, searchTerm]);

  const fetchIssues = async () => {
    try {
      const { data, error } = await supabase
        .from('issues')
        .select(`
          *,
          areas(name)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch user profiles separately
      const userIds = [...new Set([
        ...data?.map(item => item.reported_by).filter(Boolean) || [],
        ...data?.map(item => item.assigned_to).filter(Boolean) || []
      ])];

      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, name')
        .in('user_id', userIds);

      if (error) throw error;

      const profileMap = new Map(profiles?.map(p => [p.user_id, p.name]) || []);

      const formattedData = data?.map(item => ({
        id: item.id,
        title: item.title,
        description: item.description,
        equipment_no: item.equipment_no || 'N/A',
        priority: item.priority,
        status: item.status,
        reported_by_name: profileMap.get(item.reported_by) || 'Unknown',
        assigned_to_name: item.assigned_to ? profileMap.get(item.assigned_to) || null : null,
        created_at: item.created_at,
        area_name: item.areas?.name || 'Unknown Area',
      })) || [];

      setIssues(formattedData);
    } catch (error) {
      console.error('Error fetching issues:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterIssues = () => {
    let filtered = [...issues];

    if (statusFilter !== 'all') {
      filtered = filtered.filter(issue => issue.status === statusFilter);
    }

    if (priorityFilter !== 'all') {
      filtered = filtered.filter(issue => issue.priority === priorityFilter);
    }

    if (searchTerm) {
      filtered = filtered.filter(issue =>
        issue.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        issue.equipment_no.toLowerCase().includes(searchTerm.toLowerCase()) ||
        issue.description.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredIssues(filtered);
  };

  const getPriorityBadgeVariant = (priority: string) => {
    switch (priority) {
      case 'critical':
        return 'destructive';
      case 'high':
        return 'destructive';
      case 'medium':
        return 'secondary';
      case 'low':
        return 'outline';
      default:
        return 'outline';
    }
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'resolved':
        return 'default';
      case 'in_progress':
        return 'secondary';
      case 'open':
        return 'destructive';
      case 'closed':
        return 'outline';
      default:
        return 'outline';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'resolved':
      case 'closed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'in_progress':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      default:
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
    }
  };

  const updateIssueStatus = async (issueId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('issues')
        .update({ status: newStatus, resolved_at: newStatus === 'resolved' ? new Date().toISOString() : null })
        .eq('id', issueId);

      if (error) throw error;

      toast({
        title: 'Issue updated',
        description: `Issue status changed to ${newStatus}`,
      });

      fetchIssues();
    } catch (error) {
      console.error('Error updating issue:', error);
      toast({
        title: 'Error updating issue',
        description: 'Failed to update issue status',
        variant: 'destructive',
      });
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Issues</h1>
        <p className="text-muted-foreground">Track and manage reported issues</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            Issue Management
          </CardTitle>
          <div className="flex gap-4 mt-4">
            <div className="flex-1">
              <Input
                placeholder="Search issues..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
            <Select value={priorityFilter} onValueChange={setPriorityFilter}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priority</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : filteredIssues.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground">
              <AlertTriangle className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p>No issues found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-auto">Title</TableHead>
                    <TableHead className="hidden md:table-cell w-auto">Equipment</TableHead>
                    <TableHead className="hidden lg:table-cell w-auto">Area</TableHead>
                    <TableHead className="w-auto">Priority</TableHead>
                    <TableHead className="w-auto">Status</TableHead>
                    <TableHead className="hidden xl:table-cell w-auto">Reported By</TableHead>
                    <TableHead className="hidden xl:table-cell w-auto">Assigned To</TableHead>
                    <TableHead className="hidden lg:table-cell w-auto">Date</TableHead>
                    <TableHead className="w-auto">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredIssues.map((issue) => (
                    <TableRow key={issue.id}>
                      <TableCell className="font-medium">
                        <div className="space-y-1">
                          <div>{issue.title}</div>
                          <div className="text-xs text-muted-foreground md:hidden">
                            {issue.equipment_no}
                          </div>
                          <div className="text-xs text-muted-foreground lg:hidden">
                            {issue.area_name}
                          </div>
                          <div className="text-xs text-muted-foreground xl:hidden">
                            <User className="h-3 w-3 inline mr-1" />
                            {issue.reported_by_name}
                          </div>
                          <div className="text-xs text-muted-foreground xl:hidden">
                            {issue.assigned_to_name ? (
                              <>
                                <User className="h-3 w-3 inline mr-1" />
                                {issue.assigned_to_name}
                              </>
                            ) : (
                              <Badge variant="outline" className="text-xs">Unassigned</Badge>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">{issue.equipment_no}</TableCell>
                      <TableCell className="hidden lg:table-cell">{issue.area_name}</TableCell>
                      <TableCell>
                        <Badge variant={getPriorityBadgeVariant(issue.priority)}>
                          {issue.priority}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {getStatusIcon(issue.status)}
                          <Badge variant={getStatusBadgeVariant(issue.status)}>
                            {issue.status.replace('_', ' ')}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell className="hidden xl:table-cell">
                        <div className="flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {issue.reported_by_name}
                        </div>
                      </TableCell>
                      <TableCell className="hidden xl:table-cell">
                        {issue.assigned_to_name ? (
                          <div className="flex items-center gap-1">
                            <User className="h-3 w-3" />
                            {issue.assigned_to_name}
                          </div>
                        ) : (
                          <Badge variant="outline">Unassigned</Badge>
                        )}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {new Date(issue.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Link to={`/issues/${issue.id}`}>
                            <Button size="sm" variant="outline" className="text-xs h-7">
                              <Eye className="mr-1 h-3 w-3" />
                              <span className="hidden sm:inline">View</span>
                            </Button>
                          </Link>
                          {(user.role === 'supervisor' || user.role === 'manager' || user.role === 'admin') && 
                           issue.status === 'open' && (
                            <Button 
                              size="sm" 
                              onClick={() => updateIssueStatus(issue.id, 'resolved')}
                              className="text-xs h-7"
                            >
                              <CheckCircle className="mr-1 h-3 w-3" />
                              <span className="hidden sm:inline">Resolve</span>
                            </Button>
                          )}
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