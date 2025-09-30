import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FileText, Download, Calendar, TrendingUp, AlertTriangle, CheckCircle } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface ReportData {
  totalSubmissions: number;
  approvedSubmissions: number;
  pendingSubmissions: number;
  rejectedSubmissions: number;
  totalIssues: number;
  openIssues: number;
  resolvedIssues: number;
  complianceRate: number;
}

interface SubmissionStats {
  date: string;
  count: number;
  approved: number;
  rejected: number;
}

export const Reports = () => {
  const { user } = useAuth();
  const [reportData, setReportData] = useState<ReportData>({
    totalSubmissions: 0,
    approvedSubmissions: 0,
    pendingSubmissions: 0,
    rejectedSubmissions: 0,
    totalIssues: 0,
    openIssues: 0,
    resolvedIssues: 0,
    complianceRate: 0
  });
  const [submissionStats, setSubmissionStats] = useState<SubmissionStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('7'); // days
  const [reportType, setReportType] = useState('overview');

  useEffect(() => {
    if (user) {
      fetchReportData();
    }
  }, [user, dateRange]);

  const fetchReportData = async () => {
    try {
      const days = parseInt(dateRange);
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
      const startDateStr = startDate.toISOString().split('T')[0];

      // Build queries based on user role
      let submissionsQuery = supabase
        .from('submissions')
        .select(`
          status, 
          submitted_at, 
          completed_at,
          checklists(plants(name))
        `)
        .gte('submitted_at', `${startDateStr}T00:00:00`);

      let issuesQuery = supabase
        .from('issues')
        .select('status, created_at, plant, zone, category, priority')
        .gte('created_at', `${startDateStr}T00:00:00`);

      // Filter by plant for managers
      if (user?.role === 'manager' && user?.plant) {
        submissionsQuery = submissionsQuery.eq('checklists.plants.name', user.plant);
        issuesQuery = issuesQuery.eq('plant', user.plant);
      }

      // Fetch data
      const { data: submissions } = await submissionsQuery;
      const { data: issues } = await issuesQuery;

      // Calculate statistics
      const totalSubmissions = submissions?.length || 0;
      const approvedSubmissions = submissions?.filter(s => s.status === 'approved').length || 0;
      const pendingSubmissions = submissions?.filter(s => s.status === 'pending').length || 0;
      const rejectedSubmissions = submissions?.filter(s => s.status === 'rejected').length || 0;

      const totalIssues = issues?.filter(i => i.status !== 'resolved').length || 0;
      const openIssues = issues?.filter(i => i.status === 'open').length || 0;
      const resolvedIssues = issues?.filter(i => i.status === 'resolved').length || 0;

      const complianceRate = totalSubmissions > 0 ? Math.round((approvedSubmissions / totalSubmissions) * 100) : 0;

      setReportData({
        totalSubmissions,
        approvedSubmissions,
        pendingSubmissions,
        rejectedSubmissions,
        totalIssues,
        openIssues,
        resolvedIssues,
        complianceRate
      });

      // Generate daily submission stats
      const dailyStats: { [key: string]: { count: number; approved: number; rejected: number } } = {};
      
      submissions?.forEach(submission => {
        const date = submission.submitted_at.split('T')[0];
        if (!dailyStats[date]) {
          dailyStats[date] = { count: 0, approved: 0, rejected: 0 };
        }
        dailyStats[date].count++;
        if (submission.status === 'approved') dailyStats[date].approved++;
        if (submission.status === 'rejected') dailyStats[date].rejected++;
      });

      const statsArray = Object.entries(dailyStats)
        .map(([date, stats]) => ({ date, ...stats }))
        .sort((a, b) => a.date.localeCompare(b.date));

      setSubmissionStats(statsArray);
    } catch (error) {
      console.error('Error fetching report data:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateReport = () => {
    toast({
      title: 'Report generated',
      description: 'Report has been prepared for download',
    });
  };

  const exportData = () => {
    const csvData = [
      ['Metric', 'Value'],
      ['Total Submissions', reportData.totalSubmissions],
      ['Approved Submissions', reportData.approvedSubmissions],
      ['Pending Submissions', reportData.pendingSubmissions],
      ['Rejected Submissions', reportData.rejectedSubmissions],
      ['Total Issues', reportData.totalIssues],
      ['Open Issues', reportData.openIssues],
      ['Resolved Issues', reportData.resolvedIssues],
      ['Compliance Rate', `${reportData.complianceRate}%`]
    ];

    const csvContent = csvData.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `plant-ops-report-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);

    toast({
      title: 'Report exported',
      description: 'Report has been downloaded as CSV',
    });
  };

  if (!user) return null;

  return (
    <div className="space-y-4 sm:space-y-6 p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
            Reports & Analytics
            {user?.role === 'manager' && user?.plant && ` - ${user.plant}`}
          </h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            Generate and view operational reports
            {user?.role === 'manager' && user?.plant && ` for ${user.plant}`}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Button variant="outline" onClick={exportData} className="w-full sm:w-auto">
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
          <Button onClick={generateReport} className="w-full sm:w-auto">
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
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Label htmlFor="date-range">Date Range</Label>
              <Select value={dateRange} onValueChange={setDateRange}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">Last 7 days</SelectItem>
                  <SelectItem value="30">Last 30 days</SelectItem>
                  <SelectItem value="90">Last 90 days</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <Label htmlFor="report-type">Report Type</Label>
              <Select value={reportType} onValueChange={setReportType}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="overview">Overview</SelectItem>
                  <SelectItem value="detailed">Detailed</SelectItem>
                  <SelectItem value="compliance">Compliance</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Submissions</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{reportData.totalSubmissions}</div>
            <p className="text-xs text-muted-foreground">
              Last {dateRange} days
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Compliance Rate</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{reportData.complianceRate}%</div>
            <p className="text-xs text-muted-foreground">
              {reportData.approvedSubmissions} of {reportData.totalSubmissions} approved
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Open Issues</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{reportData.openIssues}</div>
            <p className="text-xs text-muted-foreground">
              {reportData.resolvedIssues} resolved
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Reviews</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{reportData.pendingSubmissions}</div>
            <p className="text-xs text-muted-foreground">
              Awaiting approval
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Submission Statistics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Daily Submission Statistics
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : submissionStats.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground">
              <Calendar className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p>No submission data for the selected period</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-auto">Date</TableHead>
                    <TableHead className="w-auto">Total</TableHead>
                    <TableHead className="w-auto">Approved</TableHead>
                    <TableHead className="w-auto">Rejected</TableHead>
                    <TableHead className="w-auto">Rate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {submissionStats.map((stat) => (
                    <TableRow key={stat.date}>
                      <TableCell className="font-medium">
                        {new Date(stat.date).toLocaleDateString()}
                      </TableCell>
                      <TableCell>{stat.count}</TableCell>
                      <TableCell className="text-green-600">{stat.approved}</TableCell>
                      <TableCell className="text-red-600">{stat.rejected}</TableCell>
                      <TableCell>
                        {stat.count > 0 ? Math.round((stat.approved / stat.count) * 100) : 0}%
                      </TableCell>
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

