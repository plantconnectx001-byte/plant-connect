import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { 
  FileText, 
  Download, 
  Calendar, 
  TrendingUp, 
  AlertTriangle, 
  CheckCircle,
  MapPin,
  Users,
  Clock,
  Target,
  BarChart3
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface PlantReport {
  plant: string;
  totalSubmissions: number;
  approvedSubmissions: number;
  pendingSubmissions: number;
  rejectedSubmissions: number;
  totalIssues: number;
  openIssues: number;
  resolvedIssues: number;
  complianceRate: number;
  avgResponseTime: number;
  activeUsers: number;
  totalUsers: number;
}

interface ZoneReport {
  zone: string;
  submissions: number;
  completed: number;
  compliance: number;
  issues: number;
  activeUsers: number;
  avgTime: number;
}

interface TechnicianReport {
  name: string;
  zone: string;
  submissions: number;
  completed: number;
  compliance: number;
  issues: number;
  avgTime: number;
  lastActive: string;
}

interface IssueReport {
  id: string;
  title: string;
  category: string;
  priority: string;
  status: string;
  zone: string;
  reportedBy: string;
  createdAt: string;
  resolvedAt?: string;
  daysOpen: number;
}

export const ManagerReports = () => {
  const { user } = useAuth();
  const [plantReport, setPlantReport] = useState<PlantReport | null>(null);
  const [zoneReports, setZoneReports] = useState<ZoneReport[]>([]);
  const [technicianReports, setTechnicianReports] = useState<TechnicianReport[]>([]);
  const [issueReports, setIssueReports] = useState<IssueReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('30');
  const [reportType, setReportType] = useState('comprehensive');
  const [selectedZone, setSelectedZone] = useState('all');

  useEffect(() => {
    if (user?.role === 'manager' && user?.plant) {
      fetchReportData();
    }
  }, [user, dateRange, reportType, selectedZone]);

  const fetchReportData = async () => {
    try {
      setLoading(true);
      
      if (!user?.plant) return;

      const days = parseInt(dateRange);
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
      const startDateStr = startDate.toISOString().split('T')[0];

      // Fetch users in the plant
      const { data: users } = await supabase
        .from('profiles')
        .select(`
          user_id, 
          name, 
          role, 
          status, 
          plant_id,
          zone_id,
          area_id,
          created_at,
          updated_at,
          plants(name),
          zones(name),
          areas(name)
        `)
        .eq('plants.name', user.plant);

      // Fetch submissions
      const { data: submissions } = await supabase
        .from('submissions')
        .select(`
          id,
          status,
          submitted_at,
          reviewed_at,
          technician_id,
          checklists(plant_id, plants(name))
        `)
        .eq('checklists.plants.name', user.plant)
        .gte('submitted_at', `${startDateStr}T00:00:00`);

      // Fetch issues
      const { data: issues } = await supabase
        .from('issues')
        .select(`
          id,
          title,
          status,
          priority,
          reported_by,
          created_at,
          resolved_at,
          areas(name, zones(name, plants(name)))
        `)
        .gte('created_at', `${startDateStr}T00:00:00`);

      // Fetch zones
      const { data: zones } = await supabase
        .from('zones')
        .select('id, name, plant_id, plants(name)')
        .eq('plants.name', user.plant);

      // Calculate plant report
      const totalSubmissions = submissions?.length || 0;
      const approvedSubmissions = submissions?.filter(s => s.status === 'approved').length || 0;
      const pendingSubmissions = submissions?.filter(s => s.status === 'pending').length || 0;
      const rejectedSubmissions = submissions?.filter(s => s.status === 'rejected').length || 0;
      const totalIssues = issues?.filter(i => i.status !== 'resolved').length || 0;
      const openIssues = issues?.filter(i => i.status === 'open').length || 0;
      const resolvedIssues = issues?.filter(i => i.status === 'resolved').length || 0;
      const complianceRate = totalSubmissions > 0 ? Math.round((approvedSubmissions / totalSubmissions) * 100) : 0;
      const activeUsers = users?.filter(u => u.status === 'active').length || 0;
      const totalUsers = users?.length || 0;

      setPlantReport({
        plant: user.plant,
        totalSubmissions,
        approvedSubmissions,
        pendingSubmissions,
        rejectedSubmissions,
        totalIssues,
        openIssues,
        resolvedIssues,
        complianceRate,
        avgResponseTime: 2.5, // Mock calculation
        activeUsers,
        totalUsers
      });

      // Calculate zone reports
      const zoneReportsData = zones?.map(zone => {
        const zoneUsers = users?.filter(u => u.zone_id === zone.id) || [];
        const zoneSubmissions = submissions?.filter(s => 
          zoneUsers.some(u => u.user_id === s.technician_id)
        ) || [];
        const zoneIssues = issues?.filter(i => 
          i.areas?.zones?.name === zone.name
        ) || [];
        
        const completed = zoneSubmissions.filter(s => s.status === 'approved').length;
        const compliance = zoneSubmissions.length > 0 ? 
          Math.round((completed / zoneSubmissions.length) * 100) : 0;

        return {
          zone: zone.name,
          submissions: zoneSubmissions.length,
          completed,
          compliance,
          issues: zoneIssues.length,
          activeUsers: zoneUsers.filter(u => u.status === 'active').length,
          avgTime: 2.1 // Mock calculation
        };
      }) || [];

      setZoneReports(zoneReportsData);

      // Calculate technician reports
      const technicianReportsData = users?.filter(u => u.role === 'technician')
        .map(tech => {
          const techSubmissions = submissions?.filter(s => s.technician_id === tech.user_id) || [];
          const techIssues = issues?.filter(i => i.reported_by === tech.user_id) || [];
          
          const completed = techSubmissions.filter(s => s.status === 'approved').length;
          const compliance = techSubmissions.length > 0 ? 
            Math.round((completed / techSubmissions.length) * 100) : 0;

          return {
            name: tech.name || 'Unknown',
            zone: tech.zones?.name || 'Unknown',
            submissions: techSubmissions.length,
            completed,
            compliance,
            issues: techIssues.length,
            avgTime: 1.8, // Mock calculation
            lastActive: tech.updated_at ? new Date(tech.updated_at).toLocaleDateString() : 'Never'
          };
        })
        .sort((a, b) => b.completed - a.completed) || [];

      setTechnicianReports(technicianReportsData);

      // Calculate issue reports
      const issueReportsData = issues?.map(issue => {
        const createdDate = new Date(issue.created_at);
        const resolvedDate = issue.resolved_at ? new Date(issue.resolved_at) : new Date();
        const daysOpen = Math.ceil((resolvedDate.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24));

        // Try to get zone from area, or fallback to reporter's zone
        let zoneName = 'No Zone Assigned';
        if (issue.areas?.zones?.name) {
          zoneName = issue.areas.zones.name;
        } else {
          // Find the reporter's zone
          const reporter = users?.find(u => u.user_id === issue.reported_by);
          if (reporter?.zones?.name) {
            zoneName = reporter.zones.name;
          }
        }

        return {
          id: issue.id,
          title: issue.title || 'Untitled Issue',
          category: 'Equipment', // Default category since it's not in the schema
          priority: issue.priority || 'medium',
          status: issue.status,
          zone: zoneName,
          reportedBy: issue.reported_by,
          createdAt: issue.created_at,
          resolvedAt: issue.resolved_at,
          daysOpen: Math.max(0, daysOpen)
        };
      }).sort((a, b) => b.daysOpen - a.daysOpen) || [];

      setIssueReports(issueReportsData);

      // Debug logging
      console.log('ManagerReports Debug Data:', {
        users: users?.length || 0,
        submissions: submissions?.length || 0,
        issues: issues?.length || 0,
        zones: zones?.length || 0,
        plantReport,
        zoneReports: zoneReportsData.length,
        technicianReports: technicianReportsData.length,
        issueReports: issueReportsData.length
      });

      // Debug issues specifically
      if (issues && issues.length > 0) {
        console.log('Sample issue data:', issues[0]);
        console.log('Issue areas data:', issues.map(i => ({
          id: i.id,
          title: i.title,
          area: i.areas,
          zone: i.areas?.zones?.name
        })));
        console.log('Users data for zone fallback:', users?.map(u => ({
          user_id: u.user_id,
          name: u.name,
          zone: u.zones?.name
        })));
      }

    } catch (error) {
      console.error('Error fetching report data:', error);
      toast({
        title: 'Error loading reports',
        description: 'Failed to load report data',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const generateComprehensiveReport = () => {
    if (!plantReport) return;

    const reportData = {
      plant: plantReport.plant,
      period: `${dateRange} days`,
      generatedAt: new Date().toISOString(),
      summary: {
        totalSubmissions: plantReport.totalSubmissions,
        complianceRate: plantReport.complianceRate,
        totalIssues: plantReport.totalIssues,
        activeUsers: plantReport.activeUsers
      },
      zones: zoneReports,
      technicians: technicianReports,
      issues: issueReports
    };

    const csvContent = [
      ['Plant Report', plantReport.plant],
      ['Period', `${dateRange} days`],
      ['Generated At', new Date().toLocaleString()],
      [''],
      ['SUMMARY'],
      ['Total Submissions', plantReport.totalSubmissions],
      ['Approved Submissions', plantReport.approvedSubmissions],
      ['Pending Submissions', plantReport.pendingSubmissions],
      ['Rejected Submissions', plantReport.rejectedSubmissions],
      ['Compliance Rate', `${plantReport.complianceRate}%`],
      ['Total Issues', plantReport.totalIssues],
      ['Open Issues', plantReport.openIssues],
      ['Resolved Issues', plantReport.resolvedIssues],
      ['Active Users', plantReport.activeUsers],
      ['Total Users', plantReport.totalUsers],
      [''],
      ['ZONE PERFORMANCE'],
      ['Zone', 'Submissions', 'Completed', 'Compliance %', 'Issues', 'Active Users'],
      ...zoneReports.map(zone => [
        zone.zone,
        zone.submissions,
        zone.completed,
        zone.compliance,
        zone.issues,
        zone.activeUsers
      ]),
      [''],
      ['TECHNICIAN PERFORMANCE'],
      ['Name', 'Zone', 'Submissions', 'Completed', 'Compliance %', 'Issues', 'Avg Time', 'Last Active'],
      ...technicianReports.map(tech => [
        tech.name,
        tech.zone,
        tech.submissions,
        tech.completed,
        tech.compliance,
        tech.issues,
        tech.avgTime,
        tech.lastActive
      ])
    ];

    const csvText = csvContent.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvText], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `plant-report-${user?.plant}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);

    toast({
      title: 'Report generated',
      description: 'Comprehensive plant report has been downloaded',
    });
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'destructive';
      case 'medium': return 'warning';
      case 'low': return 'default';
      default: return 'secondary';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'resolved': return 'default';
      case 'open': return 'destructive';
      case 'in_progress': return 'warning';
      default: return 'secondary';
    }
  };

  if (!user || user.role !== 'manager') {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <AlertTriangle className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Access denied. Manager role required.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">
            Manager Reports - {user.plant}
          </h1>
          <p className="text-muted-foreground">
            Comprehensive plant performance and operational reports
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={generateComprehensiveReport}>
            <FileText className="mr-2 h-4 w-4" />
            Generate Report
          </Button>
        </div>
      </div>

      {/* Report Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Report Configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div>
              <Label htmlFor="date-range">Date Range</Label>
              <Select value={dateRange} onValueChange={setDateRange}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">Last 7 days</SelectItem>
                  <SelectItem value="30">Last 30 days</SelectItem>
                  <SelectItem value="90">Last 90 days</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="report-type">Report Type</Label>
              <Select value={reportType} onValueChange={setReportType}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="comprehensive">Comprehensive</SelectItem>
                  <SelectItem value="performance">Performance</SelectItem>
                  <SelectItem value="issues">Issues Only</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="zone-filter">Zone Filter</Label>
              <Select value={selectedZone} onValueChange={setSelectedZone}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Zones</SelectItem>
                  {zoneReports.map(zone => (
                    <SelectItem key={zone.zone} value={zone.zone}>{zone.zone}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Plant Summary */}
      {plantReport && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Submissions</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{plantReport.totalSubmissions}</div>
              <p className="text-xs text-muted-foreground">
                {plantReport.approvedSubmissions} approved
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Compliance Rate</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{plantReport.complianceRate}%</div>
              <p className="text-xs text-muted-foreground">
                Plant performance
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Open Issues</CardTitle>
              <AlertTriangle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{plantReport.openIssues}</div>
              <p className="text-xs text-muted-foreground">
                {plantReport.resolvedIssues} resolved
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Users</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{plantReport.activeUsers}</div>
              <p className="text-xs text-muted-foreground">
                of {plantReport.totalUsers} total
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Zone Performance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Zone Performance
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead>Zone</TableHead>
                    <TableHead>Submissions</TableHead>
                    <TableHead>Completed</TableHead>
                    <TableHead>Compliance</TableHead>
                    <TableHead>Issues</TableHead>
                    <TableHead>Active Users</TableHead>
                    <TableHead>Avg Time</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {zoneReports.map((zone) => (
                    <TableRow key={zone.zone}>
                      <TableCell className="font-medium">{zone.zone}</TableCell>
                      <TableCell>{zone.submissions}</TableCell>
                      <TableCell className="text-green-600">{zone.completed}</TableCell>
                      <TableCell>
                        <Badge variant={zone.compliance >= 90 ? 'default' : zone.compliance >= 70 ? 'secondary' : 'destructive'}>
                          {zone.compliance}%
                        </Badge>
                      </TableCell>
                      <TableCell>{zone.issues}</TableCell>
                      <TableCell>{zone.activeUsers}</TableCell>
                      <TableCell>{zone.avgTime}h</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Technician Performance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Technician Performance
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Zone</TableHead>
                    <TableHead>Submissions</TableHead>
                    <TableHead>Completed</TableHead>
                    <TableHead>Compliance</TableHead>
                    <TableHead>Issues</TableHead>
                    <TableHead>Avg Time</TableHead>
                    <TableHead>Last Active</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {technicianReports.map((tech) => (
                    <TableRow key={tech.name}>
                      <TableCell className="font-medium">{tech.name}</TableCell>
                      <TableCell>{tech.zone}</TableCell>
                      <TableCell>{tech.submissions}</TableCell>
                      <TableCell className="text-green-600">{tech.completed}</TableCell>
                      <TableCell>
                        <Badge variant={tech.compliance >= 90 ? 'default' : tech.compliance >= 70 ? 'secondary' : 'destructive'}>
                          {tech.compliance}%
                        </Badge>
                      </TableCell>
                      <TableCell>{tech.issues}</TableCell>
                      <TableCell>{tech.avgTime}h</TableCell>
                      <TableCell>{new Date(tech.lastActive).toLocaleDateString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Issues Report */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            Issues Report
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Zone</TableHead>
                    <TableHead>Days Open</TableHead>
                    <TableHead>Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {issueReports.map((issue) => (
                    <TableRow key={issue.id}>
                      <TableCell className="font-medium">{issue.title}</TableCell>
                      <TableCell>{issue.category}</TableCell>
                      <TableCell>
                        <Badge variant={getPriorityColor(issue.priority)}>
                          {issue.priority}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusColor(issue.status)}>
                          {issue.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{issue.zone}</TableCell>
                      <TableCell>{issue.daysOpen}</TableCell>
                      <TableCell>{new Date(issue.createdAt).toLocaleDateString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
