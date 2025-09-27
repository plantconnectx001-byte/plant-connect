import { supabase } from '@/integrations/supabase/client';

export interface Notification {
  id: string;
  user_id: string;
  type: 'assignment' | 'submission' | 'issue' | 'approval' | 'reminder' | 'system';
  title: string;
  message: string;
  read: boolean;
  data?: any;
  created_at: string;
}

export class NotificationService {
  // Create a notification
  static async createNotification(
    userId: string,
    type: Notification['type'],
    title: string,
    message: string,
    data?: any
  ) {
    try {
      const { error } = await supabase
        .from('notifications')
        .insert({
          user_id: userId,
          type,
          title,
          message,
          data: data || {},
          read: false
        });

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error creating notification:', error);
      return false;
    }
  }

  // Get notifications for a user
  static async getUserNotifications(userId: string, limit = 50) {
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data as Notification[];
    } catch (error) {
      console.error('Error fetching notifications:', error);
      return [];
    }
  }

  // Mark notification as read
  static async markAsRead(notificationId: string) {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ read: true })
        .eq('id', notificationId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error marking notification as read:', error);
      return false;
    }
  }

  // Mark all notifications as read for a user
  static async markAllAsRead(userId: string) {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ read: true })
        .eq('user_id', userId)
        .eq('read', false);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      return false;
    }
  }

  // Get unread notification count
  static async getUnreadCount(userId: string) {
    try {
      const { count, error } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('read', false);

      if (error) throw error;
      return count || 0;
    } catch (error) {
      console.error('Error getting unread count:', error);
      return 0;
    }
  }

  // Delete notification
  static async deleteNotification(notificationId: string) {
    try {
      const { error } = await supabase
        .from('notifications')
        .delete()
        .eq('id', notificationId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error deleting notification:', error);
      return false;
    }
  }

  // Notification triggers for different actions
  static async notifyChecklistAssignment(technicianId: string, checklistName: string, dueDate?: string) {
    const title = 'New Checklist Assignment';
    const message = dueDate 
      ? `You have been assigned "${checklistName}". Due: ${new Date(dueDate).toLocaleDateString()}`
      : `You have been assigned "${checklistName}".`;

    return this.createNotification(technicianId, 'assignment', title, message, {
      checklistName,
      dueDate
    });
  }

  static async notifySubmissionSubmitted(technicianId: string, supervisorId: string, checklistName: string) {
    // Notify technician
    await this.createNotification(technicianId, 'submission', 'Submission Submitted', 
      `Your submission for "${checklistName}" has been submitted and is pending review.`);

    // Notify supervisor
    await this.createNotification(supervisorId, 'submission', 'New Submission to Review', 
      `A new submission for "${checklistName}" is awaiting your review.`);
  }

  static async notifySubmissionApproved(technicianId: string, checklistName: string) {
    return this.createNotification(technicianId, 'approval', 'Submission Approved', 
      `Your submission for "${checklistName}" has been approved.`);
  }

  static async notifySubmissionRejected(technicianId: string, checklistName: string, reason?: string) {
    return this.createNotification(technicianId, 'approval', 'Submission Rejected', 
      `Your submission for "${checklistName}" has been rejected.${reason ? ` Reason: ${reason}` : ''}`);
  }

  static async notifyIssueReported(reporterId: string, supervisorId: string, issueTitle: string) {
    // Notify reporter
    await this.createNotification(reporterId, 'issue', 'Issue Reported', 
      `Your issue "${issueTitle}" has been reported and is being reviewed.`);

    // Notify supervisor
    await this.createNotification(supervisorId, 'issue', 'New Issue Reported', 
      `A new issue "${issueTitle}" has been reported and requires attention.`);
  }

  static async notifyIssueResolved(technicianId: string, issueTitle: string) {
    return this.createNotification(technicianId, 'issue', 'Issue Resolved', 
      `The issue "${issueTitle}" has been resolved.`);
  }

  static async notifyAssignmentOverdue(technicianId: string, checklistName: string) {
    return this.createNotification(technicianId, 'reminder', 'Assignment Overdue', 
      `Your assignment for "${checklistName}" is overdue. Please complete it as soon as possible.`);
  }

  static async notifyAssignmentDueSoon(technicianId: string, checklistName: string, hoursLeft: number) {
    return this.createNotification(technicianId, 'reminder', 'Assignment Due Soon', 
      `Your assignment for "${checklistName}" is due in ${hoursLeft} hours.`);
  }
}
