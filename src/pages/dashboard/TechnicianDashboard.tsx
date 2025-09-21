import React from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { KPICard } from '@/components/dashboard/KPICard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ClipboardList, AlertTriangle, CheckCircle, Play, Calendar, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

// Mock data
const mockChecklists = [
  {
    id: 1,
    name: 'Daily Safety Inspection',
    plant: 'Plant A',
    zone: 'Zone 1',
    area: 'Production Floor',
    dueDate: '2024-01-20',
    status: 'pending',
    priority: 'high'
  },
  {
    id: 2,
    name: 'Equipment Maintenance Check',
    plant: 'Plant A',
    zone: 'Zone 1', 
    area: 'Equipment Room',
    dueDate: '2024-01-20',
    status: 'in_progress',
    priority: 'medium'
  },
  {
    id: 3,
    name: 'Environmental Monitoring',
    plant: 'Plant A',
    zone: 'Zone 2',
    area: 'Storage Area',
    dueDate: '2024-01-21',
    status: 'pending',
    priority: 'low'
  }
];

export const TechnicianDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary">Pending</Badge>;
      case 'in_progress':
        return <Badge className="bg-warning/10 text-warning-foreground border-warning/20">In Progress</Badge>;
      case 'completed':
        return <Badge className="status-approved">Completed</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'high':
        return <Badge variant="destructive">High</Badge>;
      case 'medium':
        return <Badge className="bg-warning/10 text-warning-foreground border-warning/20">Medium</Badge>;
      case 'low':
        return <Badge className="status-approved">Low</Badge>;
      default:
        return <Badge variant="secondary">{priority}</Badge>;
    }
  };

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-3xl font-bold text-foreground">
          Welcome back, {user?.name}
        </h1>
        <p className="text-muted-foreground">
          Here's your overview for today at {user?.plant}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Pending Checklists"
          value={2}
          description="Due today"
          icon={ClipboardList}
          variant="warning"
        />
        <KPICard
          title="Completed Today"
          value={3}
          description="Tasks finished"
          icon={CheckCircle}
          variant="success"
        />
        <KPICard
          title="Issues Found"
          value={1}
          description="Reported this week"
          icon={AlertTriangle}
          variant="destructive"
        />
        <KPICard
          title="Compliance Rate"
          value="98%"
          description="This month"
          icon={CheckCircle}
          variant="success"
        />
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Play className="h-5 w-5" />
            Quick Actions
          </CardTitle>
          <CardDescription>
            Start your daily tasks or access frequently used features
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <Button onClick={() => navigate('/checklists')} className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4" />
              Start Checklist
            </Button>
            <Button variant="outline" onClick={() => navigate('/logbook')}>
              <Calendar className="h-4 w-4 mr-2" />
              Open Logbook
            </Button>
            <Button variant="outline" onClick={() => navigate('/submissions')}>
              View Submissions
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Assigned Checklists */}
      <Card>
        <CardHeader>
          <CardTitle>Today's Checklists</CardTitle>
          <CardDescription>
            Checklists assigned to you for completion
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {mockChecklists.map((checklist) => (
              <div key={checklist.id} className="checklist-item">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-medium">{checklist.name}</h3>
                    {getStatusBadge(checklist.status)}
                    {getPriorityBadge(checklist.priority)}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      Due: {checklist.dueDate} • {checklist.area}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  {checklist.status === 'pending' && (
                    <Button size="sm" onClick={() => navigate(`/checklists/${checklist.id}`)}>
                      Start
                    </Button>
                  )}
                  {checklist.status === 'in_progress' && (
                    <Button size="sm" variant="outline" onClick={() => navigate(`/checklists/${checklist.id}`)}>
                      Resume
                    </Button>
                  )}
                  {checklist.status === 'completed' && (
                    <Button size="sm" variant="ghost" onClick={() => navigate(`/submissions/${checklist.id}`)}>
                      View
                    </Button>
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