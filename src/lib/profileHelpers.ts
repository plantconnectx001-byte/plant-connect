// Helper functions for working with user profiles and their dynamic plant/zone/area data
import { supabase } from '@/integrations/supabase/client';
import { Tables } from '@/integrations/supabase/types';

export type ProfileWithDetails = Tables<'profiles'> & {
  plant?: { id: string; name: string; code: string } | null;
  zone?: { id: string; name: string; code: string } | null;
  area?: { id: string; name: string; code: string } | null;
};

/**
 * Fetches a user profile with dynamic plant, zone, and area names
 * This ensures data consistency - names are always current
 */
export async function fetchProfileWithDetails(userId: string): Promise<ProfileWithDetails | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select(`
      *,
      plant:plants(id, name, code),
      zone:zones(id, name, code),
      area:areas(id, name, code)
    `)
    .eq('user_id', userId)
    .single();

  if (error) {
    console.error('Error fetching profile with details:', error);
    return null;
  }

  return data;
}

/**
 * Fetches all user profiles with dynamic plant, zone, and area names
 * This ensures data consistency across all users
 */
export async function fetchAllProfilesWithDetails(): Promise<ProfileWithDetails[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select(`
      *,
      plant:plants(id, name, code),
      zone:zones(id, name, code),
      area:areas(id, name, code)
    `)
    .order('name');

  if (error) {
    console.error('Error fetching profiles with details:', error);
    return [];
  }

  return data || [];
}

/**
 * Updates a user's plant, zone, or area assignment using IDs instead of names
 * This ensures referential integrity
 */
export async function updateProfileAssignment(
  profileId: string,
  updates: {
    plant_id?: string | null;
    zone_id?: string | null;
    area_id?: string | null;
  }
): Promise<boolean> {
  const { error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', profileId);

  if (error) {
    console.error('Error updating profile assignment:', error);
    return false;
  }

  return true;
}

/**
 * Gets the display name for a plant, zone, or area
 * Returns the current name from the referenced table
 */
export function getDisplayName(item: { name: string } | null | undefined): string {
  // Debug logging to help identify the issue
  if (item && typeof item === 'object' && !item.name) {
    console.warn('getDisplayName received unexpected object:', item);
  }
  
  // Handle case where item might be a string (old data structure)
  if (typeof item === 'string') {
    return item;
  }
  
  return item?.name || 'N/A';
}

/**
 * Gets the full location path for a user (Plant > Zone > Area)
 * Uses dynamic data to ensure accuracy
 */
export function getLocationPath(profile: ProfileWithDetails): string {
  const parts: string[] = [];
  
  if (profile.plant) {
    parts.push(profile.plant.name);
  }
  
  if (profile.zone) {
    parts.push(profile.zone.name);
  }
  
  if (profile.area) {
    parts.push(profile.area.name);
  }
  
  return parts.join(' > ') || 'Not assigned';
}
