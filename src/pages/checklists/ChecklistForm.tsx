import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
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
import { Camera, Save, Send, AlertTriangle, Loader2 } from 'lucide-react';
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
  const { user } = useAuth();
  const checklistId = propChecklistId || paramChecklistId;
  
  const [checklist, setChecklist] = useState<ChecklistData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [responses, setResponses] = useState<Record<string, any>>({});
  const [issues, setIssues] = useState<Array<{
    id: string;
    description: string;
    equipment: string;
    zone: string;
    photo?: string;
  }>>([]);
  const [newIssue, setNewIssue] = useState({
    description: '',
    equipment: '',
    zone: '',
  });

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
  };

  const addIssue = () => {
    if (!newIssue.description.trim()) return;
    
    const issue = {
      id: Date.now().toString(),
      ...newIssue
    };
    
    setIssues(prev => [...prev, issue]);
    setNewIssue({
      description: '',
      equipment: '',
      zone: checklist?.zone_name || '',
    });
    
    toast({
      title: 'Issue added',
      description: 'Issue has been recorded in your submission',
    });
  };

  const saveAsDraft = async () => {
    if (!checklist || !user) return;
    
    setSaving(true);
    try {
      const { error } = await supabase
        .from('submissions')
        .upsert({
          checklist_id: checklist.id,
          technician_id: user.id,
          status: 'draft',
          responses: responses,
          sync_status: 'synced'
        });

      if (error) throw error;

      toast({
        title: 'Draft saved',
        description: 'Your progress has been saved. You can continue later.',
      });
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

  return (
    <div className="space-y-6 max-w-4xl mx-auto fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{checklist.name}</h1>
          <p className="text-muted-foreground">
            {checklist.plant_name} • {checklist.zone_name}
          </p>
        </div>
        <Badge className="status-pending">In Progress</Badge>
      </div>

      {/* General Questions */}
      <Card className="form-section">
        <CardHeader>
          <CardTitle className="form-section-title">General Questions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {checklist.general_questions.map((question: any) => (
            <div key={question.id} className="space-y-2">
              <Label className="text-base font-medium">
                {question.question}
                {question.required && <span className="text-destructive ml-1">*</span>}
              </Label>
              
              {question.type === 'yes_no' && (
                <RadioGroup
                  value={responses[question.id]}
                  onValueChange={(value) => handleResponseChange(question.id, value)}
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="yes" id={`${question.id}-yes`} />
                    <Label htmlFor={`${question.id}-yes`}>Yes</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="no" id={`${question.id}-no`} />
                    <Label htmlFor={`${question.id}-no`}>No</Label>
                  </div>
                </RadioGroup>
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