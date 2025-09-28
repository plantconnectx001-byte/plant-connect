/**
 * Status Synchronization Utility
 * 
 * This utility ensures that checklist submission statuses are properly
 * synchronized with their corresponding assignment statuses.
 * 
 * Status Mapping:
 * - submission 'approved' -> assignment 'completed'
 * - submission 'rejected' -> assignment 'pending' (so it reappears for technician)
 * - submission 'in_review' -> assignment 'in_progress'
 * - submission 'pending' -> assignment 'active' (default)
 */

import { supabase } from '@/integrations/supabase/client';

export interface StatusSyncResult {
  success: boolean;
  assignmentId?: string;
  error?: string;
}

export class StatusSyncService {
  /**
   * Sync submission status with assignment status
   * @param submissionId - The submission ID
   * @param newStatus - The new submission status
   * @returns Promise<StatusSyncResult>
   */
  static async syncSubmissionToAssignment(
    submissionId: string, 
    newStatus: 'pending' | 'approved' | 'rejected' | 'in_review'
  ): Promise<StatusSyncResult> {
    try {
      // Get submission details including assignment_id from responses
      const { data: submission, error: submissionError } = await supabase
        .from('submissions')
        .select('id, checklist_id, technician_id, responses')
        .eq('id', submissionId)
        .single();

      if (submissionError) {
        console.error('Error fetching submission:', submissionError);
        return { success: false, error: submissionError.message };
      }

      if (!submission) {
        return { success: false, error: 'Submission not found' };
      }

      // Try to get assignment_id from responses first
      let assignmentId = submission.responses?.assignment_id;

      // If no assignment_id in responses, find assignment by checklist_id and technician_id
      if (!assignmentId) {
        console.log('No assignment_id in responses, searching by checklist_id and technician_id');
        const { data: assignment, error: assignmentError } = await supabase
          .from('checklist_assignments')
          .select('id, status')
          .eq('checklist_id', submission.checklist_id)
          .eq('user_id', submission.technician_id)
          .in('status', ['active', 'pending', 'in_progress', 'completed'])
          .order('created_at', { ascending: false })
          .limit(1)
          .single();

        if (assignmentError) {
          console.error('Error finding assignment:', assignmentError);
          console.error('Search criteria:', {
            checklist_id: submission.checklist_id,
            technician_id: submission.technician_id
          });
          return { success: false, error: `Assignment not found: ${assignmentError.message}` };
        }

        assignmentId = assignment?.id;
        console.log('Found assignment via fallback:', { assignmentId, currentStatus: assignment?.status });
      }

      if (!assignmentId) {
        console.warn('No assignment found for submission:', submissionId);
        return { success: true }; // Not an error, just no assignment to sync
      }

      // Map submission status to assignment status
      const assignmentStatus = this.mapSubmissionStatusToAssignmentStatus(newStatus);
      
      // Update assignment status
      const updateData: any = {
        status: assignmentStatus,
        updated_at: new Date().toISOString()
      };

      // Set completed_at only for completed status
      if (assignmentStatus === 'completed') {
        updateData.completed_at = new Date().toISOString();
      } else if (assignmentStatus === 'pending') {
        updateData.completed_at = null;
      }

      const { error: updateError } = await supabase
        .from('checklist_assignments')
        .update(updateData)
        .eq('id', assignmentId);

      if (updateError) {
        console.error('Error updating assignment:', updateError);
        console.error('Assignment ID:', assignmentId);
        console.error('Update data:', updateData);
        console.error('Assignment status:', assignmentStatus);
        return { success: false, error: `Failed to update assignment: ${updateError.message}` };
      }

      console.log(`Successfully synced submission ${submissionId} status '${newStatus}' to assignment ${assignmentId} status '${assignmentStatus}'`);
      
      return { 
        success: true, 
        assignmentId: assignmentId 
      };

    } catch (error) {
      console.error('Error in status sync:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Map submission status to assignment status
   */
  static mapSubmissionStatusToAssignmentStatus(
    submissionStatus: 'pending' | 'approved' | 'rejected' | 'in_review'
  ): 'active' | 'completed' | 'pending' | 'in_progress' {
    switch (submissionStatus) {
      case 'approved':
        return 'completed';
      case 'rejected':
        return 'pending'; // So it reappears for technician
      case 'in_review':
        return 'in_progress';
      case 'pending':
      default:
        return 'active';
    }
  }

  /**
   * Sync assignment status to submission status (reverse sync)
   * This is used when assignments are manually updated
   */
  static async syncAssignmentToSubmission(
    assignmentId: string,
    newStatus: 'active' | 'completed' | 'pending' | 'in_progress'
  ): Promise<StatusSyncResult> {
    try {
      // Find submission by assignment_id in responses
      const { data: submissions, error: submissionsError } = await supabase
        .from('submissions')
        .select('id, status')
        .contains('responses', { assignment_id: assignmentId });

      if (submissionsError) {
        console.error('Error finding submissions:', submissionsError);
        return { success: false, error: submissionsError.message };
      }

      if (!submissions || submissions.length === 0) {
        return { success: true }; // No submissions to sync
      }

      // Map assignment status to submission status
      const submissionStatus = this.mapAssignmentStatusToSubmissionStatus(newStatus);

      // Update all related submissions
      const { error: updateError } = await supabase
        .from('submissions')
        .update({ 
          status: submissionStatus,
          updated_at: new Date().toISOString()
        })
        .in('id', submissions.map(s => s.id));

      if (updateError) {
        console.error('Error updating submissions:', updateError);
        return { success: false, error: updateError.message };
      }

      console.log(`Successfully synced assignment ${assignmentId} status '${newStatus}' to ${submissions.length} submission(s) status '${submissionStatus}'`);
      
      return { success: true };

    } catch (error) {
      console.error('Error in reverse status sync:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Map assignment status to submission status
   */
  static mapAssignmentStatusToSubmissionStatus(
    assignmentStatus: 'active' | 'completed' | 'pending' | 'in_progress'
  ): 'pending' | 'approved' | 'rejected' | 'in_review' {
    switch (assignmentStatus) {
      case 'completed':
        return 'approved';
      case 'pending':
        return 'rejected';
      case 'in_progress':
        return 'in_review';
      case 'active':
      default:
        return 'pending';
    }
  }

  /**
   * Get status display text for UI
   */
  static getStatusDisplayText(status: string): string {
    switch (status) {
      case 'approved':
      case 'completed':
        return 'Completed';
      case 'pending':
        return 'Pending';
      case 'in_review':
      case 'in_progress':
        return 'In Review';
      case 'rejected':
        return 'Rejected';
      case 'active':
        return 'Active';
      case 'overdue':
        return 'Overdue';
      default:
        return status.charAt(0).toUpperCase() + status.slice(1);
    }
  }

  /**
   * Get status badge variant for UI
   */
  static getStatusBadgeVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
    switch (status) {
      case 'approved':
      case 'completed':
        return 'default';
      case 'rejected':
      case 'overdue':
        return 'destructive';
      case 'in_review':
      case 'in_progress':
        return 'secondary';
      case 'pending':
      case 'active':
      default:
        return 'outline';
    }
  }
}
