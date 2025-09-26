# Debug User Creation Issue

## Problem
New users are being created in the auth system but their profiles are not being added to the `profiles` table.

## Root Cause
The `handle_new_user()` trigger function is not working properly, likely due to:
1. Constraint violations (plant_id_not_null)
2. RLS policy issues
3. Trigger not being enabled

## Solution
I've created several migrations to fix this issue:

### 1. Fix Constraint Issue
- `20250121000035_simple_plant_id_fix.sql` - Removes the problematic plant_id constraint

### 2. Debug Current State
- `20250121000036_test_rpc_function.sql` - Tests if RPC functions are accessible
- `20250121000037_debug_user_creation.sql` - Checks trigger and RLS status

### 3. Robust Profile Creation
- `20250121000038_robust_profile_creation.sql` - Creates a more robust trigger and fallback function

## Steps to Fix

1. **Run the migrations in order:**
   ```bash
   npx supabase db push
   ```

2. **Test the RPC functions:**
   - Go to User Management page
   - Click "Test RPC" button
   - Check console for results

3. **Test user creation:**
   - Try creating a new user
   - Check console logs for detailed debugging info
   - Verify profile is created in database

## Debugging Features Added

1. **Enhanced logging** in UserManagement.tsx
2. **Test RPC button** to verify functions work
3. **Fallback mechanism** using `ensure_user_profile` function
4. **Detailed console logs** for each step of user creation

## Expected Behavior After Fix

1. User signs up → Profile created automatically by trigger
2. If trigger fails → Fallback to `ensure_user_profile` function
3. If that fails → Fallback to `create_user_profile` function
4. Profile gets updated with plant/zone/area after creation

## Console Logs to Watch

When creating a user, you should see:
- "Creating user with data: ..."
- "User created in auth, waiting for trigger..."
- "Checking if profile was created..."
- "Profile query result: ..."
- Either "Profile found: ..." or "Profile not found, creating manually..."
- "Ensure profile result: ..." or "Manual profile creation result: ..."
- "Second profile query result: ..."
