import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Camera, Save, Send, AlertTriangle, Loader2, ArrowLeft, ArrowRight, CheckCircle, XCircle, X } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface ChecklistFormProps {
  checklistId?: string;
}

interface ChecklistData {
  id: string;
  name: string;
  plant_name: string;
  zone_name: string;
  general_questions: any[];
  equipment_questions: any[];
}

export const ChecklistForm: React.FC<ChecklistFormProps> = ({ checklistId: propChecklistId }) => {
  const { id: paramChecklistId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const checklistId = propChecklistId || paramChecklistId;
  const assignmentId = searchParams.get('assignment');
  
  const [checklist, setChecklist] = useState<ChecklistData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currentPage, setCurrentPage] = useState(0); // 0: General, 1: Equipment, 2: Remarks
  const [responses, setResponses] = useState<Record<string, any>>({});
  const [equipmentValues, setEquipmentValues] = useState<Record<string, string>>({});
  const [remarks, setRemarks] = useState<string>('');
  const [autoSaveTimeout, setAutoSaveTimeout] = useState<NodeJS.Timeout | null>(null);
  const [draftLoaded, setDraftLoaded] = useState<boolean>(false);
  const [alreadySubmitted, setAlreadySubmitted] = useState<boolean>(false);
  const [autoSaving, setAutoSaving] = useState<boolean>(false);
  const [uploadingImages, setUploadingImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (checklistId) {
      fetchChecklist();
    }
  }, [checklistId]);

  // Load existing draft when checklist is loaded (only once)
  useEffect(() => {
    if (checklist && user && !draftLoaded) {
      loadExistingDraft();
    }
  }, [checklist, user, draftLoaded]);

  // Reset draft loaded flag when checklist changes
  useEffect(() => {
    setDraftLoaded(false);
  }, [checklistId]);

  // Check if checklist is already submitted
  useEffect(() => {
    if (checklist && user) {
      checkIfAlreadySubmitted();
    }
  }, [checklist, user]);

  // Equipment toggles will only be set when user enters values and selects OK/Not OK

  const checkIfAlreadySubmitted = async () => {
    if (!checklist || !user) return;
    
    try {
      const { data: existingSubmission } = await supabase
        .from('submissions')
        .select('id, status, responses')
        .eq('checklist_id', checklist.id)
        .eq('technician_id', user.id)
        .neq('status', 'draft')
        .single();

      if (existingSubmission && !(existingSubmission.responses as any)?.isDraft) {
        setAlreadySubmitted(true);
        toast({
          title: 'Checklist already submitted',
          description: 'This checklist has already been submitted and cannot be modified',
          variant: 'destructive',
        });
      }
    } catch (error) {
      // No existing submission found, that's fine
      console.log('No existing submission found');
    }
  };

  const loadExistingDraft = async () => {
    if (!checklist || !user) return;
    
    try {
      // Try to find a draft by checking for submissions with isDraft flag in responses
      const { data: submissions, error } = await supabase
        .from('submissions')
        .select('responses')
        .eq('checklist_id', checklist.id)
        .eq('technician_id', user.id)
        .eq('status', 'pending'); // Use pending status for now

      if (error) {
        console.error('Error loading draft:', error);
        return;
      }

      // Find the draft by checking if responses contain isDraft flag
      const draft = submissions?.find(sub => 
        sub.responses && 
        typeof sub.responses === 'object' && 
        'isDraft' in sub.responses
      );

      if (!draft) {
        return; // No draft exists, that's fine
      }

      if (draft.responses) {
        const responses = draft.responses as any;
        
        // Load general responses
        if (responses.general) {
          setResponses(responses.general);
        }
        
        // Load equipment values
        if (responses.equipment) {
          setEquipmentValues(responses.equipment);
        }
        
        // Load remarks
        if (responses.remarks) {
          setRemarks(responses.remarks);
        }
        
        // Load current page
        if (responses.current_page !== undefined) {
          setCurrentPage(responses.current_page);
        }

        toast({
          title: 'Draft loaded',
          description: 'Your previous progress has been restored',
        });
      }
      
      setDraftLoaded(true); // Mark draft as loaded to prevent multiple loads
    } catch (error) {
      console.error('Error loading draft:', error);
      setDraftLoaded(true); // Mark as loaded even if error to prevent retries
    }
  };

  const fetchChecklist = async () => {
    try {
      const { data, error } = await supabase
        .from('checklists')
        .select(`
          *,
          plants(name),
          zones(name)
        `)
        .eq('id', checklistId)
        .eq('status', 'active')
        .single();

      if (error) throw error;

      if (data) {
        // If no questions exist, create sample questions
        let generalQuestions = data.general_questions || [];
        let equipmentQuestions = data.equipment_questions || [];

        if (!Array.isArray(generalQuestions) || generalQuestions.length === 0) {
          generalQuestions = [
            {
              id: 'housekeeping',
              type: 'toggle',
              title: 'House Keeping?',
              description: 'Is the work area clean and free of debris?'
            },
            {
              id: 'lighting',
              type: 'toggle', 
              title: 'Lighting?',
              description: 'Is the lighting adequate for safe operation?'
            },
            {
              id: 'safety',
              type: 'text',
              title: 'Safety?',
              description: 'Any safety observations or concerns?'
            }
          ];
        }

        // Only create sample equipment questions if the checklist is completely new and has no questions at all
        // If the checklist was intentionally created with 0 equipment questions, respect that
        if (!Array.isArray(equipmentQuestions)) {
          equipmentQuestions = [];
        }

        setChecklist({
          id: data.id,
          name: data.name,
          plant_name: data.plants?.name || 'Unknown',
          zone_name: data.zones?.name || 'All Zones',
          general_questions: generalQuestions as any[],
          equipment_questions: equipmentQuestions as any[],
        });
      }
    } catch (error) {
      console.error('Error fetching checklist:', error);
      toast({
        title: 'Error loading checklist',
        description: 'Failed to load checklist data',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResponseChange = (questionId: string, value: any) => {
    setResponses(prev => ({
      ...prev,
      [questionId]: value
    }));
    
    // Auto-save after 2 seconds of inactivity
    if (autoSaveTimeout) {
      clearTimeout(autoSaveTimeout);
    }
    
    const timeout = setTimeout(() => {
      if (!saving) { // Only auto-save if not already saving
        saveAsDraft(false); // Don't show toast for auto-save
      }
    }, 30000); // Changed to 30 seconds
    
    setAutoSaveTimeout(timeout);
  };

  const handleEquipmentValueChange = (equipmentId: string, value: string) => {
    setEquipmentValues(prev => ({
      ...prev,
      [equipmentId]: value
    }));
    
    // Auto-save
    if (autoSaveTimeout) {
      clearTimeout(autoSaveTimeout);
    }
    
    const timeout = setTimeout(() => {
      if (!saving) { // Only auto-save if not already saving
        saveAsDraft(false); // Don't show toast for auto-save
      }
    }, 30000); // Changed to 30 seconds
    
    setAutoSaveTimeout(timeout);
  };

  const handleRemarksChange = (value: string) => {
    setRemarks(value);
    
    // Auto-save
    if (autoSaveTimeout) {
      clearTimeout(autoSaveTimeout);
    }
    
    const timeout = setTimeout(() => {
      if (!saving) { // Only auto-save if not already saving
        saveAsDraft(false); // Don't show toast for auto-save
      }
    }, 30000); // Changed to 30 seconds
    
    setAutoSaveTimeout(timeout);
  };

  const handleImageUpload = async (questionId: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    
    // Check current image count and limit to 3 per question
    const currentImages = responses[`${questionId}_images`] || [];
    const remainingSlots = 3 - currentImages.length;
    
    if (remainingSlots <= 0) {
      toast({
        title: 'Image limit reached',
        description: 'Maximum 3 images allowed per question',
        variant: 'destructive',
      });
      return;
    }
    
    const filesToUpload = Array.from(files).slice(0, remainingSlots);
    
    setUploadingImages(prev => ({ ...prev, [questionId]: true }));
    
    try {
      const uploadedUrls: string[] = [];
      
      for (let i = 0; i < filesToUpload.length; i++) {
        const file = filesToUpload[i];
        const fileExt = file.name.split('.').pop();
        const fileName = `${questionId}_${Date.now()}_${i}.${fileExt}`;
        
        const { data, error } = await supabase.storage
          .from('checklist-images')
          .upload(fileName, file);
        
        if (error) throw error;
        
        const { data: { publicUrl } } = supabase.storage
          .from('checklist-images')
          .getPublicUrl(fileName);
        
        uploadedUrls.push(publicUrl);
      }
      
      // Update responses with uploaded image URLs
      const updatedImages = [...currentImages, ...uploadedUrls];
      
      handleResponseChange(`${questionId}_images`, updatedImages);
    
    toast({
        title: 'Images uploaded',
        description: `${uploadedUrls.length} image(s) attached successfully`,
      });
      
    } catch (error) {
      console.error('Error uploading images:', error);
    toast({
        title: 'Upload failed',
        description: 'Failed to upload images. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setUploadingImages(prev => ({ ...prev, [questionId]: false }));
    }
  };

  const handleImageRemove = async (questionId: string, imageUrl: string, imageIndex: number) => {
    try {
      // Extract filename from URL for deletion
      const urlParts = imageUrl.split('/');
      const fileName = urlParts[urlParts.length - 1];
      
      // Delete from storage
      const { error: deleteError } = await supabase.storage
        .from('checklist-images')
        .remove([fileName]);
      
      if (deleteError) {
        console.error('Error deleting image from storage:', deleteError);
      }
      
      // Remove from responses
      const currentImages = responses[`${questionId}_images`] || [];
      const updatedImages = currentImages.filter((_: any, index: number) => index !== imageIndex);
      
      handleResponseChange(`${questionId}_images`, updatedImages);
      
      toast({
        title: 'Image removed',
        description: 'Image has been deleted',
      });
      
    } catch (error) {
      console.error('Error removing image:', error);
      toast({
        title: 'Error removing image',
        description: 'Failed to remove image. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const getPageTitle = () => {
    switch (currentPage) {
      case 0: return 'General';
      case 1: return 'Equipment';
      case 2: return 'Remarks';
      default: return 'General';
    }
  };

  const getPageNumber = () => {
    switch (currentPage) {
      case 0: return '01';
      case 1: return '02';
      case 2: return '03';
      default: return '01';
    }
  };

  const getPageDescription = () => {
    switch (currentPage) {
      case 0: return 'Covers basic workplace safety and environment checks before starting operations.';
      case 1: return 'Equipment inspection and maintenance verification.';
      case 2: return 'Additional observations and final remarks.';
      default: return '';
    }
  };

  const saveAsDraft = async (showToast = true) => {
    if (!checklist || !user) return;
    
    setSaving(true);
    setAutoSaving(true);
    try {
      const draftData = {
          checklist_id: checklist.id,
          technician_id: user.id,
        responses: {
          general: responses,
          equipment: equipmentValues,
          remarks: remarks,
          current_page: currentPage,
          assignment_id: assignmentId // Store assignment ID in responses for tracking
        }
      };

      // First check if a draft already exists by looking for isDraft flag
      const { data: existingSubmissions } = await supabase
        .from('submissions')
        .select('id, responses')
        .eq('checklist_id', checklist.id)
        .eq('technician_id', user.id)
        .eq('status', 'pending');

      // Find existing draft by checking isDraft flag
      const existingDraft = existingSubmissions?.find(sub => 
        sub.responses && 
        typeof sub.responses === 'object' && 
        'isDraft' in sub.responses
      );

      let error;
      if (existingDraft) {
        // Update existing draft
        const { error: updateError } = await supabase
          .from('submissions')
          .update({
            responses: {
              ...draftData.responses,
              isDraft: true
            },
            submitted_at: new Date().toISOString(),
            sync_status: 'synced'
          })
          .eq('id', existingDraft.id);
        error = updateError;
      } else {
        // Create new draft
        const { error: insertError } = await supabase
          .from('submissions')
          .insert({
            ...draftData,
            status: 'pending',
            responses: {
              ...draftData.responses,
              isDraft: true
            },
            submitted_at: new Date().toISOString(),
          sync_status: 'synced'
        });
        error = insertError;
      }

      if (error) throw error;

      // Show toast only if manually saving
      if (showToast) {
      toast({
        title: 'Draft saved',
        description: 'Your progress has been saved. You can continue later.',
      });
      }
    } catch (error) {
      console.error('Error saving draft:', error);
      toast({
        title: 'Error saving draft',
        description: 'Failed to save your progress',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
      setAutoSaving(false);
    }
  };

  const submitChecklist = async () => {
    if (!checklist || !user) return;
    
    // Check if checklist has already been submitted by this technician
    const { data: existingSubmission } = await supabase
      .from('submissions')
      .select('id, status, responses')
      .eq('checklist_id', checklist.id)
      .eq('technician_id', user.id)
      .neq('status', 'draft')
      .single();

    if (existingSubmission && !(existingSubmission.responses as any)?.isDraft) {
      toast({
        title: 'Checklist already submitted',
        description: 'This checklist has already been submitted and cannot be submitted again',
        variant: 'destructive',
      });
      return;
    }
    
    // Validate all questions are completed
    const validationErrors: string[] = [];
    
    console.log('Full responses object for validation:', responses);
    
    // Check that all general questions are answered
    checklist.general_questions.forEach((question: any) => {
      if (question.type === 'toggle' && responses[question.id] === undefined) {
        validationErrors.push(`General: ${question.title} must be answered`);
      }
    });

    // Check that all equipment questions have values AND status (only if there are equipment questions)
    if (checklist.equipment_questions.length > 0) {
      checklist.equipment_questions.forEach((question: any) => {
        const hasValue = equipmentValues[question.id] && equipmentValues[question.id].trim() !== '';
        const hasStatus = responses[`${question.id}_status`] !== undefined;
        
        if (!hasValue) {
          validationErrors.push(`Equipment: ${question.parameter} value is required`);
        } else if (!hasStatus) {
          validationErrors.push(`Equipment: ${question.parameter} status (OK/Not OK) is required`);
        }
      });
    }
    
    // Check Not OK responses have comments and images (only for general questions)
    Object.entries(responses).forEach(([questionId, value]) => {
      if (value === false && !questionId.endsWith('_status')) {
        const comment = responses[`${questionId}_comment`];
        const images = responses[`${questionId}_images`];
        
        console.log('General validation check for question:', questionId, {
          value,
          comment,
          images,
          commentExists: !!comment,
          commentTrimmed: comment?.trim(),
          imagesLength: images?.length
        });
        
        if (!comment || comment.trim() === '') {
          const question = checklist.general_questions.find((q: any) => q.id === questionId);
          validationErrors.push(`${question?.title || 'Question'}: Comment is required for Not OK responses`);
        }
        
        if (!images || images.length === 0) {
          const question = checklist.general_questions.find((q: any) => q.id === questionId);
          validationErrors.push(`${question?.title || 'Question'}: At least one image is required for Not OK responses`);
        }
      }
    });

    // Check equipment questions for Not OK responses
    Object.entries(responses).forEach(([questionId, value]) => {
      if (questionId.endsWith('_status') && value === false) {
        const originalId = questionId.replace('_status', '');
        const comment = responses[`${originalId}_comment`];
        const images = responses[`${originalId}_images`];
        
        console.log('Equipment validation check for question:', originalId, {
          questionId,
          value,
          comment,
          images,
          commentExists: !!comment,
          commentTrimmed: comment?.trim(),
          imagesLength: images?.length
        });
        
        if (!comment || comment.trim() === '') {
          const question = checklist.equipment_questions.find((q: any) => q.id === originalId);
          validationErrors.push(`${question?.parameter || 'Equipment'}: Comment is required for Not OK responses`);
        }
        
        if (!images || images.length === 0) {
          const question = checklist.equipment_questions.find((q: any) => q.id === originalId);
          validationErrors.push(`${question?.parameter || 'Equipment'}: At least one image is required for Not OK responses`);
        }
      }
    });

    if (validationErrors.length > 0) {
      toast({
        title: 'Validation Error',
        description: validationErrors.join(', '),
        variant: 'destructive',
      });
      return;
    }
    
    setSaving(true);
    try {
      // Create submission
      const { data: submission, error: submissionError } = await supabase
        .from('submissions')
        .insert({
          checklist_id: checklist.id,
          technician_id: user.id,
          status: 'pending',
          responses: {
            general: responses,
            equipment: equipmentValues,
            remarks: remarks,
            current_page: currentPage,
            isDraft: false,
            assignment_id: assignmentId // Store assignment ID in responses for tracking
          },
          submitted_at: new Date().toISOString(),
          sync_status: 'synced'
        })
        .select()
        .single();

      if (submissionError) {
        console.error('Error creating submission:', submissionError);
        throw submissionError;
      }
      
      console.log('Submission created successfully:', submission);

      // Create issues for Not OK responses
      const issues = [];
      
      console.log('Checking for issues in responses:', responses);
      console.log('General questions:', checklist.general_questions);
      console.log('Equipment questions:', checklist.equipment_questions);
      
      // Check user authentication and permissions
      const { data: { user: authUser } } = await supabase.auth.getUser();
      console.log('Auth user:', authUser);
      console.log('Current user from context:', user);
      
      // Test if we can query issues table
      const { data: existingIssues, error: queryError } = await supabase
        .from('issues')
        .select('*')
        .limit(1);
        
      if (queryError) {
        console.error('Error querying issues table:', queryError);
      } else {
        console.log('Successfully queried issues table, found:', existingIssues?.length || 0, 'issues');
      }
      
      // Check general questions for Not OK responses
      Object.entries(responses).forEach(([questionId, value]) => {
        console.log(`Checking general question ${questionId}:`, { value, comment: responses[`${questionId}_comment`] });
        if (value === false && responses[`${questionId}_comment`]) {
          const question = checklist.general_questions.find((q: any) => q.id === questionId);
          console.log('Found general question for issue:', question);
          if (question) {
            issues.push({
              title: `Issue: ${question.title || 'General Question'}`,
              description: responses[`${questionId}_comment`],
              equipment_no: 'General',
              area_id: null, // Set to null to avoid foreign key constraint issues
              priority: 'medium',
              status: 'open',
              reported_by: user.id,
              submission_id: submission.id
            });
          }
        }
      });

      // Check equipment questions for Not OK responses
      Object.entries(responses).forEach(([questionId, value]) => {
        console.log(`Checking equipment question ${questionId}:`, { value, isStatus: questionId.includes('_status') });
        if (questionId.includes('_status') && value === false && responses[`${questionId.replace('_status', '_comment')}`]) {
          const originalId = questionId.replace('_status', '');
          const question = checklist.equipment_questions.find((q: any) => q.id === originalId);
          console.log('Found equipment question for issue:', question);
          if (question) {
            issues.push({
              title: `Equipment Issue: ${question.parameter || 'Equipment Parameter'}`,
              description: responses[`${originalId}_comment`],
              equipment_no: question.equipment || 'Unknown Equipment',
              area_id: null, // Set to null to avoid foreign key constraint issues
              priority: 'medium',
              status: 'open',
              reported_by: user.id,
              submission_id: submission.id
            });
          }
        }
      });

      // Insert issues if any
      console.log('Issues to create:', issues.length, issues);
      if (issues.length > 0) {
        console.log('Creating issues:', issues);
        console.log('User context:', { id: user.id, role: user.role, area_id: user.area_id });
        console.log('Submission context:', { id: submission.id });
        
        // Test with a simple issue first (without submission_id)
        const testIssue = {
          title: 'Test Issue',
          description: 'Test description',
          equipment_no: 'Test Equipment',
          area_id: null,
          priority: 'medium',
          status: 'open',
          reported_by: user.id
          // submission_id: submission.id // Commented out to test without it
        };
        
        console.log('Testing with simple issue (no submission_id):', testIssue);
        
        const { data: testResult, error: testError } = await supabase
          .from('issues')
          .insert([testIssue])
          .select();
          
        if (testError) {
          console.error('Test issue creation failed:', testError);
          console.error('Test error details:', {
            message: testError.message,
            details: testError.details,
            hint: testError.hint,
            code: testError.code
          });
        } else {
          console.log('Test issue created successfully:', testResult);
        }
        
        const { data: insertedIssues, error: issuesError } = await supabase
          .from('issues')
          .insert(issues)
          .select();

        if (issuesError) {
          console.error('Error creating issues:', issuesError);
          console.error('Error details:', {
            message: issuesError.message,
            details: issuesError.details,
            hint: issuesError.hint,
            code: issuesError.code
          });
          toast({
            title: 'Warning',
            description: `Issues were detected but could not be saved: ${issuesError.message}`,
            variant: 'destructive',
          });
        } else {
          console.log('Successfully created issues:', insertedIssues);
          toast({
            title: 'Issues Reported',
            description: `${issues.length} issue(s) have been reported and will be reviewed.`,
          });
        }
      } else {
        console.log('No issues detected to create');
      }

      // Delete draft if it exists (look for isDraft flag)
      const { data: draftSubmissions } = await supabase
        .from('submissions')
        .select('id, responses')
        .eq('checklist_id', checklist.id)
        .eq('technician_id', user.id)
        .eq('status', 'pending');

      const draftToDelete = draftSubmissions?.find(sub => 
        sub.responses && 
        typeof sub.responses === 'object' && 
        'isDraft' in sub.responses
      );

      if (draftToDelete) {
        await supabase
          .from('submissions')
          .delete()
          .eq('id', draftToDelete.id);
      }

      // Update assignment status to in_progress if assignmentId exists
      // The assignment will be marked as completed only after approval
      if (assignmentId) {
        const { error: assignmentError } = await supabase
          .from('checklist_assignments')
          .update({ 
            status: 'in_progress'
          })
          .eq('id', assignmentId);

        if (assignmentError) {
          console.error('Error updating assignment:', assignmentError);
        }
      }

      toast({
        title: 'Checklist submitted',
        description: `Your checklist has been submitted for review${issues.length > 0 ? ` with ${issues.length} issue(s) reported` : ''}`,
      });

      navigate('/submissions');
    } catch (error) {
      console.error('Error submitting checklist:', error);
      toast({
        title: 'Error submitting checklist',
        description: 'Failed to submit checklist',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const renderToggleQuestion = (question: any, index: number) => {
    const isNotOK = responses[question.id] === false;
    
    return (
      <div key={question.id} className="space-y-4">
        <div>
          <Label className="text-base font-semibold">
            Question {index + 1}.{index + 1}: {question.title}
          </Label>
          <p className="text-sm text-muted-foreground mt-1">
            {question.description}
          </p>
        </div>
        
        <div className="flex gap-4">
          <Button
            variant={responses[question.id] === true ? 'default' : 'outline'}
            size="lg"
            className={`flex-1 h-16 text-base rounded-xl ${
              responses[question.id] === true 
                ? 'bg-green-100 text-green-800 border-green-300' 
                : 'hover:bg-green-50 hover:text-green-800'
            }`}
            onClick={() => handleResponseChange(question.id, true)}
          >
            <CheckCircle className="h-5 w-5 mr-2" />
            OK
          </Button>
          <Button
            variant={responses[question.id] === false ? 'destructive' : 'outline'}
            size="lg"
            className={`flex-1 h-16 text-base rounded-xl ${
              responses[question.id] === false 
                ? 'bg-red-100 text-red-800 border-red-300' 
                : 'hover:bg-red-50 hover:text-red-800'
            }`}
            onClick={() => handleResponseChange(question.id, false)}
          >
            <XCircle className="h-5 w-5 mr-2" />
            Not OK
          </Button>
      </div>

        {isNotOK && (
          <div className="space-y-2 p-4 bg-red-50 border border-red-200 rounded-xl">
            <Label className="text-sm font-medium text-red-800">Comment and Attachments *</Label>
            <Textarea
              placeholder="Write your Comment here..."
              className="min-h-[100px] text-sm rounded-xl"
              value={responses[`${question.id}_comment`] || ''}
              onChange={(e) => handleResponseChange(`${question.id}_comment`, e.target.value)}
            />
            <div className="space-y-2">
              <input
                type="file"
                id={`image-upload-${question.id}`}
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => handleImageUpload(question.id, e.target.files)}
              />
              <Button 
                variant="outline" 
                size="sm" 
                className="border-red-300 text-red-700 hover:bg-red-100 text-sm rounded-lg"
                onClick={() => document.getElementById(`image-upload-${question.id}`)?.click()}
                disabled={uploadingImages[question.id] || (responses[`${question.id}_images`] || []).length >= 3}
              >
                <Camera className="h-4 w-4 mr-2" />
                {uploadingImages[question.id] ? 'Uploading...' : `Attach Images (${(responses[`${question.id}_images`] || []).length}/3)`}
              </Button>
              
              {/* Show uploaded images with remove buttons */}
              {responses[`${question.id}_images`] && responses[`${question.id}_images`].length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {responses[`${question.id}_images`].map((imageUrl: string, index: number) => (
                    <div key={index} className="relative group">
                      <img
                        src={imageUrl}
                        alt={`Attachment ${index + 1}`}
                        className="w-16 h-16 object-cover rounded-lg border"
                      />
                      <button
                        onClick={() => handleImageRemove(question.id, imageUrl, index)}
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs hover:bg-red-600 transition-colors"
                      >
                        <X className="h-3 w-3" />
                      </button>
                  </div>
                  ))}
                  </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderTextQuestion = (question: any, index: number) => {
    return (
      <div key={question.id} className="space-y-4">
        <div>
          <Label className="text-base font-semibold">
            Question {index + 1}.{index + 1}: {question.title}
          </Label>
          <p className="text-sm text-muted-foreground mt-1">
            {question.description}
          </p>
        </div>
        
                <Textarea
                  placeholder="Enter your observations..."
                  value={responses[question.id] || ''}
                  onChange={(e) => handleResponseChange(question.id, e.target.value)}
          className="min-h-[120px] text-sm rounded-xl"
                />
            </div>
    );
  };

  const renderCurrentPage = () => {
    switch (currentPage) {
      case 0: // General
        return (
          <Card className="form-section rounded-xl">
            <CardHeader>
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-green-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
                  {getPageNumber()}
                </div>
                <div>
                  <CardTitle className="text-xl">{getPageTitle()}</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {getPageDescription()}
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-8">
              {checklist.general_questions.map((question: any, index: number) => (
                question.type === 'toggle' 
                  ? renderToggleQuestion(question, index)
                  : renderTextQuestion(question, index)
          ))}
        </CardContent>
      </Card>
        );
      
      case 1: // Equipment
        const groupedEquipment = checklist.equipment_questions.reduce((acc: any, question: any) => {
          const category = question.equipment || 'General';
          if (!acc[category]) {
            acc[category] = [];
          }
          acc[category].push(question);
          return acc;
        }, {});

        return (
          <Card className="form-section rounded-xl">
        <CardHeader>
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
                  {getPageNumber()}
                </div>
                <div>
                  <CardTitle className="text-xl">{getPageTitle()}</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {getPageDescription()}
                  </p>
                </div>
              </div>
        </CardHeader>
        <CardContent className="space-y-6">
              {checklist.equipment_questions.length === 0 ? (
                <div className="text-center py-12">
                  <div className="text-muted-foreground mb-4">
                    <CheckCircle className="h-12 w-12 mx-auto mb-4 text-green-500" />
                    <h3 className="text-lg font-semibold mb-2">No Equipment Questions</h3>
                    <p className="text-sm">
                      This checklist doesn't have any equipment-specific questions. 
                      You can proceed to the next section.
                    </p>
                  </div>
                </div>
              ) : (
                <Accordion type="multiple" className="w-full">
                  {Object.entries(groupedEquipment).map(([category, questions]: [string, any[]]) => (
                    <AccordionItem key={category} value={category} className="border rounded-xl mb-4">
                      <AccordionTrigger className="px-6 py-4 hover:no-underline">
                        <div className="flex items-center gap-3">
                          <Badge variant="outline" className="text-sm">
                            {category}
                          </Badge>
                          <span className="text-lg font-medium">
                            {category} Equipment ({questions.length} items)
                          </span>
                </div>
                      </AccordionTrigger>
                      <AccordionContent className="px-6 pb-6">
                        <div className="space-y-6">
                          {questions.map((question: any, index: number) => (
                            <div key={question.id} className="space-y-4 p-4 border border-gray-200 rounded-xl">
              <div>
                <Label className="text-base font-semibold">
                  {question.parameter}
                  {question.unit && ` (${question.unit})`}
                  </Label>
                <p className="text-sm text-muted-foreground mt-1">
                  {question.equipment} - {question.parameter}
                </p>
                        </div>
                              
                              <div className="space-y-4">
                                {question.type === 'numeric' ? (
                                  <div className="flex items-center gap-2">
                      <Input
                        type="number"
                                      placeholder={`Enter ${question.parameter.toLowerCase()} value`}
                                      value={equipmentValues[question.id] || ''}
                                      onChange={(e) => handleEquipmentValueChange(question.id, e.target.value)}
                                      className="text-sm flex-1 rounded-xl"
                                    />
                                    {question.unit && (
                        <span className="text-sm text-muted-foreground whitespace-nowrap">
                                        {question.unit}
                        </span>
                      )}
                    </div>
                                ) : question.type === 'select' ? (
                                  <Select
                                    value={equipmentValues[question.id] || ''}
                                    onValueChange={(value) => handleEquipmentValueChange(question.id, value)}
                                  >
                                    <SelectTrigger className="text-sm rounded-xl">
                                      <SelectValue placeholder={`Select ${question.parameter.toLowerCase()}`} />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="normal">Normal</SelectItem>
                                      <SelectItem value="warning">Warning</SelectItem>
                                      <SelectItem value="critical">Critical</SelectItem>
                                      <SelectItem value="good">Good</SelectItem>
                                      <SelectItem value="poor">Poor</SelectItem>
                                    </SelectContent>
                                  </Select>
                                ) : (
                                  <Input
                                    placeholder={`Enter ${question.parameter.toLowerCase()} value`}
                                    value={equipmentValues[question.id] || ''}
                                    onChange={(e) => handleEquipmentValueChange(question.id, e.target.value)}
                                    className="text-sm rounded-xl"
                                  />
                                )}
                                
                                {/* Only show OK/Not OK toggles if a value has been entered */}
                                {equipmentValues[question.id] && equipmentValues[question.id].trim() !== '' && (
                                  <div className="flex gap-4">
                                    <Button
                                      variant={responses[`${question.id}_status`] === true ? 'default' : 'outline'}
                                      size="lg"
                                      className={`flex-1 h-16 text-base rounded-xl ${
                                        responses[`${question.id}_status`] === true 
                                          ? 'bg-green-100 text-green-800 border-green-300' 
                                          : 'hover:bg-green-50 hover:text-green-800'
                                      }`}
                                      onClick={() => handleResponseChange(`${question.id}_status`, true)}
                                    >
                                      <CheckCircle className="h-5 w-5 mr-2" />
                                      OK
                                    </Button>
                                    <Button
                                      variant={responses[`${question.id}_status`] === false ? 'destructive' : 'outline'}
                                      size="lg"
                                      className={`flex-1 h-16 text-base rounded-xl ${
                                        responses[`${question.id}_status`] === false 
                                          ? 'bg-red-100 text-red-800 border-red-300' 
                                          : 'hover:bg-red-50 hover:text-red-800'
                                      }`}
                                      onClick={() => handleResponseChange(`${question.id}_status`, false)}
                                    >
                                      <XCircle className="h-5 w-5 mr-2" />
                                      Not OK
                                    </Button>
                    </div>
                                )}

                                {responses[`${question.id}_status`] === false && (
                                  <div className="space-y-2 p-4 bg-red-50 border border-red-200 rounded-xl">
                                    <Label className="text-sm font-medium text-red-800">Comment and Attachments *</Label>
                                    <Textarea
                                      placeholder="Write your Comment here..."
                                      className="min-h-[100px] text-sm rounded-xl"
                                      value={responses[`${question.id}_comment`] || ''}
                                      onChange={(e) => handleResponseChange(`${question.id}_comment`, e.target.value)}
                                    />
                                    <div className="space-y-2">
                                      <input
                                        type="file"
                                        id={`image-upload-equipment-${question.id}`}
                                        accept="image/*"
                                        multiple
                                        className="hidden"
                                        onChange={(e) => handleImageUpload(question.id, e.target.files)}
                                      />
                                      <Button 
                                        variant="outline" 
                                        size="sm" 
                                        className="border-red-300 text-red-700 hover:bg-red-100 text-sm rounded-lg"
                                        onClick={() => document.getElementById(`image-upload-equipment-${question.id}`)?.click()}
                                        disabled={uploadingImages[question.id] || (responses[`${question.id}_images`] || []).length >= 3}
                                      >
                                        <Camera className="h-4 w-4 mr-2" />
                                        {uploadingImages[question.id] ? 'Uploading...' : `Attach Images (${(responses[`${question.id}_images`] || []).length}/3)`}
                                      </Button>
                                      
                                      {/* Show uploaded images with remove buttons */}
                                      {responses[`${question.id}_images`] && responses[`${question.id}_images`].length > 0 && (
                                        <div className="flex flex-wrap gap-2 mt-2">
                                          {responses[`${question.id}_images`].map((imageUrl: string, index: number) => (
                                            <div key={index} className="relative group">
                                              <img
                                                src={imageUrl}
                                                alt={`Attachment ${index + 1}`}
                                                className="w-16 h-16 object-cover rounded-lg border"
                                              />
                                              <button
                                                onClick={() => handleImageRemove(question.id, imageUrl, index)}
                                                className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs hover:bg-red-600 transition-colors"
                                              >
                                                <X className="h-3 w-3" />
                                              </button>
              </div>
            ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              )}
        </CardContent>
      </Card>
        );

      case 2: // Remarks
        return (
          <Card className="form-section rounded-xl">
        <CardHeader>
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-purple-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
                  {getPageNumber()}
                </div>
                <div>
                  <CardTitle className="text-xl">{getPageTitle()}</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {getPageDescription()}
                  </p>
                </div>
              </div>
        </CardHeader>
            <CardContent className="space-y-6">
            <div className="space-y-2">
                <Label className="text-base font-semibold">Additional Remarks</Label>
                <p className="text-sm text-muted-foreground">
                  Add any additional observations or notes about the inspection.
                </p>
                <Textarea
                  placeholder="Enter any additional remarks or observations..."
                  value={remarks}
                  onChange={(e) => handleRemarksChange(e.target.value)}
                  className="min-h-[200px] text-sm rounded-xl"
                />
                  </div>
            </CardContent>
          </Card>
        );
      
      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p>Loading checklist...</p>
                </div>
            </div>
    );
  }

  if (!checklist) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <AlertTriangle className="h-8 w-8 mx-auto mb-4 text-destructive" />
          <p>Checklist not found</p>
              </div>
      </div>
    );
  }

  if (alreadySubmitted) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <CheckCircle className="h-8 w-8 mx-auto mb-4 text-green-600" />
          <h2 className="text-xl font-semibold mb-2">Checklist Already Submitted</h2>
          <p className="text-muted-foreground mb-4">
            This checklist has already been submitted and cannot be modified.
          </p>
          <Button onClick={() => navigate('/submissions')}>
            View Submissions
          </Button>
                </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 max-w-4xl mx-auto fade-in p-4 sm:p-6">
      {/* Header with Progress */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
          <h1 className="text-2xl sm:text-3xl font-bold">{checklist.name}</h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            Updated today at {new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
          </p>
          <p className="text-sm text-muted-foreground">
            {checklist.name} &gt; {getPageTitle()}
          </p>
                </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {autoSaving && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-green-600"></div>
              Auto-saving...
              </div>
          )}
                <Button variant="outline" size="sm" className="w-full sm:w-auto">
                  <Camera className="h-4 w-4 mr-2" />
            Add Log Entry
                </Button>
          <Button size="sm" className="bg-green-600 hover:bg-green-700 w-full sm:w-auto" onClick={() => saveAsDraft(true)}>
            <Save className="h-4 w-4 mr-2" />
            Save Draft
                </Button>
              </div>
            </div>

      {/* Progress Bar */}
      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span>Progress</span>
          <span>{Math.round(((currentPage + 1) / 3) * 100)}%</span>
          </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div 
            className="bg-green-600 h-2 rounded-full transition-all duration-300"
            style={{ 
              width: `${Math.round(((currentPage + 1) / 3) * 100)}%` 
            }}
          ></div>
                  </div>
            </div>

      {/* Navigation Buttons */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <Button variant="destructive" size="sm" onClick={() => navigate('/dashboard')} className="w-full sm:w-auto">
            <AlertTriangle className="h-4 w-4 mr-2" />
            Exit Checklist
        </Button>
          <Button variant="outline" size="sm" onClick={() => setCurrentPage(Math.max(0, currentPage - 1))} className="w-full sm:w-auto">
            Go Back
          </Button>
              </div>
              
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {currentPage > 0 && (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setCurrentPage(currentPage - 1)}
              className="w-full sm:w-auto"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Previous
        </Button>
          )}
          
          {currentPage < 2 && (
            <Button 
              size="sm" 
              className="bg-green-600 hover:bg-green-700 w-full sm:w-auto"
              onClick={() => setCurrentPage(currentPage + 1)}
            >
              Next
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          )}
          
          {currentPage === 2 && (
            <Button 
              size="sm" 
              className="bg-green-600 hover:bg-green-700 w-full sm:w-auto"
              onClick={submitChecklist}
            >
              <Send className="h-4 w-4 mr-2" />
              Submit Checklist
            </Button>
          )}
      </div>
              </div>
              
      {/* Current Page Content */}
      {renderCurrentPage()}
    </div>
  );
};
