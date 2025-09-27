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
  X
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface ActivityEntry {
  id: string;
  timestamp: string;
  activity_type: string;
  activity_description: string;
  plant_name: string;
  zone_name: string;
  area_name: string;
  shift: string;
  created_by: string;
  created_at: string;
}

interface ActivityLogbookData {
  date: string;
  activities: ActivityEntry[];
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
      
      // Fetch activities for the current user
      const { data: activitiesData, error } = await supabase
        .from('logbook_entries')
        .select(`
          id,
          date,
          activities,
          attendance,
          readings,
          handover,
          technician_id,
          created_at
        `)
        .eq('technician_id', user?.id)
        .order('date', { ascending: false });

      if (error) throw error;

      // Group activities by date
      const groupedActivities = activitiesData?.reduce((acc: any, entry: any) => {
        // Convert database date (YYYY-MM-DD) to display format (DD/MM/YYYY)
        const dbDate = new Date(entry.date);
        const displayDate = dbDate.toLocaleDateString('en-GB');
        
        if (!acc[displayDate]) {
          acc[displayDate] = {
            date: displayDate,
            activities: [],
            plant_name: 'Jeddah Plant 1', // Default plant name
            zone_name: 'Zone B', // Default zone name
            area_name: 'Boiler Room A12', // Default area name
            shift: 'All Shifts'
          };
        }
        
        // Process activities array
        if (entry.activities && Array.isArray(entry.activities)) {
          entry.activities.forEach((activity: string, index: number) => {
            const [activityType, ...descriptionParts] = activity.split(': ');
            const activityDescription = descriptionParts.join(': ');
            
            acc[displayDate].activities.push({
              id: `${entry.id}-${index}`,
              timestamp: new Date(entry.created_at).toLocaleTimeString('en-US', { 
                hour: 'numeric', 
                minute: '2-digit',
                hour12: true 
              }),
              activity_type: activityType || 'Activity',
              activity_description: activityDescription || activity,
              plant_name: 'Jeddah Plant 1',
              zone_name: 'Zone B',
              area_name: 'Boiler Room A12',
              shift: 'All Shifts',
              created_by: entry.technician_id,
              created_at: entry.created_at
            });
          });
        }
        
        return acc;
      }, {});

      const activitiesList = Object.values(groupedActivities || {}) as ActivityLogbookData[];
      
      // If no activities, add today's date as an empty entry
      if (activitiesList.length === 0) {
        const today = new Date().toLocaleDateString('en-GB');
        activitiesList.push({
          date: today,
          activities: [],
          plant_name: 'Jeddah Plant 1',
          zone_name: 'Zone B',
          area_name: 'Boiler Room A12',
          shift: 'All Shifts'
        });
      }
      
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
      const newActivityString = newActivity.activity_type + ': ' + newActivity.activity_description;

      // First, check if there's already an entry for today
      const { data: existingEntry, error: fetchError } = await supabase
        .from('logbook_entries')
        .select('id, activities')
        .eq('date', today)
        .eq('technician_id', user?.id)
        .single();

      if (fetchError && fetchError.code !== 'PGRST116') { // PGRST116 is "not found" error
        throw fetchError;
      }

      if (existingEntry) {
        // Update existing entry by adding to activities array
        const updatedActivities = [...(existingEntry.activities || []), newActivityString];
        
        const { error: updateError } = await supabase
          .from('logbook_entries')
          .update({ activities: updatedActivities })
          .eq('id', existingEntry.id);

        if (updateError) throw updateError;
      } else {
        // Create new entry
        const { error: insertError } = await supabase
          .from('logbook_entries')
          .insert({
            date: today,
            technician_id: user?.id,
            activities: [newActivityString]
          });

        if (insertError) throw insertError;
      }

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
    const [activityType, ...descriptionParts] = activity.activity_description.split(': ');
    setEditingActivity({
      id: activity.id,
      activity_type: activityType || activity.activity_type,
      activity_description: descriptionParts.join(': ') || activity.activity_description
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

      // Find the logbook entry that contains this activity
      const today = new Date().toISOString().split('T')[0];
      const { data: existingEntry, error: fetchError } = await supabase
        .from('logbook_entries')
        .select('id, activities')
        .eq('date', today)
        .eq('technician_id', user?.id)
        .single();

      if (fetchError) throw fetchError;

      // Update the activities array
      const updatedActivities = existingEntry.activities.map((activity: string, index: number) => {
        if (index === parseInt(editingActivity.id.split('-')[1])) {
          return editingActivity.activity_type + ': ' + editingActivity.activity_description;
        }
        return activity;
      });

      const { error: updateError } = await supabase
        .from('logbook_entries')
        .update({ activities: updatedActivities })
        .eq('id', existingEntry.id);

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
      // Find the logbook entry that contains this activity
      const today = new Date().toISOString().split('T')[0];
      const { data: existingEntry, error: fetchError } = await supabase
        .from('logbook_entries')
        .select('id, activities')
        .eq('date', today)
        .eq('technician_id', user?.id)
        .single();

      if (fetchError) throw fetchError;

      // Remove the activity from the array
      const activityIndex = parseInt(activity.id.split('-')[1]);
      const updatedActivities = existingEntry.activities.filter((_: any, index: number) => index !== activityIndex);

      if (updatedActivities.length === 0) {
        // If no activities left, delete the entire entry
        const { error: deleteError } = await supabase
          .from('logbook_entries')
          .delete()
          .eq('id', existingEntry.id);

        if (deleteError) throw deleteError;
      } else {
        // Update the entry with remaining activities
        const { error: updateError } = await supabase
          .from('logbook_entries')
          .update({ activities: updatedActivities })
          .eq('id', existingEntry.id);

        if (updateError) throw updateError;
      }

      toast({
        title: 'Success',
        description: 'Activity deleted successfully',
      });

      fetchActivities();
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
    
    const matchesSearch = activity.activities.some(act => 
      act.activity_type.toLowerCase().includes(searchTerm.toLowerCase()) ||
      act.activity_description.toLowerCase().includes(searchTerm.toLowerCase())
    );
    
    return matchesSearch;
  });

  const getActivityTypeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case 'attendance':
        return 'text-green-600';
      case 'live reading':
        return 'text-blue-600';
      case 'activity during shift':
        return 'text-purple-600';
      case 'handover':
        return 'text-orange-600';
      default:
        return 'text-gray-600';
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
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Activity Logbook</h1>
          <p className="text-muted-foreground">
            Updated today at {new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
          </p>
        </div>
        <Button 
          variant="destructive" 
          size="sm"
          onClick={handleClearLogbook}
        >
          <Trash2 className="h-4 w-4 mr-2" />
          Clear Logbook
        </Button>
      </div>

      {/* Search Filter */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1">
          <label htmlFor="search" className="block text-sm font-medium text-gray-700 mb-2">
            Search Activities
          </label>
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              id="search"
              placeholder="Search by activity type or description..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>
      </div>

      {/* Activity Entries */}
      <div className="space-y-4">
        {filteredActivities.length === 0 ? (
          <Card>
            <CardContent className="text-center py-8">
              <Activity className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">No activities found</p>
              <Dialog open={addActivityOpen} onOpenChange={setAddActivityOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-green-600 hover:bg-green-700">
                    <Plus className="h-4 w-4 mr-2" />
                    Add Your First Activity
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>Add New Activity</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="activity-type" className="block text-sm font-medium text-gray-700 mb-2">
                        Activity Type *
                      </label>
                      <Select 
                        value={newActivity.activity_type} 
                        onValueChange={(value) => setNewActivity(prev => ({ ...prev, activity_type: value }))}
                      >
                        <SelectTrigger id="activity-type">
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
                      <label htmlFor="activity-description" className="block text-sm font-medium text-gray-700 mb-2">
                        Activity Description *
                      </label>
                      <Textarea
                        id="activity-description"
                        placeholder="Describe the activity in detail..."
                        value={newActivity.activity_description}
                        onChange={(e) => setNewActivity(prev => ({ ...prev, activity_description: e.target.value }))}
                        rows={3}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        onClick={handleAddActivity}
                        className="flex-1 bg-green-600 hover:bg-green-700"
                      >
                        Add Activity
                      </Button>
                      <Button 
                        variant="outline" 
                        onClick={() => setAddActivityOpen(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </CardContent>
          </Card>
        ) : (
          filteredActivities.map((dayData) => {
            const isExpanded = expandedDates.has(dayData.date);
            const isToday = dayData.date === new Date().toLocaleDateString('en-GB');
            
            return (
              <Card key={dayData.date} className="overflow-hidden">
                <CardHeader 
                  className="cursor-pointer hover:bg-gray-50 transition-colors"
                  onClick={() => toggleDateExpansion(dayData.date)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <CardTitle className="text-lg">
                        {isToday ? 'Today' : dayData.date}
                      </CardTitle>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <MapPin className="h-4 w-4 text-green-600" />
                          <span>Plant - Zone/Area</span>
                        </div>
                        <span>{dayData.plant_name} - {dayData.zone_name} / {dayData.area_name}</span>
                        <div className="flex items-center gap-1">
                          <Clock className="h-4 w-4 text-green-600" />
                          <span>Shift</span>
                        </div>
                        <span>{dayData.shift}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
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
                </CardHeader>
                
                {isExpanded && (
                  <CardContent>
                    <div className="relative">
                      {/* Timeline */}
                      <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-gray-300"></div>
                      
                      <div className="space-y-4">
                        {dayData.activities.map((activity, index) => (
                          <div key={activity.id} className="relative flex items-start gap-4">
                            <div className="relative z-10 flex items-center justify-center w-12 h-12 bg-white border-2 border-green-600 rounded-full">
                              <Clock className="h-5 w-5 text-green-600" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-sm font-medium text-gray-500">
                                  {activity.timestamp}
                                </span>
                                <Badge 
                                  variant="outline" 
                                  className={`${getActivityTypeColor(activity.activity_type)} border-current`}
                                >
                                  {activity.activity_type}
                                </Badge>
                              </div>
                              <p className="text-sm text-gray-700">
                                {activity.activity_description}
                              </p>
                            </div>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                                onClick={() => handleEditActivity(activity)}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                onClick={() => handleDeleteActivity(activity)}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    
                    {/* Add Activity Button */}
                    <div className="mt-6">
                      <Dialog open={addActivityOpen} onOpenChange={setAddActivityOpen}>
                        <DialogTrigger asChild>
                          <Button className="w-full bg-green-600 hover:bg-green-700">
                            <Plus className="h-4 w-4 mr-2" />
                            Add Activity
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-md">
                          <DialogHeader>
                            <DialogTitle>Add New Activity</DialogTitle>
                          </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="activity-type-empty" className="block text-sm font-medium text-gray-700 mb-2">
                        Activity Type *
                      </label>
                      <Select 
                        value={newActivity.activity_type} 
                        onValueChange={(value) => setNewActivity(prev => ({ ...prev, activity_type: value }))}
                      >
                        <SelectTrigger id="activity-type-empty">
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
                      <label htmlFor="activity-description-empty" className="block text-sm font-medium text-gray-700 mb-2">
                        Activity Description *
                      </label>
                      <Textarea
                        id="activity-description-empty"
                        placeholder="Describe the activity in detail..."
                        value={newActivity.activity_description}
                        onChange={(e) => setNewActivity(prev => ({ ...prev, activity_description: e.target.value }))}
                        rows={3}
                      />
                    </div>
                            <div className="flex gap-2">
                              <Button 
                                onClick={handleAddActivity}
                                className="flex-1 bg-green-600 hover:bg-green-700"
                              >
                                Add Activity
                              </Button>
                              <Button 
                                variant="outline" 
                                onClick={() => setAddActivityOpen(false)}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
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
        <DialogContent className="sm:max-w-md">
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
            <div className="flex gap-2">
              <Button 
                onClick={handleUpdateActivity}
                className="flex-1 bg-green-600 hover:bg-green-700"
              >
                Update Activity
              </Button>
              <Button 
                variant="outline" 
                onClick={() => setEditActivityOpen(false)}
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
