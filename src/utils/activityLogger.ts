import { supabase } from '@/integrations/supabase/client';

export interface ActivityLogEntry {
  user_id: string;
  action_type: string;
  description: string;
  details?: Record<string, any>;
  ip_address?: string;
}

export const logActivity = async (entry: ActivityLogEntry) => {
  try {
    const { error } = await supabase
      .from('activity_log')
      .insert({
        user_id: entry.user_id,
        action_type: entry.action_type,
        description: entry.description,
        details: entry.details || {},
        ip_address: entry.ip_address || null,
        created_at: new Date().toISOString()
      });

    if (error) {
      console.error('Error logging activity:', error);
    }
  } catch (error) {
    console.error('Error in logActivity:', error);
  }
};

// Specific activity logging functions
export const logUserActivity = {
  created: (userId: string, userName: string, createdBy: string) => 
    logActivity({
      user_id: createdBy,
      action_type: 'user_management',
      description: `Created user "${userName}"`,
      details: { target_user_id: userId, target_user_name: userName }
    }),

  updated: (userId: string, userName: string, updatedBy: string, changes: Record<string, any>) =>
    logActivity({
      user_id: updatedBy,
      action_type: 'user_management',
      description: `Updated user "${userName}"`,
      details: { target_user_id: userId, target_user_name: userName, changes }
    }),

  deleted: (userId: string, userName: string, deletedBy: string) =>
    logActivity({
      user_id: deletedBy,
      action_type: 'user_management',
      description: `Deleted user "${userName}"`,
      details: { target_user_id: userId, target_user_name: userName }
    }),

  statusChanged: (userId: string, userName: string, newStatus: string, changedBy: string) =>
    logActivity({
      user_id: changedBy,
      action_type: 'user_management',
      description: `Changed status of "${userName}" to ${newStatus}`,
      details: { target_user_id: userId, target_user_name: userName, new_status: newStatus }
    })
};

export const logChecklistActivity = {
  created: (checklistId: string, checklistName: string, createdBy: string) =>
    logActivity({
      user_id: createdBy,
      action_type: 'checklist_management',
      description: `Created checklist "${checklistName}"`,
      details: { checklist_id: checklistId, checklist_name: checklistName }
    }),

  updated: (checklistId: string, checklistName: string, updatedBy: string, changes: Record<string, any>) =>
    logActivity({
      user_id: updatedBy,
      action_type: 'checklist_management',
      description: `Updated checklist "${checklistName}"`,
      details: { checklist_id: checklistId, checklist_name: checklistName, changes }
    }),

  deleted: (checklistId: string, checklistName: string, deletedBy: string) =>
    logActivity({
      user_id: deletedBy,
      action_type: 'checklist_management',
      description: `Deleted checklist "${checklistName}"`,
      details: { checklist_id: checklistId, checklist_name: checklistName }
    }),

  completed: (checklistId: string, checklistName: string, completedBy: string) =>
    logActivity({
      user_id: completedBy,
      action_type: 'completion',
      description: `Completed checklist "${checklistName}"`,
      details: { checklist_id: checklistId, checklist_name: checklistName }
    }),

  assigned: (checklistId: string, checklistName: string, assignedTo: string, assignedBy: string) =>
    logActivity({
      user_id: assignedBy,
      action_type: 'assignment',
      description: `Assigned checklist "${checklistName}" to user`,
      details: { checklist_id: checklistId, checklist_name: checklistName, assigned_to: assignedTo }
    })
};

export const logIssueActivity = {
  reported: (issueId: string, issueTitle: string, reportedBy: string) =>
    logActivity({
      user_id: reportedBy,
      action_type: 'issue_management',
      description: `Reported issue "${issueTitle}"`,
      details: { issue_id: issueId, issue_title: issueTitle }
    }),

  resolved: (issueId: string, issueTitle: string, resolvedBy: string) =>
    logActivity({
      user_id: resolvedBy,
      action_type: 'issue_management',
      description: `Resolved issue "${issueTitle}"`,
      details: { issue_id: issueId, issue_title: issueTitle }
    }),

  updated: (issueId: string, issueTitle: string, updatedBy: string, changes: Record<string, any>) =>
    logActivity({
      user_id: updatedBy,
      action_type: 'issue_management',
      description: `Updated issue "${issueTitle}"`,
      details: { issue_id: issueId, issue_title: issueTitle, changes }
    })
};

export const logSystemActivity = {
  login: (userId: string, userName: string) =>
    logActivity({
      user_id: userId,
      action_type: 'system',
      description: `User "${userName}" logged in`,
      details: { user_name: userName }
    }),

  logout: (userId: string, userName: string) =>
    logActivity({
      user_id: userId,
      action_type: 'system',
      description: `User "${userName}" logged out`,
      details: { user_name: userName }
    }),

  profileUpdated: (userId: string, userName: string, changes: Record<string, any>) =>
    logActivity({
      user_id: userId,
      action_type: 'system',
      description: `Updated profile`,
      details: { user_name: userName, changes }
    })
};
