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
  status: string;
  reported_by_name: string;
  submission_id: string | null;
  created_at: string;
  area_name: string;
}

export const Issues = () => {
  const { user } = useAuth();
  const [issues, setIssues] = useState<Issue[]>([]);
  const [filteredIssues, setFilteredIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchIssues();
  }, [user]);

  useEffect(() => {
    filterIssues();
  }, [issues, statusFilter, searchTerm]);

  const fetchIssues = async () => {
    try {
      console.log('Fetching issues for user:', user?.role, user?.id);
      const { data, error } = await supabase
        .from('issues')
        .select(`
          *,
          areas(name),
          submissions(
            checklist_id,
            checklists(
              plants(name),
              zones(name),
              areas(name)
            )
          )
        `)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching issues:', error);
        throw error;
      }
      
      console.log('Raw issues data:', data);

      // Fetch user profiles separately
      const userIds = [...new Set([
        ...data?.map(item => item.reported_by).filter(Boolean) || []
      ])];

      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, name')
        .in('user_id', userIds);

      if (error) throw error;

      const profileMap = new Map(profiles?.map(p => [p.user_id, p.name]) || []);

      const formattedData = data?.map(item => {
        // Try to get area name from different sources
        let areaName = 'Unknown Area';
        
        if (item.areas?.name) {
          // Direct area relationship
          areaName = item.areas.name;
        } else if (item.submissions?.checklists?.areas?.name) {
          // From submission -> checklist -> area
          areaName = item.submissions.checklists.areas.name;
        } else if (item.submissions?.checklists?.zones?.name) {
          // Fallback to zone name
          areaName = item.submissions.checklists.zones.name;
        } else if (item.submissions?.checklists?.plants?.name) {
          // Fallback to plant name
          areaName = item.submissions.checklists.plants.name;
        }

        return {
          id: item.id,
          title: item.title,
          description: item.description,
          equipment_no: item.equipment_no || 'N/A',
          status: item.status,
          reported_by_name: profileMap.get(item.reported_by) || 'Unknown',
          submission_id: item.submission_id || null,
          created_at: item.created_at,
          area_name: areaName,
        };
      }) || [];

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

    if (searchTerm) {
      filtered = filtered.filter(issue =>
        issue.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        issue.equipment_no.toLowerCase().includes(searchTerm.toLowerCase()) ||
        issue.description.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredIssues(filtered);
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
      const updateData: any = { 
        status: newStatus,
        updated_at: new Date().toISOString()
      };

      // Set resolved_at only for resolved status
      if (newStatus === 'resolved') {
        updateData.resolved_at = new Date().toISOString();
      } else if (newStatus === 'open' || newStatus === 'in_progress') {
        updateData.resolved_at = null;
      }

      const { error } = await supabase
        .from('issues')
        .update(updateData)
        .eq('id', issueId);

      if (error) throw error;

      toast({
        title: 'Issue updated',
        description: `Issue status changed to ${newStatus.replace('_', ' ')}`,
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
    <div className="space-y-4 sm:space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Issues</h1>
        <p className="text-muted-foreground text-sm sm:text-base">Track and manage reported issues</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            Issue Management
          </CardTitle>
          <div className="flex flex-col sm:flex-row gap-4 mt-4">
            <div className="flex-1">
              <Input
                placeholder="Search issues..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-32">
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
                    <TableHead className="w-auto">Status</TableHead>
                    <TableHead className="hidden xl:table-cell w-auto">Reported By</TableHead>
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
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">{issue.equipment_no}</TableCell>
                      <TableCell className="hidden lg:table-cell">{issue.area_name}</TableCell>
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
                      <TableCell className="hidden lg:table-cell">
                        {new Date(issue.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          {issue.submission_id && (
                            <Link to={`/submissions/${issue.submission_id}`}>
                              <Button size="sm" variant="outline" className="text-xs h-7">
                                <Eye className="mr-1 h-3 w-3" />
                                <span className="hidden sm:inline">View</span>
                              </Button>
                            </Link>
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