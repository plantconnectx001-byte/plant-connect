import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Play, 
  ArrowLeft, 
  MapPin, 
  Clock, 
  Calendar, 
  Users, 
  ClipboardList, 
  CheckCircle, 
  AlertTriangle,
  RefreshCw,
  Cloud
} from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from '@/hooks/use-toast';

interface ChecklistDetails {
  id: string;
  name: string;
  plant_name: string;
  zone_name: string;
  area_name: string;
  shift: string;
  due_date: string;
  assigned_by_name: string;
  status: string;
  last_synced: string;
  instructions?: string;
  total_items: number;
  completed_items: number;
  issues_count: number;
  categories: {
    name: string;
    total: number;
    completed: number;
  }[];
  // Additional fields for manager view
  general_questions?: any[];
  equipment_questions?: any[];
  type?: string;
  frequency?: string;
}

export const ChecklistView = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const assignmentId = searchParams.get('assignment');
  const viewMode = searchParams.get('view') === 'true';
  
  const [checklist, setChecklist] = useState<ChecklistDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [submissionsData, setSubmissionsData] = useState<any[]>([]);

  useEffect(() => {
    if (id) {
      fetchChecklistDetails();
    }
  }, [id, assignmentId]);

  const fetchChecklistDetails = async () => {
    try {
      setLoading(true);
      
      // Fetch checklist details
      const { data: checklistData, error: checklistError } = await supabase
        .from('checklists')
        .select(`
          *,
          plants(name),
          zones(name)
        `)
        .eq('id', id)
        .single();

      if (checklistError) {
        console.error('Checklist fetch error:', checklistError);
        throw checklistError;
      }

      if (!checklistData) {
        throw new Error('Checklist not found');
      }

      // Get assignment details if assignmentId is provided
      let assignment = null;
      if (assignmentId) {
        const { data: assignmentData } = await supabase
          .from('checklist_assignments')
          .select(`
            *,
            profiles!checklist_assignments_assigned_by_fkey(name)
          `)
          .eq('id', assignmentId)
          .single();
        assignment = assignmentData;
      }

      // For managers, show plant-level statistics instead of user-specific progress
      let submission = null;
      let submissionsData = [];
      
      if (user?.role === 'manager') {
        // Managers see plant-level statistics
        const { data: allSubmissionsData } = await supabase
          .from('submissions')
          .select(`
            id,
            responses,
            status,
            technician_id
          `)
          .eq('checklist_id', id)
          .in('status', ['pending', 'draft', 'approved', 'rejected']);
        
        submissionsData = allSubmissionsData || [];
        setSubmissionsData(allSubmissionsData || []);
        // For managers, we'll calculate overall statistics, not user-specific progress
      } else {
        // For other roles, show user-specific progress
        const { data: userSubmissionsData } = await supabase
          .from('submissions')
          .select(`
            id,
            responses,
            status
          `)
          .eq('checklist_id', id)
          .eq('technician_id', user?.id)
          .in('status', ['pending', 'draft']);

        submissionsData = userSubmissionsData || [];
        setSubmissionsData(userSubmissionsData || []);
        submission = submissionsData?.[0];
      }
      
      // Get real data from checklist questions
      const generalQuestions = Array.isArray(checklistData.general_questions) ? checklistData.general_questions : [];
      const equipmentQuestions = Array.isArray(checklistData.equipment_questions) ? checklistData.equipment_questions : [];
      const totalItems = generalQuestions.length + equipmentQuestions.length;
      
      console.log('Found submissions:', submissionsData);
      console.log('Selected submission:', submission);
      console.log('General questions count:', generalQuestions.length);
      console.log('Equipment questions count:', equipmentQuestions.length);
      console.log('Total items:', totalItems);
      
      let completedItems = 0;
      let issuesCount = 0;
      let generalCompleted = 0;
      let equipmentCompleted = 0;

      if (user?.role === 'manager') {
        // For managers, show plant-level statistics
        const totalSubmissions = submissionsData.length;
        const completedSubmissions = submissionsData.filter(s => s.status === 'approved').length;
        const pendingSubmissions = submissionsData.filter(s => s.status === 'pending' || s.status === 'draft').length;
        
        // Calculate average completion rate across all submissions
        if (totalSubmissions > 0) {
          completedItems = Math.round((completedSubmissions / totalSubmissions) * totalItems);
        }
        
        // Count total issues across all submissions
        submissionsData.forEach(sub => {
          const responses = (sub.responses as any) || {};
          if (responses.general && typeof responses.general === 'object') {
            issuesCount += Object.values(responses.general).filter(value => value === false).length;
          }
        });
        
        // For managers, show overall statistics rather than individual progress
        generalCompleted = Math.round((completedSubmissions / totalSubmissions) * generalQuestions.length) || 0;
        equipmentCompleted = Math.round((completedSubmissions / totalSubmissions) * equipmentQuestions.length) || 0;
        
        console.log('Manager view - Total submissions:', totalSubmissions, 'Completed:', completedSubmissions);
        console.log('Manager view - Average completion:', completedItems, '/', totalItems);
      } else {
        // For other roles, show user-specific progress
        const responses = (submission?.responses as any) || {};
        console.log('Submission responses:', responses);
        
        // Count completed general questions from draft data
        if (responses.general && typeof responses.general === 'object') {
          // Count only the actual question responses, not comments or images
          const generalQuestionIds = generalQuestions.map((q: any) => q.id);
          const generalResponses = Object.keys(responses.general).filter(key => 
            generalQuestionIds.includes(key) && 
            responses.general[key] !== undefined && 
            responses.general[key] !== null
          );
          generalCompleted = generalResponses.length;
          completedItems += generalCompleted;
          
          console.log('General responses found:', generalResponses);
          console.log('General completed:', generalCompleted);
          
          // Count issues from Not OK responses
          issuesCount += Object.values(responses.general).filter(value => value === false).length;
        }
        
        // Count completed equipment questions from draft data
        // Equipment is only considered completed if it has BOTH a value AND a status
        if (responses.general && typeof responses.general === 'object' && responses.equipment && typeof responses.equipment === 'object') {
          const equipmentQuestionIds = equipmentQuestions.map((q: any) => q.id);
          
          // Count equipment that has both a value AND a status
          const completedEquipment = equipmentQuestionIds.filter(questionId => {
            const hasValue = responses.equipment[questionId] && responses.equipment[questionId].trim() !== '';
            const hasStatus = responses.general[`${questionId}_status`] !== undefined && responses.general[`${questionId}_status`] !== null;
            return hasValue && hasStatus;
          });
          
          equipmentCompleted = completedEquipment.length;
          completedItems += equipmentCompleted;
          
          console.log('Equipment question IDs:', equipmentQuestionIds);
          console.log('Equipment values:', responses.equipment);
          console.log('Equipment status responses:', Object.keys(responses.general).filter(key => key.endsWith('_status')));
          console.log('Completed equipment (has both value and status):', completedEquipment);
          console.log('Equipment completed:', equipmentCompleted);
        }
        
        // Also check if equipment values are stored separately
        if (responses.equipment && typeof responses.equipment === 'object') {
          console.log('Equipment values object:', responses.equipment);
        }

        console.log('Final counts - Total items:', totalItems, 'Completed items:', completedItems);
        console.log('General:', generalCompleted, '/', generalQuestions.length);
        console.log('Equipment:', equipmentCompleted, '/', equipmentQuestions.length);
      }
      
      // Create real categories from checklist questions with actual draft progress
      const categoryList = [
        { 
          name: 'General', 
          total: generalQuestions.length, 
          completed: generalCompleted
        },
        { 
          name: 'Equipment', 
          total: equipmentQuestions.length, 
          completed: equipmentCompleted
        }
      ];

      const checklistDetails: ChecklistDetails = {
        id: checklistData.id,
        name: checklistData.name,
        plant_name: checklistData.plants?.name || 'Unknown Plant',
        zone_name: checklistData.zones?.name || 'All Zones',
        area_name: 'All Areas', // Default since areas are not directly linked to checklists
        shift: 'All Shifts', // Default
        due_date: assignment?.due_date || new Date().toISOString(),
        assigned_by_name: assignment?.profiles?.name || 'Supervisor',
        status: assignment?.status || 'pending',
        last_synced: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
        instructions: assignment?.instructions || null,
        total_items: totalItems,
        completed_items: completedItems,
        issues_count: issuesCount,
        categories: categoryList,
        // Add questions for manager view
        general_questions: generalQuestions,
        equipment_questions: equipmentQuestions,
        type: checklistData.type,
        frequency: checklistData.frequency
      };

      setChecklist(checklistDetails);

    } catch (error) {
      console.error('Error fetching checklist details:', error);
      console.error('Checklist ID:', id);
      console.error('Assignment ID:', assignmentId);
      toast({
        title: 'Error',
        description: `Failed to fetch checklist details: ${error.message || 'Unknown error'}`,
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary" className="bg-orange-100 text-orange-800">Pending</Badge>;
      case 'in_progress':
        return <Badge variant="secondary" className="bg-blue-100 text-blue-800">In Progress</Badge>;
      case 'completed':
        return <Badge variant="default" className="bg-green-100 text-green-800">Completed</Badge>;
      case 'overdue':
        return <Badge variant="destructive">Overdue</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const handleAttempt = () => {
    if (assignmentId) {
      navigate(`/checklists/${id}/execute?assignment=${assignmentId}`);
    } else {
      navigate(`/checklists/${id}/execute`);
    }
  };

  const handleGoBack = () => {
    navigate(-1);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!checklist) {
    return (
      <div className="text-center p-8">
        <h2 className="text-2xl font-bold mb-4">Checklist Not Found</h2>
        <p className="text-muted-foreground mb-4">The requested checklist could not be found.</p>
        <Button onClick={handleGoBack}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Go Back
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">{checklist.name}</h1>
          <p className="text-muted-foreground">
            {user?.role === 'manager' 
              ? 'Plant-level overview and statistics' 
              : `Updated today at ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
            }
          </p>
        </div>
        <div className="flex items-center gap-3">
          {!viewMode && user?.role !== 'manager' && (
            <Button 
              className="bg-green-600 hover:bg-green-700"
              onClick={handleAttempt}
            >
              <Play className="h-4 w-4 mr-2" />
              Start Checklist
            </Button>
          )}
          <Button variant="outline" onClick={handleGoBack}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Go Back
          </Button>
        </div>
      </div>

      {/* Checklist Details */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <MapPin className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm font-medium">Plant - Zone</p>
                <p className="text-sm text-muted-foreground">
                  {checklist.plant_name} - {checklist.zone_name}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <ClipboardList className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm font-medium">Checklist Type</p>
                <p className="text-sm text-muted-foreground capitalize">{checklist.type}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Clock className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm font-medium">Frequency</p>
                <p className="text-sm text-muted-foreground capitalize">{checklist.frequency}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {user?.role !== 'manager' && (
          <>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <Calendar className="h-5 w-5 text-green-600" />
                  <div>
                    <p className="text-sm font-medium">Due Date</p>
                    <p className="text-sm text-muted-foreground">{formatDate(checklist.due_date)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <Users className="h-5 w-5 text-green-600" />
                  <div>
                    <p className="text-sm font-medium">Assigned By</p>
                    <p className="text-sm text-muted-foreground">{checklist.assigned_by_name}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <ClipboardList className="h-5 w-5 text-green-600" />
                  <div>
                    <p className="text-sm font-medium">Status</p>
                    <div className="flex items-center gap-2">
                      {getStatusBadge(checklist.status)}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <RefreshCw className="h-5 w-5 text-green-600" />
                  <div>
                    <p className="text-sm font-medium">Last Synced</p>
                    <p className="text-sm text-muted-foreground">{checklist.last_synced}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}

        {user?.role === 'manager' && (
          <>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <Users className="h-5 w-5 text-green-600" />
                  <div>
                    <p className="text-sm font-medium">Total Submissions</p>
                    <p className="text-sm text-muted-foreground">
                      {submissionsData.length} across plant
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <div>
                    <p className="text-sm font-medium">Approved</p>
                    <p className="text-sm text-muted-foreground">
                      {submissionsData.filter(s => s.status === 'approved').length} submissions
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="h-5 w-5 text-orange-600" />
                  <div>
                    <p className="text-sm font-medium">Pending Review</p>
                    <p className="text-sm text-muted-foreground">
                      {submissionsData.filter(s => s.status === 'pending' || s.status === 'draft').length} submissions
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Instructions - Only show for non-managers */}
      {checklist.instructions && user?.role !== 'manager' && (
        <Card>
          <CardHeader>
            <CardTitle>Instructions / Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">{checklist.instructions}</p>
          </CardContent>
        </Card>
      )}

      {/* Progress Overview */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  {user?.role === 'manager' ? 'Total Questions' : 'Total Items'}
                </p>
                <p className="text-2xl font-bold">{checklist.total_items}</p>
              </div>
              <ClipboardList className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  {user?.role === 'manager' ? 'Avg. Completion' : 'Completed'}
                </p>
                <p className="text-2xl font-bold">{checklist.completed_items}</p>
              </div>
              <CheckCircle className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  {user?.role === 'manager' ? 'Total Issues' : 'Issues'}
                </p>
                <p className="text-2xl font-bold">{checklist.issues_count}</p>
              </div>
              <AlertTriangle className="h-8 w-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Category Progress */}
      <Card>
        <CardHeader>
          <CardTitle>
            {user?.role === 'manager' ? 'Plant Overview' : 'Checklist Categories'}
          </CardTitle>
          <CardDescription>
            {user?.role === 'manager' 
              ? 'Average completion rates across all submissions' 
              : 'Progress by category'
            }
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {checklist.categories.map((category) => (
              <div key={category.name} className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{category.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {user?.role === 'manager' 
                      ? `${category.completed}/${category.total} avg. completed`
                      : `${category.completed}/${category.total} completed`
                    }
                  </span>
                </div>
                <Progress 
                  value={(category.completed / category.total) * 100} 
                  className="h-2"
                />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Checklist Questions - Only show for managers */}
      {user?.role === 'manager' && (
        <Card>
          <CardHeader>
            <CardTitle>Checklist Questions</CardTitle>
            <CardDescription>Questions included in this checklist</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {/* General Questions */}
              {checklist.general_questions && checklist.general_questions.length > 0 && (
                <div>
                  <h4 className="font-semibold text-lg mb-3">General Questions ({checklist.general_questions.length})</h4>
                  <div className="space-y-2">
                    {checklist.general_questions.map((question: any, index: number) => {
                      // Try to find the question text in various possible fields
                      const questionText = question.question || question.text || question.label || question.title || 
                                        question.content || question.prompt || question.name || 
                                        (typeof question === 'string' ? question : null) ||
                                        `Question ${index + 1}`;
                      
                      return (
                        <div key={question.id || index} className="p-3 border border-border rounded-lg">
                          <p className="font-medium">{questionText}</p>
                          {question.type && (
                            <p className="text-sm text-muted-foreground mt-1">Type: {question.type}</p>
                          )}
                          {question.description && (
                            <p className="text-sm text-muted-foreground mt-1">{question.description}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Equipment Questions */}
              {checklist.equipment_questions && checklist.equipment_questions.length > 0 && (
                <div>
                  <h4 className="font-semibold text-lg mb-3">Equipment Questions ({checklist.equipment_questions.length})</h4>
                  <div className="space-y-2">
                    {checklist.equipment_questions.map((question: any, index: number) => {
                      // Try to find the question text in various possible fields
                      const questionText = question.question || question.text || question.label || question.title || 
                                        question.content || question.prompt || question.name || 
                                        (typeof question === 'string' ? question : null) ||
                                        `Equipment Question ${index + 1}`;
                      
                      return (
                        <div key={question.id || index} className="p-3 border border-border rounded-lg">
                          <p className="font-medium">{questionText}</p>
                          {question.equipment && question.equipment !== 'SHARED' && (
                            <p className="text-sm text-muted-foreground mt-1">Equipment: {question.equipment}</p>
                          )}
                          {question.type && (
                            <p className="text-sm text-muted-foreground mt-1">Type: {question.type}</p>
                          )}
                          {question.description && (
                            <p className="text-sm text-muted-foreground mt-1">{question.description}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {(!checklist.general_questions || checklist.general_questions.length === 0) && 
               (!checklist.equipment_questions || checklist.equipment_questions.length === 0) && (
                <p className="text-muted-foreground text-center py-4">No questions found in this checklist.</p>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
