import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Settings as SettingsIcon, Save, Database, Bell, Shield, Palette, Globe } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface SystemSettings {
  site_name: string;
  site_description: string;
  timezone: string;
  date_format: string;
  time_format: string;
  language: string;
  maintenance_mode: boolean;
  allow_registration: boolean;
  require_email_verification: boolean;
  session_timeout: number;
  max_file_size: number;
  allowed_file_types: string;
  email_notifications: boolean;
  sms_notifications: boolean;
  push_notifications: boolean;
  compliance_threshold: number;
  auto_approve_submissions: boolean;
  require_supervisor_approval: boolean;
  backup_frequency: string;
  log_retention_days: number;
}

export const Settings = () => {
  const { user } = useAuth();
  const [settings, setSettings] = useState<SystemSettings>({
    site_name: 'PlantOps',
    site_description: 'Plant Operations Management System',
    timezone: 'UTC',
    date_format: 'MM/DD/YYYY',
    time_format: '12h',
    language: 'en',
    maintenance_mode: false,
    allow_registration: true,
    require_email_verification: true,
    session_timeout: 480,
    max_file_size: 10,
    allowed_file_types: 'jpg,jpeg,png,pdf,doc,docx',
    email_notifications: true,
    sms_notifications: false,
    push_notifications: true,
    compliance_threshold: 95,
    auto_approve_submissions: false,
    require_supervisor_approval: true,
    backup_frequency: 'daily',
    log_retention_days: 90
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
        description: 'System settings have been updated successfully',
      });
    } catch (error) {
      console.error('Error saving settings:', error);
      toast({
        title: 'Error saving settings',
        description: 'Failed to save system settings',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const updateSetting = (key: keyof SystemSettings, value: any) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const resetToDefaults = () => {
    setSettings({
      site_name: 'PlantOps',
      site_description: 'Plant Operations Management System',
      timezone: 'UTC',
      date_format: 'MM/DD/YYYY',
      time_format: '12h',
      language: 'en',
      maintenance_mode: false,
      allow_registration: true,
      require_email_verification: true,
      session_timeout: 480,
      max_file_size: 10,
      allowed_file_types: 'jpg,jpeg,png,pdf,doc,docx',
      email_notifications: true,
      sms_notifications: false,
      push_notifications: true,
      compliance_threshold: 95,
      auto_approve_submissions: false,
      require_supervisor_approval: true,
      backup_frequency: 'daily',
      log_retention_days: 90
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">System Settings</h1>
          <p className="text-muted-foreground">Configure system-wide settings and preferences</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={resetToDefaults}>
            Reset to Defaults
          </Button>
          <Button onClick={saveSettings} disabled={saving}>
            <Save className="mr-2 h-4 w-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </Button>
        </div>
      </div>

      <Tabs defaultValue="general" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="general" className="flex items-center gap-2">
            <Globe className="h-4 w-4" />
            General
          </TabsTrigger>
          <TabsTrigger value="security" className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Security
          </TabsTrigger>
          <TabsTrigger value="notifications" className="flex items-center gap-2">
            <Bell className="h-4 w-4" />
            Notifications
          </TabsTrigger>
          <TabsTrigger value="compliance" className="flex items-center gap-2">
            <Database className="h-4 w-4" />
            Compliance
          </TabsTrigger>
          <TabsTrigger value="appearance" className="flex items-center gap-2">
            <Palette className="h-4 w-4" />
            Appearance
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>General Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="site-name">Site Name</Label>
                  <Input
                    id="site-name"
                    value={settings.site_name}
                    onChange={(e) => updateSetting('site_name', e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="timezone">Timezone</Label>
                  <Select value={settings.timezone} onValueChange={(value) => updateSetting('timezone', value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="UTC">UTC</SelectItem>
                      <SelectItem value="America/New_York">Eastern Time</SelectItem>
                      <SelectItem value="America/Chicago">Central Time</SelectItem>
                      <SelectItem value="America/Denver">Mountain Time</SelectItem>
                      <SelectItem value="America/Los_Angeles">Pacific Time</SelectItem>
                      <SelectItem value="Europe/London">London</SelectItem>
                      <SelectItem value="Europe/Paris">Paris</SelectItem>
                      <SelectItem value="Asia/Tokyo">Tokyo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div>
                <Label htmlFor="site-description">Site Description</Label>
                <Textarea
                  id="site-description"
                  value={settings.site_description}
                  onChange={(e) => updateSetting('site_description', e.target.value)}
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="date-format">Date Format</Label>
                  <Select value={settings.date_format} onValueChange={(value) => updateSetting('date_format', value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem>
                      <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
                      <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="time-format">Time Format</Label>
                  <Select value={settings.time_format} onValueChange={(value) => updateSetting('time_format', value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="12h">12 Hour</SelectItem>
                      <SelectItem value="24h">24 Hour</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="language">Language</Label>
                  <Select value={settings.language} onValueChange={(value) => updateSetting('language', value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="es">Spanish</SelectItem>
                      <SelectItem value="fr">French</SelectItem>
                      <SelectItem value="de">German</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="maintenance-mode"
                  checked={settings.maintenance_mode}
                  onCheckedChange={(checked) => updateSetting('maintenance_mode', checked)}
                />
                <Label htmlFor="maintenance-mode">Maintenance Mode</Label>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Security Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center space-x-2">
                <Switch
                  id="allow-registration"
                  checked={settings.allow_registration}
                  onCheckedChange={(checked) => updateSetting('allow_registration', checked)}
                />
                <Label htmlFor="allow-registration">Allow User Registration</Label>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="require-email-verification"
                  checked={settings.require_email_verification}
                  onCheckedChange={(checked) => updateSetting('require_email_verification', checked)}
                />
                <Label htmlFor="require-email-verification">Require Email Verification</Label>
              </div>

              <div>
                <Label htmlFor="session-timeout">Session Timeout (minutes)</Label>
                <Input
                  id="session-timeout"
                  type="number"
                  value={settings.session_timeout}
                  onChange={(e) => updateSetting('session_timeout', parseInt(e.target.value))}
                  min="30"
                  max="1440"
                />
              </div>

              <div>
                <Label htmlFor="max-file-size">Max File Upload Size (MB)</Label>
                <Input
                  id="max-file-size"
                  type="number"
                  value={settings.max_file_size}
                  onChange={(e) => updateSetting('max_file_size', parseInt(e.target.value))}
                  min="1"
                  max="100"
                />
              </div>

              <div>
                <Label htmlFor="allowed-file-types">Allowed File Types</Label>
                <Input
                  id="allowed-file-types"
                  value={settings.allowed_file_types}
                  onChange={(e) => updateSetting('allowed_file_types', e.target.value)}
                  placeholder="jpg,jpeg,png,pdf,doc,docx"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Notification Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center space-x-2">
                <Switch
                  id="email-notifications"
                  checked={settings.email_notifications}
                  onCheckedChange={(checked) => updateSetting('email_notifications', checked)}
                />
                <Label htmlFor="email-notifications">Email Notifications</Label>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="sms-notifications"
                  checked={settings.sms_notifications}
                  onCheckedChange={(checked) => updateSetting('sms_notifications', checked)}
                />
                <Label htmlFor="sms-notifications">SMS Notifications</Label>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="push-notifications"
                  checked={settings.push_notifications}
                  onCheckedChange={(checked) => updateSetting('push_notifications', checked)}
                />
                <Label htmlFor="push-notifications">Push Notifications</Label>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="compliance" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Compliance Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="compliance-threshold">Compliance Threshold (%)</Label>
                <Input
                  id="compliance-threshold"
                  type="number"
                  value={settings.compliance_threshold}
                  onChange={(e) => updateSetting('compliance_threshold', parseInt(e.target.value))}
                  min="0"
                  max="100"
                />
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="auto-approve-submissions"
                  checked={settings.auto_approve_submissions}
                  onCheckedChange={(checked) => updateSetting('auto_approve_submissions', checked)}
                />
                <Label htmlFor="auto-approve-submissions">Auto-approve Submissions</Label>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="require-supervisor-approval"
                  checked={settings.require_supervisor_approval}
                  onCheckedChange={(checked) => updateSetting('require_supervisor_approval', checked)}
                />
                <Label htmlFor="require-supervisor-approval">Require Supervisor Approval</Label>
              </div>

              <div>
                <Label htmlFor="backup-frequency">Backup Frequency</Label>
                <Select value={settings.backup_frequency} onValueChange={(value) => updateSetting('backup_frequency', value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hourly">Hourly</SelectItem>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="log-retention">Log Retention (days)</Label>
                <Input
                  id="log-retention"
                  type="number"
                  value={settings.log_retention_days}
                  onChange={(e) => updateSetting('log_retention_days', parseInt(e.target.value))}
                  min="1"
                  max="365"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="appearance" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Appearance Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-center p-8 text-muted-foreground">
                <Palette className="mx-auto h-12 w-12 mb-4 opacity-50" />
                <p>Appearance settings will be available in a future update</p>
                <p className="text-sm">Theme customization, branding, and layout options</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

