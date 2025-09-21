import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Camera, Save, Send, AlertTriangle } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface ChecklistFormProps {
  checklistId: string;
}

// Mock checklist data
const mockChecklist = {
  id: '1',
  name: 'Daily Safety Inspection',
  plant: 'Plant A',
  zone: 'Zone 1',
  area: 'Production Floor',
  generalQuestions: [
    { id: 'g1', question: 'Are all safety barriers in place?', type: 'yes_no', required: true },
    { id: 'g2', question: 'Is the work area clean and organized?', type: 'yes_no', required: true },
    { id: 'g3', question: 'Additional observations', type: 'text', required: false },
  ],
  equipmentCheckpoints: [
    { id: 'e1', equipment: 'Pump #001', parameter: 'Pressure', unit: 'PSI', minValue: 45, maxValue: 55, required: true },
    { id: 'e2', equipment: 'Motor #002', parameter: 'Temperature', unit: '°C', minValue: 20, maxValue: 80, required: true },
    { id: 'e3', equipment: 'Valve #003', parameter: 'Position', type: 'select', options: ['Open', 'Closed', 'Partial'], required: true },
    { id: 'e4', equipment: 'Conveyor #004', parameter: 'Speed', unit: 'RPM', minValue: 100, maxValue: 200, required: true },
    { id: 'e5', equipment: 'Tank #005', parameter: 'Level', unit: '%', minValue: 30, maxValue: 90, required: true },
  ]
};

export const ChecklistForm: React.FC<ChecklistFormProps> = ({ checklistId }) => {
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
    zone: mockChecklist.zone,
  });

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
      zone: mockChecklist.zone,
    });
    
    toast({
      title: 'Issue added',
      description: 'Issue has been recorded in your submission',
    });
  };

  const saveAsDraft = () => {
    toast({
      title: 'Draft saved',
      description: 'Your progress has been saved. You can continue later.',
    });
  };

  const submitChecklist = () => {
    const requiredQuestions = [
      ...mockChecklist.generalQuestions.filter(q => q.required),
      ...mockChecklist.equipmentCheckpoints.filter(q => q.required)
    ];
    
    const missingResponses = requiredQuestions.filter(q => !responses[q.id]);
    
    if (missingResponses.length > 0) {
      toast({
        title: 'Missing required responses',
        description: `Please complete ${missingResponses.length} required field(s)`,
        variant: 'destructive',
      });
      return;
    }
    
    toast({
      title: 'Checklist submitted',
      description: 'Your checklist has been submitted for review',
    });
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{mockChecklist.name}</h1>
          <p className="text-muted-foreground">
            {mockChecklist.plant} • {mockChecklist.area}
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
          {mockChecklist.generalQuestions.map((question) => (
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
          {mockChecklist.equipmentCheckpoints.map((checkpoint) => (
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
        <Button variant="outline" onClick={saveAsDraft}>
          <Save className="h-4 w-4 mr-2" />
          Save as Draft
        </Button>
        
        <Button onClick={submitChecklist} className="flex items-center gap-2">
          <Send className="h-4 w-4" />
          Submit Checklist
        </Button>
      </div>
    </div>
  );
};