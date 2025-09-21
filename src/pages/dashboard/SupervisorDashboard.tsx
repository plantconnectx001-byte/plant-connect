import React from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { KPICard } from '@/components/dashboard/KPICard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  ClipboardList, 
  AlertTriangle, 
  CheckCircle, 
  Users, 
  Eye,
  CheckCheck,
  XCircle
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

// Mock data
const mockSubmissions = [
  {
    id: 1,
    checklistName: 'Daily Safety Inspection',
    technician: 'John Technician',
    area: 'Production Floor',
    submittedAt: '2024-01-20 08:30',
    status: 'pending_approval',
    issues: 1,
    priority: 'high'
  },
  {
    id: 2,
    checklistName: 'Equipment Maintenance Check',
    technician: 'Sarah Tech',
    area: 'Equipment Room',
    submittedAt: '2024-01-20 09:15',
    status: 'approved',
    issues: 0,
    priority: 'medium'
  },
  {
    id: 3,
    checklistName: 'Environmental Monitoring',
    technician: 'Mike Worker',
    area: 'Storage Area',
    submittedAt: '2024-01-19 16:45',
    status: 'pending_approval',
    issues: 2,
    priority: 'medium'
  }
];

export const SupervisorDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending_approval':
        return <Badge variant="secondary">Pending Review</Badge>;
      case 'approved':
        return <Badge className="status-approved">Approved</Badge>;
      case 'rejected':
        return <Badge className="status-rejected">Rejected</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getIssuesBadge = (count: number) => {
    if (count === 0) return <Badge className="status-approved">No Issues</Badge>;
    if (count <= 2) return <Badge className="bg-warning/10 text-warning-foreground border-warning/20">{count} Issues</Badge>;
    return <Badge variant="destructive">{count} Issues</Badge>;
  };

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-3xl font-bold text-foreground">
          Supervisor Dashboard
        </h1>
        <p className="text-muted-foreground">
          Review submissions and manage your team at {user?.plant}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Pending Reviews"
          value={2}
          description="Awaiting approval"
          icon={ClipboardList}
          variant="warning"
        />
        <KPICard
          title="Approved Today"
          value={5}
          description="Submissions processed"
          icon={CheckCircle}
          variant="success"
        />
        <KPICard
          title="Issues Found"
          value={3}
          description="Requiring attention"
          icon={AlertTriangle}
          variant="destructive"
        />
        <KPICard
          title="Team Members"
          value={8}
          description="Active technicians"
          icon={Users}
        />
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>
            Common supervisory tasks and shortcuts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <Button onClick={() => navigate('/submissions')} className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4" />
              Review Submissions
            </Button>
            <Button variant="outline" onClick={() => navigate('/issues')}>
              <AlertTriangle className="h-4 w-4 mr-2" />
              Manage Issues
            </Button>
            <Button variant="outline" onClick={() => navigate('/reports')}>
              Generate Report
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Recent Submissions */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Submissions</CardTitle>
          <CardDescription>
            Latest checklist submissions from your team
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {mockSubmissions.map((submission) => (
              <div key={submission.id} className="checklist-item">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-medium">{submission.checklistName}</h3>
                    {getStatusBadge(submission.status)}
                    {getIssuesBadge(submission.issues)}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    <div>By {submission.technician} • {submission.area}</div>
                    <div>Submitted: {submission.submittedAt}</div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => navigate(`/submissions/${submission.id}`)}>
                    <Eye className="h-4 w-4 mr-1" />
                    View
                  </Button>
                  {submission.status === 'pending_approval' && (
                    <>
                      <Button size="sm" variant="default">
                        <CheckCheck className="h-4 w-4 mr-1" />
                        Approve
                      </Button>
                      <Button size="sm" variant="outline">
                        <XCircle className="h-4 w-4 mr-1" />
                        Reject
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};