import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { 
  ArrowLeft, 
  CheckCircle, 
  XCircle, 
  Eye, 
  MapPin, 
  Clock, 
  User, 
  Calendar,
  RefreshCw,
  Download,
  AlertTriangle,
  ThumbsUp,
  ThumbsDown
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface SubmissionData {
  id: string;
  checklist_id: string;
  technician_id: string;
  checklist_name: string;
  plant_name: string;
  zone_name: string;
  area_name: string;
  shift: string;
  technician_name: string;
  assigned_date: string;
  submitted_date: string;
  last_synced: string;
  status: string;
  remarks: string;
  responses: {
    general: Record<string, any>;
    equipment: Record<string, any>;
  };
  issues: Array<{
    id: string;
    title: string;
    description: string;
    status: string;
  }>;
  general_questions: Array<{
    id: string;
    type: string;
    title: string;
    description: string;
  }>;
  equipment_questions: Array<{
    id: string;
    type: string;
    equipment: string;
    parameter: string;
    unit?: string;
  }>;
}

export const SubmissionPreview = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [submission, setSubmission] = useState<SubmissionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [imageViewerOpen, setImageViewerOpen] = useState(false);

  useEffect(() => {
    if (id) {
      fetchSubmission();
    }
  }, [id]);

  const fetchSubmission = async () => {
    try {
      setLoading(true);

      // Fetch submission data
      const { data: submissionData, error: submissionError } = await supabase
        .from('submissions')
        .select('*')
        .eq('id', id)
        .single();

      if (submissionError) throw submissionError;

      // Fetch checklist data separately
      const { data: checklistData } = await supabase
        .from('checklists')
        .select(`
          name,
          general_questions,
          equipment_questions,
          plants(name),
          zones(name),
          areas(name)
        `)
        .eq('id', submissionData.checklist_id)
        .single();

      if (!checklistData) {
        throw new Error('Checklist not found');
      }

      // Fetch issues for this submission
      const { data: issuesData } = await supabase
        .from('issues')
        .select('id, title, description, status')
        .eq('submission_id', id);

      // Fetch user profile for technician name
      const { data: technicianProfile } = await supabase
        .from('profiles')
        .select('name')
        .eq('user_id', submissionData.technician_id)
        .single();

      const responses = submissionData.responses as any;
      
      setSubmission({
        id: submissionData.id,
        checklist_id: submissionData.checklist_id,
        technician_id: submissionData.technician_id,
        checklist_name: checklistData.name || 'Unknown Checklist',
        plant_name: checklistData.plants?.name || 'Unknown Plant',
        zone_name: checklistData.zones?.name || 'All Zones',
        area_name: (checklistData.areas as any)?.name || 'All Areas',
        shift: 'All Shifts', // Default shift
        technician_name: technicianProfile?.name || 'Unknown Technician',
        assigned_date: submissionData.submitted_at, // Use submitted_at for now
        submitted_date: submissionData.submitted_at,
        last_synced: '10 minutes ago', // This would need to be calculated
        status: submissionData.status,
        remarks: responses?.remarks || '',
        responses: {
          general: responses?.general || {},
          equipment: responses?.equipment || {}
        },
        issues: issuesData || [],
        general_questions: (checklistData.general_questions as any) || [],
        equipment_questions: (checklistData.equipment_questions as any) || []
      });

    } catch (error) {
      console.error('Error fetching submission:', error);
      toast({
        title: 'Error',
        description: 'Failed to load submission details',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    try {
      // Update submission status
      const { error: submissionError } = await supabase
        .from('submissions')
        .update({ status: 'approved' })
        .eq('id', id);

      if (submissionError) throw submissionError;

      // Use the new status sync service to update assignment status
      const { StatusSyncService } = await import('@/lib/statusSync');
      const syncResult = await StatusSyncService.syncSubmissionToAssignment(id!, 'approved');
      
      if (!syncResult.success) {
        console.error('Error syncing assignment status:', syncResult.error);
        // Don't throw error here - submission is already approved
      }

      toast({
        title: 'Submission Approved',
        description: 'The checklist submission has been approved',
      });

      navigate('/submissions');
    } catch (error) {
      console.error('Error approving submission:', error);
      toast({
        title: 'Error',
        description: 'Failed to approve submission',
        variant: 'destructive',
      });
    }
  };

  const handleReject = async () => {
    try {
      // Update submission status to rejected
      const { error: submissionError } = await supabase
        .from('submissions')
        .update({ status: 'rejected' })
        .eq('id', id);

      if (submissionError) throw submissionError;

      // Use the new status sync service to update assignment status
      const { StatusSyncService } = await import('@/lib/statusSync');
      const syncResult = await StatusSyncService.syncSubmissionToAssignment(id!, 'rejected');
      
      if (!syncResult.success) {
        console.error('Error syncing assignment status:', syncResult.error);
        // Don't throw error here - submission is already rejected
      }

      toast({
        title: 'Submission Rejected',
        description: 'The checklist submission has been rejected and will reappear in the technician dashboard',
      });

      navigate('/submissions');
    } catch (error) {
      console.error('Error rejecting submission:', error);
      toast({
        title: 'Error',
        description: 'Failed to reject submission',
        variant: 'destructive',
      });
    }
  };

  const handleMarkResolved = async (questionId: string) => {
    try {
      // Update the response status from "Not OK" to "OK" in the submission
      const currentResponses = submission?.responses || {};
      
      // Check if this is a general question or equipment question
      const isGeneralQuestion = submission?.general_questions?.some(q => q.id === questionId);
      const isEquipmentQuestion = submission?.equipment_questions?.some(q => q.id === questionId);
      
      let updatedResponses = { ...currentResponses };
      
      if (isGeneralQuestion) {
        // For general questions, update the direct response
        updatedResponses = {
          ...currentResponses,
          general: {
            ...currentResponses.general,
            [questionId]: true // Change from false (Not OK) to true (OK)
          }
        };
      } else if (isEquipmentQuestion) {
        // For equipment questions, update the status field
        updatedResponses = {
          ...currentResponses,
          general: {
            ...currentResponses.general,
            [`${questionId}_status`]: true // Change from false (Not OK) to true (OK)
          }
        };
      }

      const { error: submissionError } = await supabase
        .from('submissions')
        .update({ 
          responses: updatedResponses,
          updated_at: new Date().toISOString()
        })
        .eq('id', id);

      if (submissionError) throw submissionError;

      // Find and update the related issue status
      // Look for issues related to this submission and question
      const { data: relatedIssues } = await supabase
        .from('issues')
        .select('id, title')
        .eq('submission_id', id)
        .in('status', ['open', 'in_progress']); // Only update open or in-progress issues

      // Find the issue that matches this question (could be by title or description)
      const relatedIssue = relatedIssues?.find(issue => 
        issue.title.includes(questionId) || 
        issue.title.includes('General') || 
        issue.title.includes('Equipment')
      );

      if (relatedIssue) {
        const { error: issueError } = await supabase
          .from('issues')
          .update({ 
            status: 'resolved',
            resolved_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          })
          .eq('id', relatedIssue.id);

        if (issueError) {
          console.error('Error updating issue status:', issueError);
          // Don't throw error here - submission is already updated
        }
      }

      toast({
        title: 'Response Marked as Resolved',
        description: 'The response has been changed from Not OK to OK and related issue has been resolved',
      });

      // Refresh the data
      fetchSubmission();
    } catch (error) {
      console.error('Error marking response as resolved:', error);
      toast({
        title: 'Error',
        description: 'Failed to mark response as resolved',
        variant: 'destructive',
      });
    }
  };


  const getResponseStatus = (value: any) => {
    if (value === true) return { text: 'OK', color: 'text-green-600' };
    if (value === false) return { text: 'NOT OK', color: 'text-red-600' };
    return { text: value || '-', color: 'text-gray-600' };
  };

  const handleViewImages = (images: string[]) => {
    setSelectedImages(images);
    setImageViewerOpen(true);
  };

  const handleExportPDF = () => {
    // Create a new window for PDF generation
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>${submission?.checklist_name} - Submission Report</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            .header { text-align: center; margin-bottom: 30px; }
            .section { margin-bottom: 25px; }
            .section h3 { color: #333; border-bottom: 2px solid #4ade80; padding-bottom: 5px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f5f5f5; }
            .status-ok { color: #16a34a; font-weight: bold; }
            .status-not-ok { color: #dc2626; font-weight: bold; }
            .details { margin-bottom: 15px; }
            .details p { margin: 5px 0; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${submission?.checklist_name}</h1>
            <p>Submission Report - ${submission?.submitted_date}</p>
          </div>
          
          <div class="section">
            <h3>Submission Details</h3>
            <div class="details">
              <p><strong>Plant:</strong> ${submission?.plant_name}</p>
              <p><strong>Zone:</strong> ${submission?.zone_name}</p>
              <p><strong>Area:</strong> ${submission?.area_name}</p>
              <p><strong>Technician:</strong> ${submission?.technician_name}</p>
              <p><strong>Status:</strong> ${submission?.status}</p>
              <p><strong>Submitted:</strong> ${submission?.submitted_date}</p>
            </div>
          </div>

          <div class="section">
            <h3>General Questions</h3>
            <table>
              <thead>
                <tr>
                  <th>Checkpoint</th>
                  <th>Response</th>
                  <th>Comment</th>
                </tr>
              </thead>
              <tbody>
                ${submission?.general_questions.map(question => {
                  const response = submission.responses.general[question.id];
                  const status = response === true ? 'OK' : response === false ? 'NOT OK' : response || '-';
                  const comment = submission.responses.general[`${question.id}_comment`] || '';
                  const statusClass = response === true ? 'status-ok' : response === false ? 'status-not-ok' : '';
                  
                  return `
                    <tr>
                      <td>${question.title}</td>
                      <td class="${statusClass}">${status}</td>
                      <td>${comment}</td>
                    </tr>
                  `;
                }).join('') || '<tr><td colspan="3">No general questions</td></tr>'}
              </tbody>
            </table>
          </div>

          ${submission?.equipment_questions.length > 0 ? `
          <div class="section">
            <h3>Equipment Questions</h3>
            <table>
              <thead>
                <tr>
                  <th>Parameter</th>
                  <th>Reading</th>
                  <th>Response</th>
                  <th>Comment</th>
                </tr>
              </thead>
              <tbody>
                ${submission.equipment_questions.map(question => {
                  const value = submission.responses.equipment[question.id];
                  const statusKey = `${question.id}_status`;
                  const status = submission.responses.general[statusKey];
                  const statusText = status === true ? 'OK' : status === false ? 'NOT OK' : '-';
                  const comment = submission.responses.general[`${question.id}_comment`] || '';
                  const statusClass = status === true ? 'status-ok' : status === false ? 'status-not-ok' : '';
                  
                  return `
                    <tr>
                      <td>${question.parameter}${question.unit ? ` (${question.unit})` : ''}</td>
                      <td>${value || '-'}</td>
                      <td class="${statusClass}">${statusText}</td>
                      <td>${comment}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
          ` : ''}

          ${submission?.remarks ? `
          <div class="section">
            <h3>Remarks</h3>
            <p>${submission.remarks}</p>
          </div>
          ` : ''}
        </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    printWindow.close();
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <Badge className="bg-green-100 text-green-800">Approved</Badge>;
      case 'rejected':
        return <Badge variant="destructive">Rejected</Badge>;
      case 'pending':
        return <Badge variant="secondary">Pending</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Loading submission...</p>
        </div>
      </div>
    );
  }

  if (!submission) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <AlertTriangle className="h-8 w-8 mx-auto mb-4 text-destructive" />
          <p>Submission not found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{submission.checklist_name}</h1>
          <p className="text-muted-foreground">
            Updated today at {new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={handleExportPDF}>
            <Download className="h-4 w-4 mr-2" />
            Export as PDF
          </Button>
          
          {/* Supervisor Actions */}
          {user?.role === 'supervisor' && submission.status === 'pending' && (
            <>
              <Button 
                size="sm" 
                className="bg-green-600 hover:bg-green-700"
                onClick={handleApprove}
              >
                <ThumbsUp className="h-4 w-4 mr-2" />
                Approve Submission
              </Button>
              <Button 
                size="sm" 
                variant="destructive"
                onClick={handleReject}
              >
                <ThumbsDown className="h-4 w-4 mr-2" />
                Reject Submission
              </Button>
            </>
          )}
          
          
          <Button variant="outline" size="sm" onClick={() => navigate('/submissions')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Go Back
          </Button>
        </div>
      </div>

      {/* Submission Details */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="flex items-center gap-3">
              <MapPin className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm font-medium">Plant - Zone/Area</p>
                <p className="text-sm text-muted-foreground">
                  {submission.plant_name} - {submission.zone_name} / {submission.area_name}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Clock className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm font-medium">Shift</p>
                <p className="text-sm text-muted-foreground">{submission.shift}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <User className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm font-medium">Submitted By</p>
                <p className="text-sm text-muted-foreground">{submission.technician_name}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Calendar className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm font-medium">Assigned Date & Time</p>
                <p className="text-sm text-muted-foreground">
                  {new Date(submission.assigned_date).toLocaleDateString('en-US', { 
                    month: 'short', 
                    day: 'numeric', 
                    year: 'numeric' 
                  })} · {new Date(submission.assigned_date).toLocaleTimeString('en-US', { 
                    hour: 'numeric', 
                    minute: '2-digit' 
                  })}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Calendar className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm font-medium">Submission Date & Time</p>
                <p className="text-sm text-muted-foreground">
                  {new Date(submission.submitted_date).toLocaleDateString('en-US', { 
                    month: 'short', 
                    day: 'numeric', 
                    year: 'numeric' 
                  })} · {new Date(submission.submitted_date).toLocaleTimeString('en-US', { 
                    hour: 'numeric', 
                    minute: '2-digit' 
                  })}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <RefreshCw className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm font-medium">Last Synced</p>
                <p className="text-sm text-muted-foreground">{submission.last_synced}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Technician Remarks */}
      {submission.remarks && (
        <Card>
          <CardHeader>
            <CardTitle>Technician Remarks</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{submission.remarks}</p>
          </CardContent>
        </Card>
      )}

      {/* General Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>General</CardTitle>
            {submission.issues.filter(issue => issue.title.includes('General')).length > 0 && (
              <Badge variant="destructive">
                {submission.issues.filter(issue => issue.title.includes('General')).length} Issue Found
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Checkpoint Name</TableHead>
                <TableHead>Technician's Response</TableHead>
                <TableHead>Comment</TableHead>
                <TableHead>Photo</TableHead>
                {user?.role === 'supervisor' && <TableHead>Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {submission.general_questions.map((question) => {
                const response = submission.responses.general[question.id];
                const status = getResponseStatus(response);
                const comment = submission.responses.general[`${question.id}_comment`] || '';
                const hasImages = submission.responses.general[`${question.id}_images`]?.length > 0;
                const isNotOK = response === false;
                
                return (
                  <TableRow key={question.id}>
                    <TableCell className="font-medium">{question.title}</TableCell>
                    <TableCell>
                      <span className={status.color}>{status.text}</span>
                    </TableCell>
                    <TableCell>{comment || '-'}</TableCell>
                    <TableCell>
                      {hasImages && isNotOK ? (
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="text-green-600"
                          onClick={() => handleViewImages(submission.responses.general[`${question.id}_images`] || [])}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          View Images
                        </Button>
                      ) : '-'}
                    </TableCell>
                    {user?.role === 'supervisor' && (
                      <TableCell>
                        {isNotOK && (
                          <Button 
                            size="sm" 
                            className="bg-green-600 hover:bg-green-700"
                            onClick={() => handleMarkResolved(question.id)}
                          >
                            Mark Resolved
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Equipment Sections - One for each equipment */}
      {(() => {
        // Group equipment questions by equipment name
        const equipmentGroups = submission.equipment_questions.reduce((acc: any, question: any) => {
          const equipmentName = question.equipment || 'General Equipment';
          if (!acc[equipmentName]) {
            acc[equipmentName] = [];
          }
          acc[equipmentName].push(question);
          return acc;
        }, {});

        return Object.entries(equipmentGroups).map(([equipmentName, questions]: [string, any[]]) => {
          const equipmentIssues = submission.issues.filter(issue => 
            issue.title.includes(equipmentName) || issue.title.includes('Equipment')
          );
          
          return (
            <Card key={equipmentName}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Equipment - {equipmentName}</CardTitle>
                  {equipmentIssues.length > 0 && (
                    <Badge variant="destructive">
                      {equipmentIssues.length} Issue Found
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Parameter</TableHead>
                      <TableHead>Reading</TableHead>
                      <TableHead>Response</TableHead>
                      <TableHead>Comment</TableHead>
                      <TableHead>Photo</TableHead>
                      {user?.role === 'supervisor' && <TableHead>Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {questions.map((question) => {
                      const value = submission.responses.equipment[question.id];
                      const statusKey = `${question.id}_status`;
                      const status = getResponseStatus(submission.responses.general[statusKey]);
                      const comment = submission.responses.general[`${question.id}_comment`] || '';
                      const hasImages = submission.responses.general[`${question.id}_images`]?.length > 0;
                      const isNotOK = submission.responses.general[statusKey] === false;
                      
                      return (
                        <TableRow key={question.id}>
                          <TableCell className="font-medium">
                            {question.parameter}
                            {question.unit && ` (${question.unit})`}
                          </TableCell>
                          <TableCell>{value || '-'}</TableCell>
                          <TableCell>
                            <span className={status.color}>{status.text}</span>
                          </TableCell>
                          <TableCell>{comment || '-'}</TableCell>
                          <TableCell>
                            {hasImages && isNotOK ? (
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="text-green-600"
                                onClick={() => handleViewImages(submission.responses.general[`${question.id}_images`] || [])}
                              >
                                <Eye className="h-4 w-4 mr-1" />
                                View Images
                              </Button>
                            ) : '-'}
                          </TableCell>
                          {user?.role === 'supervisor' && (
                            <TableCell>
                              {isNotOK && (
                                <Button 
                                  size="sm" 
                                  className="bg-green-600 hover:bg-green-700"
                                  onClick={() => handleMarkResolved(question.id)}
                                >
                                  Mark Resolved
                                </Button>
                              )}
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          );
        });
      })()}

      {/* Image Viewer Modal */}
      <Dialog open={imageViewerOpen} onOpenChange={setImageViewerOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Attached Images</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {selectedImages.map((imageUrl, index) => (
              <div key={index} className="relative group">
                <img
                  src={imageUrl}
                  alt={`Attachment ${index + 1}`}
                  className="w-full h-48 object-cover rounded-lg border"
                />
                <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-opacity rounded-lg flex items-center justify-center">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => window.open(imageUrl, '_blank')}
                  >
                    <Eye className="h-4 w-4 mr-2" />
                    View Full Size
                  </Button>
                </div>
              </div>
            ))}
          </div>
          {selectedImages.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              No images found
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
