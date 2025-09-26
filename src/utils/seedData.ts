import { supabase } from '@/integrations/supabase/client';

export const seedSampleData = async () => {
  try {
    console.log('Seeding sample data...');

    // Create sample plants
    const { data: plants, error: plantsError } = await supabase
      .from('plants')
      .insert([
        { name: 'Plant A', code: 'PA', location: 'North Building' },
        { name: 'Plant B', code: 'PB', location: 'South Building' },
        { name: 'Plant C', code: 'PC', location: 'East Building' }
      ])
      .select();

    if (plantsError) {
      console.log('Plants already exist or error:', plantsError.message);
    } else {
      console.log('Created plants:', plants);
    }

    // Create sample zones
    const { data: zones, error: zonesError } = await supabase
      .from('zones')
      .insert([
        { name: 'Zone 1', code: 'Z1', plant_id: plants?.[0]?.id || '1' },
        { name: 'Zone 2', code: 'Z2', plant_id: plants?.[0]?.id || '1' },
        { name: 'Zone 3', code: 'Z3', plant_id: plants?.[1]?.id || '2' }
      ])
      .select();

    if (zonesError) {
      console.log('Zones already exist or error:', zonesError.message);
    } else {
      console.log('Created zones:', zones);
    }

    // Create sample areas
    const { data: areas, error: areasError } = await supabase
      .from('areas')
      .insert([
        { name: 'Area 1', code: 'A1', zone_id: zones?.[0]?.id || '1' },
        { name: 'Area 2', code: 'A2', zone_id: zones?.[0]?.id || '1' },
        { name: 'Area 3', code: 'A3', zone_id: zones?.[1]?.id || '2' }
      ])
      .select();

    if (areasError) {
      console.log('Areas already exist or error:', areasError.message);
    } else {
      console.log('Created areas:', areas);
    }

    // Create sample checklists
    const { data: checklists, error: checklistsError } = await supabase
      .from('checklists')
      .insert([
        {
          name: 'Daily Safety Inspection',
          description: 'Daily safety checks for equipment',
          frequency: 'daily',
          plant_id: plants?.[0]?.id || '1',
          zone_id: zones?.[0]?.id || '1',
          area_id: areas?.[0]?.id || '1',
          status: 'active'
        },
        {
          name: 'Weekly Maintenance Check',
          description: 'Weekly maintenance inspection',
          frequency: 'weekly',
          plant_id: plants?.[1]?.id || '2',
          zone_id: zones?.[2]?.id || '3',
          area_id: areas?.[2]?.id || '3',
          status: 'active'
        }
      ])
      .select();

    if (checklistsError) {
      console.log('Checklists already exist or error:', checklistsError.message);
    } else {
      console.log('Created checklists:', checklists);
    }

    // Create sample activity log entries
    const { data: activityLog, error: activityLogError } = await supabase
      .from('activity_log')
      .insert([
        {
          user_id: '1',
          action_type: 'checklist_completed',
          description: 'Completed Daily Safety Inspection',
          details: { checklist_id: checklists?.[0]?.id || '1' }
        },
        {
          user_id: '1',
          action_type: 'user_created',
          description: 'Created new user account',
          details: { user_name: 'John Technician' }
        },
        {
          user_id: '1',
          action_type: 'checklist_assigned',
          description: 'Assigned checklist to technician',
          details: { checklist_name: 'Weekly Maintenance Check' }
        }
      ])
      .select();

    if (activityLogError) {
      console.log('Activity log already exists or error:', activityLogError.message);
    } else {
      console.log('Created activity log entries:', activityLog);
    }

    // Create sample issues
    const { data: issues, error: issuesError } = await supabase
      .from('issues')
      .insert([
        {
          title: 'Equipment Malfunction',
          description: 'Pump not working properly',
          severity: 'high',
          status: 'open',
          plant_id: plants?.[0]?.id || '1',
          zone_id: zones?.[0]?.id || '1',
          area_id: areas?.[0]?.id || '1'
        },
        {
          title: 'Safety Concern',
          description: 'Slippery floor in Zone 2',
          severity: 'medium',
          status: 'in_progress',
          plant_id: plants?.[1]?.id || '2',
          zone_id: zones?.[2]?.id || '3',
          area_id: areas?.[2]?.id || '3'
        }
      ])
      .select();

    if (issuesError) {
      console.log('Issues already exist or error:', issuesError.message);
    } else {
      console.log('Created issues:', issues);
    }

    console.log('Sample data seeding completed!');
    return true;
  } catch (error) {
    console.error('Error seeding sample data:', error);
    return false;
  }
};
