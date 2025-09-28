// Debug script for submission rejection issues
// Run this in the browser console to test rejection functionality

async function debugRejection() {
  console.log('🔍 Debugging submission rejection...');
  
  try {
    // Import the StatusSyncService
    const { StatusSyncService } = await import('./src/lib/statusSync.ts');
    
    // Test the status mapping
    console.log('📊 Testing status mappings:');
    console.log('rejected ->', StatusSyncService.mapSubmissionStatusToAssignmentStatus('rejected'));
    console.log('approved ->', StatusSyncService.mapSubmissionStatusToAssignmentStatus('approved'));
    console.log('in_review ->', StatusSyncService.mapSubmissionStatusToAssignmentStatus('in_review'));
    console.log('pending ->', StatusSyncService.mapSubmissionStatusToAssignmentStatus('pending'));
    
    // Test display text
    console.log('🏷️ Testing display text:');
    console.log('rejected ->', StatusSyncService.getStatusDisplayText('rejected'));
    console.log('pending ->', StatusSyncService.getStatusDisplayText('pending'));
    console.log('completed ->', StatusSyncService.getStatusDisplayText('completed'));
    
    // Test badge variants
    console.log('🎨 Testing badge variants:');
    console.log('rejected ->', StatusSyncService.getStatusBadgeVariant('rejected'));
    console.log('pending ->', StatusSyncService.getStatusBadgeVariant('pending'));
    console.log('completed ->', StatusSyncService.getStatusBadgeVariant('completed'));
    
    console.log('✅ Debug completed successfully');
    
  } catch (error) {
    console.error('❌ Debug failed:', error);
  }
}

// Run the debug function
debugRejection();
