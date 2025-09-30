import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { 
  Calendar, 
  Search, 
  Plus, 
  ChevronDown, 
  ChevronUp, 
  MapPin, 
  Clock, 
  Trash2,
  Activity,
  Edit,
  X,
  CheckCircle,
  BarChart3,
  Wrench,
  Handshake,
  AlertTriangle
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface ActivityEntry {
  id: string;
  logbook_entry_id: string;
  activity_type: string;
  activity_description: string;
  created_at: string;
  updated_at: string;
}

interface LogbookEntry {
  id: string;
  date: string;
  technician_id: string;
  attendance: any;
  readings: any;
  handover: string | null;
  created_at: string;
  updated_at: string;
  activities: ActivityEntry[];
}

interface ActivityLogbookData {
  date: string;
  logbook_entry: LogbookEntry;
  plant_name: string;
  zone_name: string;
  area_name: string;
  shift: string;
}

export const ActivityLogbook = () => {
  const { user } = useAuth();
  const [activities, setActivities] = useState<ActivityLogbookData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());
  const [addActivityOpen, setAddActivityOpen] = useState(false);
  const [editActivityOpen, setEditActivityOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<{id: string, activity_type: string, activity_description: string} | null>(null);
  const [newActivity, setNewActivity] = useState({
    activity_type: '',
    activity_description: ''
  });

  useEffect(() => {
    fetchActivities();
    // Expand today's date by default
    const today = new Date().toLocaleDateString('en-GB');
    setExpandedDates(new Set([today]));
  }, []);

  const fetchActivities = async () => {
    try {
      setLoading(true);
      
      // Fetch logbook entries with their individual activities
      const { data: logbookData, error } = await supabase
        .from('logbook_entries')
        .select(`
          id,
          date,
          attendance,
          readings,
          handover,
          technician_id,
          created_at,
          updated_at,
          individual_activities (
            id,
            logbook_entry_id,
            activity_type,
            activity_description,
            created_at,
            updated_at
          )
        `)
        .eq('technician_id', user?.id)
        .order('date', { ascending: false });

      if (error) throw error;

      // Convert to the expected format
      const activitiesList = logbookData?.map((entry: any) => {
        // Convert database date (YYYY-MM-DD) to display format (DD/MM/YYYY)
        const dbDate = new Date(entry.date);
        const displayDate = dbDate.toLocaleDateString('en-GB');
        
        return {
          date: displayDate,
          logbook_entry: {
            id: entry.id,
            date: entry.date,
            technician_id: entry.technician_id,
            attendance: entry.attendance,
            readings: entry.readings,
            handover: entry.handover,
            created_at: entry.created_at,
            updated_at: entry.updated_at,
            activities: (entry.individual_activities || []).map((activity: any) => ({
              ...activity,
              logbook_entry_id: entry.id // Ensure logbook_entry_id is set
            }))
          },
          plant_name: 'Jeddah Plant 1', // Default plant name
          zone_name: 'Zone B', // Default zone name
          area_name: 'Boiler Room A12', // Default area name
          shift: 'All Shifts'
        };
      }) || [];
      
      // Don't add empty entries - only show actual data
      
      setActivities(activitiesList);
    } catch (error) {
      console.error('Error fetching activities:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch activities',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddActivity = async () => {
    try {
      if (!newActivity.activity_type || !newActivity.activity_description) {
        toast({
          title: 'Validation Error',
          description: 'Please fill in all fields',
          variant: 'destructive',
        });
        return;
      }

      const today = new Date().toISOString().split('T')[0];

      // First, check if there's already a logbook entry for today
      const { data: existingEntry, error: fetchError } = await supabase
        .from('logbook_entries')
        .select('id')
        .eq('date', today)
        .eq('technician_id', user?.id)
        .single();

      let logbookEntryId: string;

      if (fetchError && fetchError.code !== 'PGRST116') { // PGRST116 is "not found" error
        throw fetchError;
      }

      if (existingEntry) {
        logbookEntryId = existingEntry.id;
      } else {
        // Create new logbook entry first
        const { data: newLogbookEntry, error: insertError } = await supabase
          .from('logbook_entries')
          .insert({
            date: today,
            technician_id: user?.id,
            attendance: {},
            readings: {},
            handover: null
          })
          .select('id')
          .single();

        if (insertError) throw insertError;
        logbookEntryId = newLogbookEntry.id;
      }

      // Now add the individual activity
      const { error: activityError } = await supabase
        .from('individual_activities')
        .insert({
          logbook_entry_id: logbookEntryId,
          activity_type: newActivity.activity_type,
          activity_description: newActivity.activity_description
        });

      if (activityError) throw activityError;

      toast({
        title: 'Success',
        description: 'Activity added successfully',
      });

      setNewActivity({ activity_type: '', activity_description: '' });
      setAddActivityOpen(false);
      fetchActivities();
    } catch (error) {
      console.error('Error adding activity:', error);
      toast({
        title: 'Error',
        description: 'Failed to add activity',
        variant: 'destructive',
      });
    }
  };

  const handleClearLogbook = async () => {
    try {
      const { error } = await supabase
        .from('logbook_entries')
        .delete()
        .eq('technician_id', user?.id);

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Logbook cleared successfully',
      });

      fetchActivities();
    } catch (error) {
      console.error('Error clearing logbook:', error);
      toast({
        title: 'Error',
        description: 'Failed to clear logbook',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteDateGroup = async (date: string) => {
    try {
      // Find the logbook entry for this date
      const displayDate = new Date(date.split('/').reverse().join('-')).toISOString().split('T')[0];
      
      // Delete the logbook entry (this will cascade delete all individual activities)
      const { error } = await supabase
        .from('logbook_entries')
        .delete()
        .eq('date', displayDate)
        .eq('technician_id', user?.id);

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Date group deleted successfully',
      });

      fetchActivities();
    } catch (error) {
      console.error('Error deleting date group:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete date group',
        variant: 'destructive',
      });
    }
  };

  const handleEditActivity = (activity: ActivityEntry) => {
    setEditingActivity({
      id: activity.id,
      activity_type: activity.activity_type,
      activity_description: activity.activity_description
    });
    setEditActivityOpen(true);
  };

  const handleUpdateActivity = async () => {
    try {
      if (!editingActivity?.activity_type || !editingActivity?.activity_description) {
        toast({
          title: 'Validation Error',
          description: 'Please fill in all fields',
          variant: 'destructive',
        });
        return;
      }

      // Update the individual activity
      const { error: updateError } = await supabase
        .from('individual_activities')
        .update({
          activity_type: editingActivity.activity_type,
          activity_description: editingActivity.activity_description,
          updated_at: new Date().toISOString()
        })
        .eq('id', editingActivity.id);

      if (updateError) throw updateError;

      toast({
        title: 'Success',
        description: 'Activity updated successfully',
      });

      setEditingActivity(null);
      setEditActivityOpen(false);
      fetchActivities();
    } catch (error) {
      console.error('Error updating activity:', error);
      toast({
        title: 'Error',
        description: 'Failed to update activity',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteActivity = async (activity: ActivityEntry) => {
    try {
      // Check if activity has a valid ID
      if (!activity.id || activity.id === 'undefined' || activity.id === '') {
        console.error('Invalid activity ID:', activity.id);
        toast({
          title: 'Error',
          description: 'Cannot delete activity: Invalid activity ID',
          variant: 'destructive',
        });
        return;
      }

      // Check if logbook_entry_id is valid
      if (!activity.logbook_entry_id || activity.logbook_entry_id === 'undefined' || activity.logbook_entry_id === '') {
        console.error('Invalid logbook_entry_id:', activity.logbook_entry_id);
        toast({
          title: 'Error',
          description: 'Cannot delete activity: Invalid logbook entry reference',
          variant: 'destructive',
        });
        return;
      }

      // Delete the individual activity
      const { error: deleteError } = await supabase
        .from('individual_activities')
        .delete()
        .eq('id', activity.id);

      if (deleteError) {
        console.error('Delete error:', deleteError);
        throw deleteError;
      }

      // Check if this was the last activity for the logbook entry
      const { data: remainingActivities, error: checkError } = await supabase
        .from('individual_activities')
        .select('id')
        .eq('logbook_entry_id', activity.logbook_entry_id);

      if (checkError) {
        console.error('Check remaining activities error:', checkError);
        // Don't throw here, just log the error and continue
        console.warn('Could not check remaining activities, but activity was deleted successfully');
      } else {
        // If no activities left, delete the entire logbook entry
        if (remainingActivities && remainingActivities.length === 0) {
          const { error: deleteLogbookError } = await supabase
            .from('logbook_entries')
            .delete()
            .eq('id', activity.logbook_entry_id);

          if (deleteLogbookError) {
            console.error('Delete logbook entry error:', deleteLogbookError);
            // Don't throw here either, the activity was already deleted
            console.warn('Could not delete logbook entry, but activity was deleted successfully');
          }
        }
      }

      toast({
        title: 'Success',
        description: 'Activity deleted successfully',
      });

      // Refresh the activities list
      await fetchActivities();
    } catch (error) {
      console.error('Error deleting activity:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete activity',
        variant: 'destructive',
      });
    }
  };

  const toggleDateExpansion = (date: string) => {
    const newExpanded = new Set(expandedDates);
    if (newExpanded.has(date)) {
      newExpanded.delete(date);
    } else {
      newExpanded.add(date);
    }
    setExpandedDates(newExpanded);
  };

  const filteredActivities = activities.filter(activity => {
    // If no search term, show all activities
    if (!searchTerm) {
      return true;
    }
    
    const matchesSearch = activity.logbook_entry.activities.some(act => 
      act.activity_type.toLowerCase().includes(searchTerm.toLowerCase()) ||
      act.activity_description.toLowerCase().includes(searchTerm.toLowerCase())
    );
    
    return matchesSearch;
  });

  const getActivityTypeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case 'attendance':
        return 'text-green-600 bg-green-50 border-green-200';
      case 'live reading':
        return 'text-blue-600 bg-blue-50 border-blue-200';
      case 'activity during shift':
        return 'text-purple-600 bg-purple-50 border-purple-200';
      case 'handover':
        return 'text-orange-600 bg-orange-50 border-orange-200';
      default:
        return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getActivityTypeIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'attendance':
        return <CheckCircle className="h-4 w-4" />;
      case 'live reading':
        return <BarChart3 className="h-4 w-4" />;
      case 'activity during shift':
        return <Wrench className="h-4 w-4" />;
      case 'handover':
        return <Handshake className="h-4 w-4" />;
      default:
        return <Activity className="h-4 w-4" />;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Activity className="h-8 w-8 animate-spin mx-auto mb-4 text-green-600" />
          <p className="text-muted-foreground">Loading activities...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto px-3 sm:px-4 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900">Activity Logbook</h1>
          <p className="text-xs sm:text-sm lg:text-base text-muted-foreground">
            Updated today at {new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
          </p>
        </div>
        <div className="flex flex-col xs:flex-row gap-2">
          <Dialog open={addActivityOpen} onOpenChange={setAddActivityOpen}>
            <DialogTrigger asChild>
              <Button className="bg-green-600 hover:bg-green-700 text-white w-full xs:w-auto">
                <Plus className="h-4 w-4 mr-2" />
                <span className="hidden xs:inline">Add Activity</span>
                <span className="xs:hidden">Add</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="mx-4 sm:mx-0 sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Add New Activity</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <label htmlFor="activity-type-header" className="block text-sm font-medium text-gray-700 mb-2">
                    Activity Type *
                  </label>
                  <Select 
                    value={newActivity.activity_type} 
                    onValueChange={(value) => setNewActivity(prev => ({ ...prev, activity_type: value }))}
                  >
                    <SelectTrigger id="activity-type-header">
                      <SelectValue placeholder="Select activity type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Attendance">Attendance</SelectItem>
                      <SelectItem value="Live Reading">Live Reading</SelectItem>
                      <SelectItem value="Activity During Shift">Activity During Shift</SelectItem>
                      <SelectItem value="Handover">Handover</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label htmlFor="activity-description-header" className="block text-sm font-medium text-gray-700 mb-2">
                    Activity Description *
                  </label>
                  <Textarea
                    id="activity-description-header"
                    placeholder="Describe the activity in detail..."
                    value={newActivity.activity_description}
                    onChange={(e) => setNewActivity(prev => ({ ...prev, activity_description: e.target.value }))}
                    rows={3}
                  />
                </div>
                <div className="flex flex-col xs:flex-row gap-2">
                  <Button 
                    onClick={handleAddActivity}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                  >
                    Add Activity
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => setAddActivityOpen(false)}
                    className="flex-1 xs:flex-none"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
          <Button 
            variant="destructive" 
            size="sm"
            onClick={handleClearLogbook}
            className="w-full xs:w-auto"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            <span className="hidden xs:inline">Clear Logbook</span>
            <span className="xs:hidden">Clear</span>
          </Button>
        </div>
      </div>

      {/* Search Filter */}
      <div className="flex flex-col gap-4">
        <div className="flex-1">
          <label htmlFor="search" className="block text-sm font-medium text-gray-700 mb-2">
            Search Activities
          </label>
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              id="search"
              placeholder="Search activities..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 text-sm sm:text-base"
            />
          </div>
        </div>
      </div>

      {/* Activity Entries */}
      <div className="space-y-4">
        {filteredActivities.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <Activity className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No activities found</h3>
              <p className="text-muted-foreground mb-6">Start by adding your first activity using the button above</p>
            </CardContent>
          </Card>
        ) : (
          filteredActivities.map((dayData) => {
            const isExpanded = expandedDates.has(dayData.date);
            const isToday = dayData.date === new Date().toLocaleDateString('en-GB');
            
            return (
              <Card key={dayData.date} className="overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                <CardHeader 
                  className="cursor-pointer hover:bg-gray-50 transition-colors p-3 sm:p-6"
                  onClick={() => toggleDateExpansion(dayData.date)}
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base sm:text-lg font-semibold text-gray-900">
                        {isToday ? (
                          <span className="flex items-center gap-2">
                            <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                            Today
                          </span>
                        ) : (
                          dayData.date
                        )}
                      </CardTitle>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50 p-1 sm:p-2"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteDateGroup(dayData.date);
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                        {isExpanded ? (
                          <ChevronUp className="h-5 w-5 text-green-600" />
                        ) : (
                          <ChevronDown className="h-5 w-5 text-green-600" />
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 text-xs sm:text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <MapPin className="h-3 w-3 sm:h-4 sm:w-4 text-green-600" />
                        <span className="font-medium">Location:</span>
                        <span>{dayData.plant_name} - {dayData.zone_name} / {dayData.area_name}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3 sm:h-4 sm:w-4 text-green-600" />
                        <span className="font-medium">Shift:</span>
                        <span>{dayData.shift}</span>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                
                {isExpanded && (
                  <CardContent className="pt-0 p-3 sm:p-6">
                    <div className="relative">
                      {/* Timeline */}
                      <div className="absolute left-4 sm:left-6 top-0 bottom-0 w-0.5 bg-gradient-to-b from-green-200 to-green-300"></div>
                      
                      <div className="space-y-4 sm:space-y-6">
                        {dayData.logbook_entry.activities
                          .filter(activity => activity.id && activity.id !== 'undefined' && activity.id !== '')
                          .map((activity, index) => (
                          <div key={activity.id} className="relative flex items-start gap-3 sm:gap-4">
                            <div className="relative z-10 flex items-center justify-center w-8 h-8 sm:w-12 sm:h-12 bg-white border-2 border-green-600 rounded-full shadow-sm">
                              {getActivityTypeIcon(activity.activity_type)}
                            </div>
                            <div className="flex-1 min-w-0 bg-gray-50 rounded-lg p-3 sm:p-4 border border-gray-200">
                              <div className="flex flex-col gap-2 mb-2">
                                <div className="flex flex-col xs:flex-row xs:items-center gap-1 xs:gap-2">
                                  <span className="text-xs sm:text-sm font-medium text-gray-500 flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    {new Date(activity.created_at).toLocaleTimeString('en-US', { 
                                      hour: 'numeric', 
                                      minute: '2-digit',
                                      hour12: true 
                                    })}
                                  </span>
                                  <Badge 
                                    variant="outline" 
                                    className={`${getActivityTypeColor(activity.activity_type)} border-current text-xs w-fit`}
                                  >
                                    {activity.activity_type}
                                  </Badge>
                                </div>
                              </div>
                              <p className="text-xs sm:text-sm text-gray-700 leading-relaxed mb-2">
                                {activity.activity_description}
                              </p>
                              <div className="flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 p-1 sm:p-2 h-6 w-6 sm:h-8 sm:w-8"
                                  onClick={() => handleEditActivity(activity)}
                                >
                                  <Edit className="h-3 w-3 sm:h-4 sm:w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-red-600 hover:text-red-700 hover:bg-red-50 p-1 sm:p-2 h-6 w-6 sm:h-8 sm:w-8"
                                  onClick={() => handleDeleteActivity(activity)}
                                >
                                  <X className="h-3 w-3 sm:h-4 sm:w-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })
        )}
      </div>

      {/* Edit Activity Dialog */}
      <Dialog open={editActivityOpen} onOpenChange={setEditActivityOpen}>
        <DialogContent className="mx-4 sm:mx-0 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Activity</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label htmlFor="edit-activity-type" className="block text-sm font-medium text-gray-700 mb-2">
                Activity Type *
              </label>
              <Select 
                value={editingActivity?.activity_type || ''} 
                onValueChange={(value) => setEditingActivity(prev => prev ? ({ ...prev, activity_type: value }) : null)}
              >
                <SelectTrigger id="edit-activity-type">
                  <SelectValue placeholder="Select activity type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Attendance">Attendance</SelectItem>
                  <SelectItem value="Live Reading">Live Reading</SelectItem>
                  <SelectItem value="Activity During Shift">Activity During Shift</SelectItem>
                  <SelectItem value="Handover">Handover</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label htmlFor="edit-activity-description" className="block text-sm font-medium text-gray-700 mb-2">
                Activity Description *
              </label>
              <Textarea
                id="edit-activity-description"
                placeholder="Describe the activity in detail..."
                value={editingActivity?.activity_description || ''}
                onChange={(e) => setEditingActivity(prev => prev ? ({ ...prev, activity_description: e.target.value }) : null)}
                rows={3}
              />
            </div>
            <div className="flex flex-col xs:flex-row gap-2">
              <Button 
                onClick={handleUpdateActivity}
                className="flex-1 bg-green-600 hover:bg-green-700"
              >
                Update Activity
              </Button>
              <Button 
                variant="outline" 
                onClick={() => setEditActivityOpen(false)}
                className="flex-1 xs:flex-none"
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
