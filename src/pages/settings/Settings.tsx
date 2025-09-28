import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Settings as SettingsIcon, Save, Bell } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface NotificationSettings {
  push_notifications: boolean;
  email_checklist_assignments: boolean;
  email_submission_approvals: boolean;
  email_issue_alerts: boolean;
  email_weekly_reports: boolean;
  notification_sound: boolean;
  notification_desktop: boolean;
}

export const Settings = () => {
  const { user } = useAuth();
  const [settings, setSettings] = useState<NotificationSettings>({
    push_notifications: true,
    email_checklist_assignments: true,
    email_submission_approvals: true,
    email_issue_alerts: true,
    email_weekly_reports: false,
    notification_sound: true,
    notification_desktop: true
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchSettings();
    }
  }, [user]);

  const fetchSettings = async () => {
    try {
      // In a real app, you'd fetch from a settings table
      // For now, we'll use the default values
      setLoading(false);
    } catch (error) {
      console.error('Error fetching settings:', error);
      setLoading(false);
    }
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      // In a real app, you'd save to a settings table
      // For now, we'll just simulate the save
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      toast({
        title: 'Settings saved',
        description: 'Notification settings have been updated successfully',
      });
    } catch (error) {
      console.error('Error saving settings:', error);
      toast({
        title: 'Error saving settings',
        description: 'Failed to save notification settings',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const updateSetting = (key: keyof NotificationSettings, value: any) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const resetToDefaults = () => {
    setSettings({
      push_notifications: true,
      email_checklist_assignments: true,
      email_submission_approvals: true,
      email_issue_alerts: true,
      email_weekly_reports: false,
      notification_sound: true,
      notification_desktop: true
    });
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <SettingsIcon className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Access denied. Admin privileges required.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Notification Settings</h1>
          <p className="text-muted-foreground text-sm sm:text-base">Configure your notification preferences</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Button variant="outline" onClick={resetToDefaults} className="w-full sm:w-auto">
            Reset to Defaults
          </Button>
          <Button onClick={saveSettings} disabled={saving} className="w-full sm:w-auto">
            <Save className="mr-2 h-4 w-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </Button>
        </div>
      </div>

      <div className="space-y-6">
        {/* Notification Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Notification Preferences
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* General Notifications */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">General Notifications</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="push-notifications">Push Notifications</Label>
                    <p className="text-sm text-muted-foreground">Receive push notifications in browser</p>
                  </div>
                  <Switch
                    id="push-notifications"
                    checked={settings.push_notifications}
                    onCheckedChange={(checked) => updateSetting('push_notifications', checked)}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="notification-sound">Notification Sound</Label>
                    <p className="text-sm text-muted-foreground">Play sound when notifications arrive</p>
                  </div>
                  <Switch
                    id="notification-sound"
                    checked={settings.notification_sound}
                    onCheckedChange={(checked) => updateSetting('notification_sound', checked)}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="notification-desktop">Desktop Notifications</Label>
                    <p className="text-sm text-muted-foreground">Show desktop notifications</p>
                  </div>
                  <Switch
                    id="notification-desktop"
                    checked={settings.notification_desktop}
                    onCheckedChange={(checked) => updateSetting('notification_desktop', checked)}
                  />
                </div>
              </div>
            </div>

            {/* Email Preferences */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Email Preferences</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="email-checklist-assignments">Checklist Assignments</Label>
                    <p className="text-sm text-muted-foreground">Get notified when assigned to new checklists</p>
                  </div>
                  <Switch
                    id="email-checklist-assignments"
                    checked={settings.email_checklist_assignments}
                    onCheckedChange={(checked) => updateSetting('email_checklist_assignments', checked)}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="email-submission-approvals">Submission Approvals</Label>
                    <p className="text-sm text-muted-foreground">Get notified when submissions are approved or rejected</p>
                  </div>
                  <Switch
                    id="email-submission-approvals"
                    checked={settings.email_submission_approvals}
                    onCheckedChange={(checked) => updateSetting('email_submission_approvals', checked)}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="email-issue-alerts">Issue Alerts</Label>
                    <p className="text-sm text-muted-foreground">Get notified when new issues are reported</p>
                  </div>
                  <Switch
                    id="email-issue-alerts"
                    checked={settings.email_issue_alerts}
                    onCheckedChange={(checked) => updateSetting('email_issue_alerts', checked)}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="email-weekly-reports">Weekly Reports</Label>
                    <p className="text-sm text-muted-foreground">Receive weekly summary reports</p>
                  </div>
                  <Switch
                    id="email-weekly-reports"
                    checked={settings.email_weekly_reports}
                    onCheckedChange={(checked) => updateSetting('email_weekly_reports', checked)}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};