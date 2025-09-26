import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Send, Eye, Filter, CheckCircle, XCircle, Clock, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';

interface Submission {
  id: string;
  checklist_name: string;
  technician_name: string;
  status: string;
  sync_status: string;
  submitted_at: string;
  issues_count: number;
}

export const Submissions = () => {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [filteredSubmissions, setFilteredSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchSubmissions();
  }, [user]);

  useEffect(() => {
    filterSubmissions();
  }, [submissions, statusFilter, searchTerm]);

  const fetchSubmissions = async () => {
    try {
      let query = supabase
        .from('submissions')
        .select(`
          *,
          checklists(name),
          issues(id)
        `)
        .order('submitted_at', { ascending: false });

      // Filter based on user role
      if (user?.role === 'technician') {
        query = query.eq('technician_id', user.id);
      }

      const { data, error } = await query;

      if (error) throw error;

      // Fetch user profiles separately for technician names
      const technicianIds = [...new Set(data?.map(item => item.technician_id).filter(Boolean) || [])];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, name')
        .in('user_id', technicianIds);

      if (error) throw error;

      const profileMap = new Map(profiles?.map(p => [p.user_id, p.name]) || []);

      const formattedData = data?.map(item => ({
        id: item.id,
        checklist_name: item.checklists?.name || 'Unknown Checklist',
        technician_name: profileMap.get(item.technician_id) || 'Unknown Technician',
        status: item.status,
        sync_status: item.sync_status,
        submitted_at: item.submitted_at,
        issues_count: item.issues?.length || 0,
      })) || [];

      setSubmissions(formattedData);
    } catch (error) {
      console.error('Error fetching submissions:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterSubmissions = () => {
    let filtered = [...submissions];

    if (statusFilter !== 'all') {
      filtered = filtered.filter(submission => submission.status === statusFilter);
    }

    if (searchTerm) {
      filtered = filtered.filter(submission =>
        submission.checklist_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        submission.technician_name.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredSubmissions(filtered);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'approved':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'rejected':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'pending':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      default:
        return <AlertTriangle className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'approved':
        return 'default';
      case 'rejected':
        return 'destructive';
      case 'pending':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  const getSyncStatusBadgeVariant = (syncStatus: string) => {
    switch (syncStatus) {
      case 'synced':
        return 'default';
      case 'pending_sync':
        return 'secondary';
      case 'failed':
        return 'destructive';
      default:
        return 'outline';
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Submissions</h1>
        <p className="text-muted-foreground">
          {user.role === 'technician' ? 'View your submitted checklists' : 'Review and manage checklist submissions'}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Send className="h-5 w-5" />
            Checklist Submissions
          </CardTitle>
          <div className="flex gap-4 mt-4">
            <div className="flex-1">
              <Input
                placeholder="Search submissions..."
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
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : filteredSubmissions.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground">
              <Send className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p>No submissions found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-auto">Checklist</TableHead>
                    {user.role !== 'technician' && <TableHead className="hidden md:table-cell w-auto">Technician</TableHead>}
                    <TableHead className="w-auto">Status</TableHead>
                    <TableHead className="hidden lg:table-cell w-auto">Sync Status</TableHead>
                    <TableHead className="w-auto">Issues</TableHead>
                    <TableHead className="hidden xl:table-cell w-auto">Submitted</TableHead>
                    <TableHead className="w-auto">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSubmissions.map((submission) => (
                    <TableRow key={submission.id}>
                      <TableCell className="font-medium">
                        <div className="space-y-1">
                          <div>{submission.checklist_name}</div>
                          {user.role !== 'technician' && (
                            <div className="text-xs text-muted-foreground md:hidden">
                              {submission.technician_name}
                            </div>
                          )}
                          <div className="text-xs text-muted-foreground xl:hidden">
                            {new Date(submission.submitted_at).toLocaleString()}
                          </div>
                        </div>
                      </TableCell>
                      {user.role !== 'technician' && (
                        <TableCell className="hidden md:table-cell">{submission.technician_name}</TableCell>
                      )}
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {getStatusIcon(submission.status)}
                          <Badge variant={getStatusBadgeVariant(submission.status)}>
                            {submission.status}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <Badge variant={getSyncStatusBadgeVariant(submission.sync_status)}>
                          {submission.sync_status.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {submission.issues_count > 0 ? (
                          <Badge variant="destructive">
                            {submission.issues_count} issues
                          </Badge>
                        ) : (
                          <Badge variant="outline">No issues</Badge>
                        )}
                      </TableCell>
                      <TableCell className="hidden xl:table-cell">
                        {new Date(submission.submitted_at).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Link to={`/submissions/${submission.id}`}>
                            <Button size="sm" variant="outline" className="text-xs h-7">
                              <Eye className="mr-1 h-3 w-3" />
                              <span className="hidden sm:inline">View</span>
                            </Button>
                          </Link>
                          {user.role !== 'technician' && submission.status === 'pending' && (
                            <Link to={`/submissions/${submission.id}/review`}>
                              <Button size="sm" className="text-xs h-7">
                                <span className="hidden sm:inline">Review</span>
                                <span className="sm:hidden">Rev</span>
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