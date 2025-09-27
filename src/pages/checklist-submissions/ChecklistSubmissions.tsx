import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { 
  ClipboardList, 
  Calendar, 
  User, 
  CheckCircle, 
  Clock, 
  AlertCircle,
  FileText,
  Send
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { NotificationService } from '@/utils/notificationService';

interface ChecklistSubmission {
  id: string;
  checklist_id: string;
  checklist_name: string;
  due_date: string;
  status: string;
  submitted_at?: string;
  notes?: string;
  plant_name: string;
  zone_name: string;
  area_name: string;
}

interface SubmissionForm {
  notes: string;
  completed: boolean;
}

export default function ChecklistSubmissions() {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState<ChecklistSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubmission, setSelectedSubmission] = useState<ChecklistSubmission | null>(null);
  const [isSubmitOpen, setIsSubmitOpen] = useState(false);
  const [submissionForm, setSubmissionForm] = useState<SubmissionForm>({
    notes: '',
    completed: false
  });

  useEffect(() => {
    if (user?.role === 'technician') {
      fetchSubmissions();
    }
  }, [user]);

  const fetchSubmissions = async () => {
    try {
      setLoading(true);
      
      // Fetch assignments for the current technician
      const { data: assignmentsData, error: assignmentsError } = await supabase
        .from('checklist_assignments' as any)
        .select(`
          *,
          checklists(
            id,
            name,
            plants(name),
            zones(name)
          )
        `)
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (assignmentsError) {
        console.error('Error fetching assignments:', assignmentsError);
        throw assignmentsError;
      }

      // Process assignments into submissions format
      const processedSubmissions = (assignmentsData || []).map((assignment: any) => ({
        id: assignment.id,
        checklist_id: assignment.checklist_id,
        checklist_name: assignment.checklists?.name || 'Unknown Checklist',
        due_date: assignment.due_date,
        status: assignment.status,
        submitted_at: assignment.completed_at,
        notes: assignment.notes,
        plant_name: assignment.checklists?.plants?.name || 'Unknown Plant',
        zone_name: assignment.checklists?.zones?.name || 'All Zones',
        area_name: 'All Areas'
      }));

      setSubmissions(processedSubmissions);
    } catch (error) {
      console.error('Error fetching submissions:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch checklist submissions',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitSubmission = async () => {
    if (!selectedSubmission) return;

    try {
      const { error } = await supabase
        .from('checklist_assignments' as any)
        .update({
          status: submissionForm.completed ? 'completed' : 'in_progress',
          completed_at: submissionForm.completed ? new Date().toISOString() : null,
          notes: submissionForm.notes,
          updated_at: new Date().toISOString()
        })
        .eq('id', selectedSubmission.id);

      if (error) {
        console.error('Error updating submission:', error);
        throw error;
      }

      // Send notification to supervisor if completed
      if (submissionForm.completed && user?.id) {
        // Get supervisor for this technician's zone
        const { data: supervisor } = await supabase
          .from('profiles')
          .select('user_id')
          .eq('role', 'supervisor')
          .eq('zone_id', user.zone_id)
          .single();

        if (supervisor?.user_id) {
          await NotificationService.notifySubmissionSubmitted(
            user.id,
            supervisor.user_id,
            selectedSubmission.checklist_name
          );
        }
      }

      toast({
        title: 'Success',
        description: submissionForm.completed ? 'Checklist submitted successfully!' : 'Progress saved!'
      });

      setIsSubmitOpen(false);
      setSelectedSubmission(null);
      setSubmissionForm({ notes: '', completed: false });
      fetchSubmissions();
    } catch (error) {
      console.error('Error submitting:', error);
      toast({
        title: 'Error',
        description: 'Failed to submit checklist',
        variant: 'destructive'
      });
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge variant="default" className="bg-green-100 text-green-800"><CheckCircle className="h-3 w-3 mr-1" />Completed</Badge>;
      case 'in_progress':
        return <Badge variant="default" className="bg-blue-100 text-blue-800"><Clock className="h-3 w-3 mr-1" />In Progress</Badge>;
      case 'overdue':
        return <Badge variant="destructive"><AlertCircle className="h-3 w-3 mr-1" />Overdue</Badge>;
      default:
        return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" />Pending</Badge>;
    }
  };

  if (!user || user.role !== 'technician') {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <ClipboardList className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Access denied. Technician privileges required.</p>
          <p className="text-sm text-muted-foreground mt-2">Current role: {user?.role || 'Not logged in'}</p>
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
          <h1 className="text-3xl font-bold text-foreground">My Checklist Submissions</h1>
          <p className="text-muted-foreground">Complete and submit your assigned checklists</p>
        </div>
      </div>

      {submissions.length === 0 ? (
        <Card>
          <CardContent className="flex items-center justify-center h-96">
            <div className="text-center">
              <ClipboardList className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No checklist assignments found</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5" />
              Checklist Assignments
            </CardTitle>
            <CardDescription>
              Complete and submit your assigned checklists
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table className="w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead>Checklist</TableHead>
                    <TableHead>Scope</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {submissions.map((submission) => (
                    <TableRow key={submission.id}>
                      <TableCell className="font-medium">
                        <div className="space-y-1">
                          <div>{submission.checklist_name}</div>
                          {submission.notes && (
                            <div className="text-xs text-muted-foreground">
                              Notes: {submission.notes}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm text-muted-foreground">
                          {submission.plant_name} - {submission.zone_name}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {new Date(submission.due_date).toLocaleDateString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(submission.status)}
                      </TableCell>
                      <TableCell>
                        <Dialog open={isSubmitOpen && selectedSubmission?.id === submission.id} onOpenChange={(open) => {
                          if (open) {
                            setSelectedSubmission(submission);
                            setSubmissionForm({
                              notes: submission.notes || '',
                              completed: submission.status === 'completed'
                            });
                          } else {
                            setIsSubmitOpen(false);
                            setSelectedSubmission(null);
                          }
                        }}>
                          <DialogTrigger asChild>
                            <Button variant="outline" size="sm">
                              <FileText className="h-4 w-4 mr-2" />
                              {submission.status === 'completed' ? 'View' : 'Submit'}
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-2xl">
                            <DialogHeader>
                              <DialogTitle>Submit Checklist: {submission.checklist_name}</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4">
                              <div>
                                <Label htmlFor="notes">Notes/Comments</Label>
                                <Textarea
                                  id="notes"
                                  value={submissionForm.notes}
                                  onChange={(e) => setSubmissionForm(prev => ({ ...prev, notes: e.target.value }))}
                                  placeholder="Add any notes or comments about this checklist..."
                                  rows={4}
                                />
                              </div>
                              <div className="flex items-center space-x-2">
                                <input
                                  type="checkbox"
                                  id="completed"
                                  checked={submissionForm.completed}
                                  onChange={(e) => setSubmissionForm(prev => ({ ...prev, completed: e.target.checked }))}
                                  className="rounded"
                                />
                                <Label htmlFor="completed">Mark as completed</Label>
                              </div>
                              <div className="flex justify-end gap-2">
                                <Button variant="outline" onClick={() => setIsSubmitOpen(false)}>
                                  Cancel
                                </Button>
                                <Button onClick={handleSubmitSubmission}>
                                  <Send className="h-4 w-4 mr-2" />
                                  {submissionForm.completed ? 'Submit' : 'Save Progress'}
                                </Button>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

