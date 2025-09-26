import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { BookOpen, Save, Calendar, Plus, X } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface LogbookEntry {
  id: string;
  date: string;
  attendance: any;
  readings: any;
  activities: string[];
  handover: string;
}

export const Logbook = () => {
  const { user } = useAuth();
  const [entries, setEntries] = useState<LogbookEntry[]>([]);
  const [currentEntry, setCurrentEntry] = useState({
    date: new Date().toISOString().split('T')[0],
    attendance: { present: true, shift_start: '', shift_end: '' },
    readings: {},
    activities: [''],
    handover: ''
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      fetchLogbookEntries();
    }
  }, [user]);

  const fetchLogbookEntries = async () => {
    try {
      const { data, error } = await supabase
        .from('logbook_entries')
        .select('*')
        .eq('technician_id', user?.id)
        .order('date', { ascending: false })
        .limit(10);

      if (error) throw error;
      setEntries(data || []);
    } catch (error) {
      console.error('Error fetching logbook entries:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveEntry = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from('logbook_entries')
        .upsert({
          technician_id: user?.id,
          date: currentEntry.date,
          attendance: currentEntry.attendance,
          readings: currentEntry.readings,
          activities: currentEntry.activities.filter(a => a.trim()),
          handover: currentEntry.handover
        });

      if (error) throw error;

      toast({
        title: 'Entry saved',
        description: 'Logbook entry has been saved successfully',
      });

      fetchLogbookEntries();
    } catch (error) {
      console.error('Error saving logbook entry:', error);
      toast({
        title: 'Error saving entry',
        description: 'Failed to save logbook entry',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const addActivity = () => {
    setCurrentEntry(prev => ({
      ...prev,
      activities: [...prev.activities, '']
    }));
  };

  const updateActivity = (index: number, value: string) => {
    setCurrentEntry(prev => ({
      ...prev,
      activities: prev.activities.map((activity, i) => i === index ? value : activity)
    }));
  };

  const removeActivity = (index: number) => {
    setCurrentEntry(prev => ({
      ...prev,
      activities: prev.activities.filter((_, i) => i !== index)
    }));
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Digital Logbook</h1>
        <p className="text-muted-foreground">Record daily activities, readings, and handover notes</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5" />
              Today's Entry
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="date">Date</Label>
                <Input
                  id="date"
                  type="date"
                  value={currentEntry.date}
                  onChange={(e) => setCurrentEntry(prev => ({ ...prev, date: e.target.value }))}
                />
              </div>
              <div>
                <Label>Attendance</Label>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant={currentEntry.attendance.present ? "default" : "destructive"}>
                    {currentEntry.attendance.present ? "Present" : "Absent"}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="shift_start">Shift Start</Label>
                <Input
                  id="shift_start"
                  type="time"
                  value={currentEntry.attendance.shift_start}
                  onChange={(e) => setCurrentEntry(prev => ({
                    ...prev,
                    attendance: { ...prev.attendance, shift_start: e.target.value }
                  }))}
                />
              </div>
              <div>
                <Label htmlFor="shift_end">Shift End</Label>
                <Input
                  id="shift_end"
                  type="time"
                  value={currentEntry.attendance.shift_end}
                  onChange={(e) => setCurrentEntry(prev => ({
                    ...prev,
                    attendance: { ...prev.attendance, shift_end: e.target.value }
                  }))}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <Label>Activities</Label>
                <Button size="sm" variant="outline" onClick={addActivity}>
                  <Plus className="h-3 w-3 mr-1" />
                  Add
                </Button>
              </div>
              <div className="space-y-2">
                {currentEntry.activities.map((activity, index) => (
                  <div key={index} className="flex gap-2">
                    <Input
                      placeholder="Describe activity..."
                      value={activity}
                      onChange={(e) => updateActivity(index, e.target.value)}
                    />
                    {currentEntry.activities.length > 1 && (
                      <Button size="sm" variant="outline" onClick={() => removeActivity(index)}>
                        <X className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <Label htmlFor="handover">Handover Notes</Label>
              <Textarea
                id="handover"
                placeholder="Any important notes for the next shift..."
                value={currentEntry.handover}
                onChange={(e) => setCurrentEntry(prev => ({ ...prev, handover: e.target.value }))}
                rows={3}
              />
            </div>

            <Button onClick={saveEntry} disabled={saving} className="w-full">
              <Save className="mr-2 h-4 w-4" />
              {saving ? 'Saving...' : 'Save Entry'}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Recent Entries
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center p-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : entries.length === 0 ? (
              <div className="text-center p-8 text-muted-foreground">
                <BookOpen className="mx-auto h-12 w-12 mb-4 opacity-50" />
                <p>No logbook entries yet</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table className="w-full">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-auto">Date</TableHead>
                      <TableHead className="w-auto">Activities</TableHead>
                      <TableHead className="w-auto">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {entries.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell>{new Date(entry.date).toLocaleDateString()}</TableCell>
                        <TableCell>{entry.activities.length} activities</TableCell>
                        <TableCell>
                          <Badge variant="default">Complete</Badge>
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
    </div>
  );
};