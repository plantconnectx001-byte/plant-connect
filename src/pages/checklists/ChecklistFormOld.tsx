import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Camera, Save, Send, AlertTriangle, Loader2, ArrowLeft, ArrowRight, CheckCircle, XCircle } from 'lucide-react';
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

  useEffect(() => {
    if (checklistId) {
      fetchChecklist();
    }
  }, [checklistId]);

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
        setChecklist({
          id: data.id,
          name: data.name,
          plant_name: data.plants?.name || 'Unknown',
          zone_name: data.zones?.name || 'All Zones',
          general_questions: (data.general_questions as any[]) || [],
          equipment_questions: (data.equipment_questions as any[]) || [],
        });
        setNewIssue(prev => ({ ...prev, zone: data.zones?.name || 'All Zones' }));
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
      saveAsDraft();
    }, 2000);
    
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
      saveAsDraft();
    }, 2000);
    
    setAutoSaveTimeout(timeout);
  };

  const handleRemarksChange = (value: string) => {
    setRemarks(value);
    
    // Auto-save
    if (autoSaveTimeout) {
      clearTimeout(autoSaveTimeout);
    }
    
    const timeout = setTimeout(() => {
      saveAsDraft();
    }, 2000);
    
    setAutoSaveTimeout(timeout);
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

  const saveAsDraft = async () => {
    if (!checklist || !user) return;
    
    setSaving(true);
    try {
      const draftData = {
        checklist_id: checklist.id,
        technician_id: user.id,
        status: 'draft',
        responses: {
          general: responses,
          equipment: equipmentValues,
          remarks: remarks,
          currentPage: currentPage
        },
        sync_status: 'synced'
      };

      const { error } = await supabase
        .from('submissions')
        .upsert(draftData);

      if (error) throw error;

      // Show toast only if not auto-saving
      if (!autoSaveTimeout) {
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
    }
  };

  const submitChecklist = async () => {
    if (!checklist || !user) return;
    
    const requiredQuestions = [
      ...checklist.general_questions.filter((q: any) => q.required),
      ...checklist.equipment_questions.filter((q: any) => q.required)
    ];
    
    const missingResponses = requiredQuestions.filter((q: any) => !responses[q.id]);
    
    if (missingResponses.length > 0) {
      toast({
        title: 'Missing required responses',
        description: `Please complete ${missingResponses.length} required field(s)`,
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
          responses: responses,
          sync_status: 'synced'
        })
        .select()
        .single();

      if (submissionError) throw submissionError;

      // Create issues if any
      if (issues.length > 0) {
        const issueInserts = issues.map(issue => ({
          title: `Issue from ${checklist.name}`,
          description: issue.description,
          equipment_no: issue.equipment,
          priority: 'medium',
          status: 'open',
          reported_by: user.id,
          submission_id: submission.id
        }));

        const { error: issuesError } = await supabase
          .from('issues')
          .insert(issueInserts);

        if (issuesError) {
          console.error('Error creating issues:', issuesError);
        }
      }

      toast({
        title: 'Checklist submitted',
        description: 'Your checklist has been submitted for review',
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

  const renderToggleQuestion = (question: any, index: number) => {
    const isNotOK = responses[question.id] === false;
    
    return (
      <div key={question.id} className="space-y-4">
        <div>
          <Label className="text-lg font-semibold">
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
            className={`flex-1 h-16 text-lg ${
              responses[question.id] === true 
                ? 'bg-green-100 text-green-800 border-green-300' 
                : 'hover:bg-green-50'
            }`}
            onClick={() => handleResponseChange(question.id, true)}
          >
            <CheckCircle className="h-5 w-5 mr-2" />
            OK
          </Button>
          <Button
            variant={responses[question.id] === false ? 'destructive' : 'outline'}
            size="lg"
            className={`flex-1 h-16 text-lg ${
              responses[question.id] === false 
                ? 'bg-red-100 text-red-800 border-red-300' 
                : 'hover:bg-red-50'
            }`}
            onClick={() => handleResponseChange(question.id, false)}
          >
            <XCircle className="h-5 w-5 mr-2" />
            Not OK
          </Button>
        </div>

        {isNotOK && (
          <div className="space-y-2 p-4 bg-red-50 border border-red-200 rounded-lg">
            <Label className="text-sm font-medium text-red-800">Comment and Attachments *</Label>
            <Textarea
              placeholder="Write your Comment here..."
              className="min-h-[100px]"
              value={responses[`${question.id}_comment`] || ''}
              onChange={(e) => handleResponseChange(`${question.id}_comment`, e.target.value)}
            />
            <Button variant="outline" size="sm" className="border-red-300 text-red-700 hover:bg-red-100">
              <Camera className="h-4 w-4 mr-2" />
              Attach Images
            </Button>
          </div>
        )}
      </div>
    );
  };

  const renderTextQuestion = (question: any, index: number) => {
    return (
      <div key={question.id} className="space-y-4">
        <div>
          <Label className="text-lg font-semibold">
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
          className="min-h-[120px]"
        />
      </div>
    );
  };

  const renderCurrentPage = () => {
    switch (currentPage) {
      case 0: // General
        return (
          <Card className="form-section">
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
        return (
          <Card className="form-section">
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
            <CardContent className="space-y-8">
              {checklist.equipment_questions.map((question: any, index: number) => (
                <div key={question.id} className="space-y-4">
                  <div>
                    <Label className="text-lg font-semibold">
                      Question {index + 1}.{index + 1}: {question.title}
                    </Label>
                    <p className="text-sm text-muted-foreground mt-1">
                      {question.description}
                    </p>
                  </div>
                  
                  <div className="space-y-4">
                    <Input
                      placeholder="Enter equipment value..."
                      value={equipmentValues[question.id] || ''}
                      onChange={(e) => handleEquipmentValueChange(question.id, e.target.value)}
                      className="text-lg"
                    />
                    
                    <div className="flex gap-4">
                      <Button
                        variant={responses[`${question.id}_status`] === true ? 'default' : 'outline'}
                        size="lg"
                        className={`flex-1 h-16 text-lg ${
                          responses[`${question.id}_status`] === true 
                            ? 'bg-green-100 text-green-800 border-green-300' 
                            : 'hover:bg-green-50'
                        }`}
                        onClick={() => handleResponseChange(`${question.id}_status`, true)}
                      >
                        <CheckCircle className="h-5 w-5 mr-2" />
                        OK
                      </Button>
                      <Button
                        variant={responses[`${question.id}_status`] === false ? 'destructive' : 'outline'}
                        size="lg"
                        className={`flex-1 h-16 text-lg ${
                          responses[`${question.id}_status`] === false 
                            ? 'bg-red-100 text-red-800 border-red-300' 
                            : 'hover:bg-red-50'
                        }`}
                        onClick={() => handleResponseChange(`${question.id}_status`, false)}
                      >
                        <XCircle className="h-5 w-5 mr-2" />
                        Not OK
                      </Button>
                    </div>

                    {responses[`${question.id}_status`] === false && (
                      <div className="space-y-2 p-4 bg-red-50 border border-red-200 rounded-lg">
                        <Label className="text-sm font-medium text-red-800">Comment and Attachments *</Label>
                        <Textarea
                          placeholder="Write your Comment here..."
                          className="min-h-[100px]"
                          value={responses[`${question.id}_comment`] || ''}
                          onChange={(e) => handleResponseChange(`${question.id}_comment`, e.target.value)}
                        />
                        <Button variant="outline" size="sm" className="border-red-300 text-red-700 hover:bg-red-100">
                          <Camera className="h-4 w-4 mr-2" />
                          Attach Images
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        );
      
      case 2: // Remarks
        return (
          <Card className="form-section">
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
                <Label className="text-lg font-semibold">Additional Remarks</Label>
                <p className="text-sm text-muted-foreground">
                  Add any additional observations or notes about the inspection.
                </p>
                <Textarea
                  placeholder="Enter any additional remarks or observations..."
                  value={remarks}
                  onChange={(e) => handleRemarksChange(e.target.value)}
                  className="min-h-[200px]"
                />
              </div>
            </CardContent>
          </Card>
        );
      
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto fade-in">
      {/* Header with Progress */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{checklist.name}</h1>
          <p className="text-muted-foreground">
            Updated today at {new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
          </p>
          <p className="text-sm text-muted-foreground">
            {checklist.name} &gt; {getPageTitle()}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm">
            <Camera className="h-4 w-4 mr-2" />
            Add Log Entry
          </Button>
          <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={saveAsDraft}>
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
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="destructive" size="sm">
            <AlertTriangle className="h-4 w-4 mr-2" />
            Exit Checklist
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
            Go Back
          </Button>
        </div>
        
        <div className="flex items-center gap-3">
          {currentPage > 0 && (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setCurrentPage(currentPage - 1)}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Previous
            </Button>
          )}
          
          {currentPage < 2 && (
            <Button 
              size="sm" 
              className="bg-green-600 hover:bg-green-700"
              onClick={() => setCurrentPage(currentPage + 1)}
            >
              Next
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          )}
          
          {currentPage === 2 && (
            <Button 
              size="sm" 
              className="bg-green-600 hover:bg-green-700"
              onClick={submitChecklist}
            >
              <Send className="h-4 w-4 mr-2" />
              Submit Checklist
            </Button>
          )}
        </div>
      </div>

      {/* General Questions */}
      <Card className="form-section">
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-green-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
              01
            </div>
            <div>
              <CardTitle className="text-xl">General</CardTitle>
              <p className="text-sm text-muted-foreground">
                Covers basic workplace safety and environment checks before starting operations.
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-8">
          {checklist.general_questions.map((question: any, index: number) => (
            <div key={question.id} className="space-y-4">
              <div>
                <Label className="text-lg font-semibold">
                  Question {index + 1}.{index + 1}: {question.question}
                </Label>
                <p className="text-sm text-muted-foreground mt-1">
                  {question.description || "Check if area is clean, free of debris, and safe for work."}
                </p>
              </div>
              
              {question.type === 'yes_no' && (
                <div className="flex gap-4">
                  <Button
                    variant={responses[question.id] === 'yes' ? 'default' : 'outline'}
                    size="lg"
                    className={`flex-1 h-16 text-lg ${
                      responses[question.id] === 'yes' 
                        ? 'bg-green-100 text-green-800 border-green-300' 
                        : 'hover:bg-green-50'
                    }`}
                    onClick={() => handleResponseChange(question.id, 'yes')}
                  >
                    OK
                  </Button>
                  <Button
                    variant={responses[question.id] === 'no' ? 'destructive' : 'outline'}
                    size="lg"
                    className={`flex-1 h-16 text-lg ${
                      responses[question.id] === 'no' 
                        ? 'bg-red-100 text-red-800 border-red-300' 
                        : 'hover:bg-red-50'
                    }`}
                    onClick={() => handleResponseChange(question.id, 'no')}
                  >
                    Not OK
                  </Button>
                </div>
              )}

              {responses[question.id] === 'no' && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Comment and Attachments *</Label>
                  <Textarea
                    placeholder="Write your Comment here..."
                    className="min-h-[100px]"
                    value={responses[`${question.id}_comment`] || ''}
                    onChange={(e) => handleResponseChange(`${question.id}_comment`, e.target.value)}
                  />
                  <Button variant="outline" size="sm">
                    <Camera className="h-4 w-4 mr-2" />
                    Attach Images
                  </Button>
                </div>
              )}
              
              {question.type === 'text' && (
                <Textarea
                  placeholder="Enter your observations..."
                  value={responses[question.id] || ''}
                  onChange={(e) => handleResponseChange(question.id, e.target.value)}
                />
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Equipment Checkpoints */}
      <Card className="form-section">
        <CardHeader>
          <CardTitle className="form-section-title">Equipment Checkpoints</CardTitle>
          <CardDescription>
            Record measurements and observations for each equipment item
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {checklist.equipment_questions.map((checkpoint: any) => (
            <div key={checkpoint.id} className="p-4 border border-border rounded-lg space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">{checkpoint.equipment}</h3>
                <Badge variant="outline">{checkpoint.parameter}</Badge>
              </div>
              
              <div className="space-y-2">
                <Label>
                  {checkpoint.parameter}
                  {checkpoint.unit && ` (${checkpoint.unit})`}
                  {checkpoint.required && <span className="text-destructive ml-1">*</span>}
                </Label>
                
                {checkpoint.type === 'select' ? (
                  <RadioGroup
                    value={responses[checkpoint.id]}
                    onValueChange={(value) => handleResponseChange(checkpoint.id, value)}
                  >
                    {checkpoint.options?.map((option) => (
                      <div key={option} className="flex items-center space-x-2">
                        <RadioGroupItem value={option} id={`${checkpoint.id}-${option}`} />
                        <Label htmlFor={`${checkpoint.id}-${option}`}>{option}</Label>
                      </div>
                    ))}
                  </RadioGroup>
                ) : (
                  <div className="flex items-center space-x-2">
                    <Input
                      type="number"
                      placeholder={`Enter ${checkpoint.parameter.toLowerCase()}`}
                      value={responses[checkpoint.id] || ''}
                      onChange={(e) => handleResponseChange(checkpoint.id, e.target.value)}
                      min={checkpoint.minValue}
                      max={checkpoint.maxValue}
                    />
                    {checkpoint.minValue && checkpoint.maxValue && (
                      <span className="text-sm text-muted-foreground whitespace-nowrap">
                        Range: {checkpoint.minValue}-{checkpoint.maxValue}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Issue Reporting */}
      <Card className="form-section">
        <CardHeader>
          <CardTitle className="form-section-title flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            Issue Reporting
          </CardTitle>
          <CardDescription>
            Report any issues, abnormalities, or maintenance needs discovered during inspection
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {issues.length > 0 && (
            <div className="space-y-2">
              <Label>Reported Issues ({issues.length})</Label>
              {issues.map((issue) => (
                <div key={issue.id} className="p-3 bg-destructive/5 border border-destructive/20 rounded-lg">
                  <div className="font-medium text-destructive">{issue.description}</div>
                  <div className="text-sm text-muted-foreground">
                    Equipment: {issue.equipment || 'General'} • Zone: {issue.zone}
                  </div>
                </div>
              ))}
            </div>
          )}
          
          <div className="space-y-4 p-4 border border-border rounded-lg">
            <h4 className="font-medium">Add New Issue</h4>
            <div className="space-y-3">
              <div>
                <Label>Issue Description *</Label>
                <Textarea
                  placeholder="Describe the issue or abnormality..."
                  value={newIssue.description}
                  onChange={(e) => setNewIssue(prev => ({ ...prev, description: e.target.value }))}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Equipment Number</Label>
                  <Input
                    placeholder="e.g., PMP-001"
                    value={newIssue.equipment}
                    onChange={(e) => setNewIssue(prev => ({ ...prev, equipment: e.target.value }))}
                  />
                </div>
                <div>
                  <Label>Zone/Area</Label>
                  <Input
                    value={newIssue.zone}
                    onChange={(e) => setNewIssue(prev => ({ ...prev, zone: e.target.value }))}
                  />
                </div>
              </div>
              
              <div className="flex gap-2">
                <Button variant="outline" size="sm">
                  <Camera className="h-4 w-4 mr-2" />
                  Add Photo
                </Button>
                <Button onClick={addIssue} size="sm">
                  Add Issue
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex justify-between items-center">
        <Button variant="outline" onClick={saveAsDraft} disabled={saving}>
          <Save className="h-4 w-4 mr-2" />
          {saving ? 'Saving...' : 'Save as Draft'}
        </Button>
        
        <Button onClick={submitChecklist} disabled={saving} className="flex items-center gap-2">
          <Send className="h-4 w-4" />
          {saving ? 'Submitting...' : 'Submit Checklist'}
        </Button>
      </div>
    </div>
  );
};