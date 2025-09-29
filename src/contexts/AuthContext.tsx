import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { User as SupabaseUser, Session } from '@supabase/supabase-js';

export type UserRole = 'technician' | 'supervisor' | 'manager' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  plant: string;
  zone?: string;
  avatar?: string;
  plant_id?: string;
  zone_id?: string;
  area_id?: string;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, userData: { name: string; role: UserRole; plant: string; zone?: string }) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authInitialized, setAuthInitialized] = useState(false);

  useEffect(() => {
    let isMounted = true;

    console.log('[Auth] useEffect mount: starting auth initialization');

    // Check if we're online
    const isOnline = navigator.onLine;
    if (!isOnline) {
      console.warn('App is offline - using cached session if available');
    }

    // Helper: build provisional user from session metadata
    const buildProvisionalUser = (s: Session): User => {
      const meta: any = s.user?.user_metadata || {};
      const provisional: User = {
        id: s.user.id,
        name: meta.name || s.user.email?.split('@')[0] || 'User',
        email: s.user.email || '',
        role: (meta.role as UserRole) || 'technician',
        plant: meta.plant || 'Unknown',
        zone: meta.zone,
        avatar: meta.avatar_url,
      };
      console.log('[Auth] Built provisional user from metadata', provisional);
      return provisional;
    };

    // Function to fetch user profile with retry and timeout
    const fetchUserProfile = async (userId: string, retryCount = 0, timeoutMs = 5000) => {
      console.log('[Auth] fetchUserProfile called', { userId, retryCount, timeoutMs });
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => {
          console.warn('[Auth] fetchUserProfile timed out');
          controller.abort();
        }, timeoutMs);

        const { data: profile, error } = await supabase
          .from('profiles')
          .select(`
            *,
            plants(name),
            zones(name),
            areas(name)
          `)
          .eq('user_id', userId)
          .single();

        clearTimeout(timeout);

        if (error) {
          console.error('[Auth] Error fetching user profile:', error);
          
          // Retry once if it's a network error and we haven't retried yet
          if (retryCount === 0 && (error.message.includes('network') || error.message.includes('fetch'))) {
            console.warn('[Auth] Retrying fetchUserProfile due to network error');
            setTimeout(() => {
              if (isMounted) {
                fetchUserProfile(userId, 1, timeoutMs);
              }
            }, 1000);
            return;
          }
          
          return; // keep provisional user on error
        }

        if (profile && isMounted) {
          // Check if user is deactivated
          if (profile.status === 'inactive') {
            console.log('[Auth] User is deactivated, redirecting to deactivated page');
            setUser(null);
            window.location.href = '/deactivated';
            return;
          }

          const nextUser: User = {
            id: profile.user_id,
            name: profile.name,
            email: profile.email,
            role: profile.role as UserRole,
            plant: profile.plants?.name || 'Unknown Plant',
            zone: profile.zones?.name,
            avatar: profile.avatar_url,
            plant_id: profile.plant_id,
            zone_id: profile.zone_id,
            area_id: profile.area_id,
          };
          console.log('[Auth] Profile loaded, updating user', nextUser);
          console.log('[Auth] Raw profile data:', profile);
          console.log('[Auth] Plant ID check:', { plant_id: profile.plant_id, type: typeof profile.plant_id });
          setUser(nextUser);
        } else {
          console.log('[Auth] No profile found for userId', userId);
        }
      } catch (error) {
        console.error('[Auth] Exception fetching user profile:', error);
      }
    };

    // Function to handle auth state changes
    const handleAuthStateChange = async (event: string, s: Session | null) => {
      if (!isMounted) return;
      console.log('[Auth] onAuthStateChange event:', event, { hasSession: !!s, userId: s?.user?.id });

      setSession(s);
      
      if (s?.user) {
        // Set provisional user immediately to avoid blocking UI
        const provisional = buildProvisionalUser(s);
        setUser(provisional);
        // Kick off profile fetch in background without awaiting
        fetchUserProfile(s.user.id);
      } else {
        console.log('[Auth] No session user, clearing user');
        setUser(null);
      }
      
      if (isMounted) {
        console.log('[Auth] onAuthStateChange complete, setting isLoading=false');
        setIsLoading(false);
        setAuthInitialized(true);
      }
    };

    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(handleAuthStateChange);
    console.log('[Auth] Subscribed to onAuthStateChange');

    // Get initial session and fetch profile if exists
    const initializeAuth = async () => {
      console.log('[Auth] initializeAuth: fetching session');
      try {
        const { data: { session: s }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error('[Auth] Error getting session:', error);
          if (isMounted) {
            setIsLoading(false);
            setAuthInitialized(true);
          }
          return;
        }

        console.log('[Auth] getSession result', { hasSession: !!s, userId: s?.user?.id });
        if (s?.user && isMounted) {
          setSession(s);
          const provisional = buildProvisionalUser(s);
          setUser(provisional);
          // Background profile fetch; do not await
          fetchUserProfile(s.user.id);
        }
        
        if (isMounted) {
          console.log('[Auth] initializeAuth complete, setting isLoading=false');
          setIsLoading(false);
          setAuthInitialized(true);
        }
      } catch (error) {
        console.error('[Auth] Exception initializing auth:', error);
        if (isMounted) {
          setIsLoading(false);
          setAuthInitialized(true);
        }
      }
    };

    initializeAuth();

    return () => {
      isMounted = false;
      subscription.unsubscribe();
      console.log('[Auth] useEffect cleanup: unsubscribed from onAuthStateChange');
    };
  }, []);

  const login = async (email: string, password: string) => {
    console.log('[Auth] login called', { email });
    setIsLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    
    if (error) {
      console.error('[Auth] login error', error);
      setIsLoading(false);
      throw error;
    } else {
      console.log('[Auth] login success (onAuthStateChange will handle user)');
    }
  };

  const signup = async (email: string, password: string, userData: { name: string; role: UserRole; plant: string; zone?: string }) => {
    console.log('[Auth] signup called', { email, userData });
    setIsLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: userData,
        emailRedirectTo: `${window.location.origin}/dashboard`
      }
    });
    
    if (error) {
      console.error('[Auth] signup error', error);
      setIsLoading(false);
      throw error;
    } else {
      console.log('[Auth] signup success (verify email may be required)');
    }
  };

  const logout = async () => {
    console.log('[Auth] logout called');
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error('[Auth] logout error', error);
      throw error;
    } else {
      console.log('[Auth] logout success');
    }
  };

  const resetPassword = async (email: string) => {
    console.log('[Auth] resetPassword called', { email });
    
    try {
      const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      
      console.log('[Auth] resetPassword response', { data, error });
      console.log('[Auth] Full response details:', {
        data: JSON.stringify(data, null, 2),
        error: error ? {
          message: error.message,
          status: error.status,
          statusText: error.statusText,
          name: error.name
        } : null
      });
      
      if (error) {
        console.error('[Auth] resetPassword error', error);
        throw error;
      } else {
        console.log('[Auth] resetPassword success - email sent', data);
      // Even if no error, check if email was actually queued
      if (!data || Object.keys(data).length === 0) {
        console.log('[Auth] No data returned from resetPasswordForEmail - this is normal for password reset emails');
        console.log('[Auth] Supabase sends password reset emails asynchronously, so no data is returned');
      }
        return data;
      }
    } catch (error) {
      console.error('[Auth] resetPassword exception:', error);
      throw error;
    }
  };

  const value = {
    user,
    session,
    login,
    signup,
    logout,
    resetPassword,
    isLoading,
  };

  console.log('[Auth] Provider render', { hasUser: !!user, isLoading });

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};