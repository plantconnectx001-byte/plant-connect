import React from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { KPICard } from '@/components/dashboard/KPICard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Users, 
  AlertTriangle, 
  TrendingUp, 
  Factory,
  Download,
  BarChart3,
  Trophy,
  Target
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

// Mock data
const mockPlantStats = [
  { plant: 'Plant A', compliance: 98, issues: 5, active: 12 },
  { plant: 'Plant B', compliance: 95, issues: 8, active: 15 },
  { plant: 'Plant C', compliance: 92, issues: 12, active: 8 },
];

const mockTopPerformers = [
  { name: 'John Technician', plant: 'Plant A', completions: 45, issues: 12 },
  { name: 'Sarah Tech', plant: 'Plant B', completions: 38, issues: 15 },
  { name: 'Mike Worker', plant: 'Plant A', completions: 35, issues: 8 },
];

export const ManagerDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-3xl font-bold text-foreground">
          Manager Dashboard
        </h1>
        <p className="text-muted-foreground">
          System-wide overview and performance analytics
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Active Users"
          value={35}
          description="Across all plants"
          icon={Users}
          trend={{ value: 8, isUpward: true }}
        />
        <KPICard
          title="Issues per Plant"
          value={8.3}
          description="Average this month"
          icon={AlertTriangle}
          variant="warning"
          trend={{ value: 12, isUpward: false }}
        />
        <KPICard
          title="Compliance Rate"
          value="95%"
          description="System-wide"
          icon={Target}
          variant="success"
          trend={{ value: 3, isUpward: true }}
        />
        <KPICard
          title="Plants Online"
          value={3}
          description="All operational"
          icon={Factory}
          variant="success"
        />
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Management Tools</CardTitle>
          <CardDescription>
            Export reports and access analytics
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <Button onClick={() => navigate('/analytics')} className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              View Analytics
            </Button>
            <Button variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Export Data
            </Button>
            <Button variant="outline" onClick={() => navigate('/reports')}>
              Generate Report
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Plant Performance */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Factory className="h-5 w-5" />
              Plant Performance
            </CardTitle>
            <CardDescription>
              Compliance and issue statistics by plant
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {mockPlantStats.map((plant) => (
                <div key={plant.plant} className="flex items-center justify-between p-3 border border-border rounded-lg">
                  <div>
                    <h3 className="font-medium">{plant.plant}</h3>
                    <div className="text-sm text-muted-foreground">
                      {plant.active} active users
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge className="status-approved">{plant.compliance}%</Badge>
                      <span className="text-sm text-muted-foreground">compliance</span>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {plant.issues} issues this month
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Top Performers */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5" />
              Top Performers
            </CardTitle>
            <CardDescription>
              Best performing technicians this month
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {mockTopPerformers.map((performer, index) => (
                <div key={performer.name} className="flex items-center justify-between p-3 border border-border rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                      index === 0 ? 'bg-warning text-warning-foreground' : 
                      index === 1 ? 'bg-muted text-muted-foreground' : 
                      'bg-primary/10 text-primary'
                    }`}>
                      {index + 1}
                    </div>
                    <div>
                      <h3 className="font-medium">{performer.name}</h3>
                      <div className="text-sm text-muted-foreground">
                        {performer.plant}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-medium">{performer.completions}</div>
                    <div className="text-sm text-muted-foreground">
                      {performer.issues} issues found
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};