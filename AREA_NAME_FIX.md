# 🔧 Area Name Display Fix

## ✅ **Issue Fixed**

### **Problem**: 
- Issues table was showing "Unknown Area" instead of the actual area name
- Previously changed from area to plant name, but user wanted area name back

### **Root Cause**:
- Issues are created without `area_id` in the database
- The direct relationship between issues and areas was not working
- Need to get area information through submission context

## 🛠️ **Solution Implemented**

### **1. Reverted to Area Name** ✅
- Changed table header from "Plant" back to "Area"
- Updated interface to use `area_name` instead of `plant_name`
- Updated all references in the component

### **2. Enhanced Area Name Resolution** ✅
- **Multiple Fallback Sources**: Added logic to get area name from different sources
- **Priority Order**:
  1. Direct area relationship (`item.areas?.name`)
  2. From submission → checklist → area (`item.submissions?.checklists?.areas?.name`)
  3. Fallback to zone name (`item.submissions?.checklists?.zones?.name`)
  4. Fallback to plant name (`item.submissions?.checklists?.plants?.name`)

### **3. Enhanced Database Query** ✅
```typescript
// Before
.select(`
  *,
  areas(name)
`)

// After
.select(`
  *,
  areas(name),
  submissions(
    checklist_id,
    checklists(
      plants(name),
      zones(name),
      areas(name)
    )
  )
`)
```

### **4. Smart Area Name Resolution** ✅
```typescript
const formattedData = data?.map(item => {
  // Try to get area name from different sources
  let areaName = 'Unknown Area';
  
  if (item.areas?.name) {
    // Direct area relationship
    areaName = item.areas.name;
  } else if (item.submissions?.checklists?.areas?.name) {
    // From submission -> checklist -> area
    areaName = item.submissions.checklists.areas.name;
  } else if (item.submissions?.checklists?.zones?.name) {
    // Fallback to zone name
    areaName = item.submissions.checklists.zones.name;
  } else if (item.submissions?.checklists?.plants?.name) {
    // Fallback to plant name
    areaName = item.submissions.checklists.plants.name;
  }

  return {
    // ... other fields
    area_name: areaName,
  };
}) || [];
```

## 🎯 **How It Works Now**

### **Area Name Resolution Priority**:
1. **Direct Area**: If issue has direct area relationship → Use area name
2. **Submission Context**: If no direct area → Get area from submission's checklist
3. **Zone Fallback**: If no area in checklist → Use zone name
4. **Plant Fallback**: If no zone → Use plant name
5. **Default**: If none available → Show "Unknown Area"

### **Benefits**:
- ✅ **Better Context**: Shows area name instead of plant name
- ✅ **Multiple Sources**: Tries multiple ways to get area information
- ✅ **Graceful Fallback**: Falls back to zone or plant if area not available
- ✅ **No More "Unknown Area"**: Should resolve the unknown area issue

## 🔍 **Why This Happens**

### **Issue Creation Process**:
1. Technician submits checklist with "Not OK" responses
2. Issues are created automatically in `ChecklistForm.tsx`
3. Issues are created **without** `area_id` field
4. Only `submission_id` is linked to the issue

### **The Fix**:
- Instead of relying on direct area relationship
- We get area information through the submission → checklist → area chain
- This provides the area context even when `area_id` is not set

## ✅ **Expected Results**

### **Before**:
- Issues table showed "Unknown Area" for all issues
- No area context available

### **After**:
- Issues table shows actual area names
- Multiple fallback sources ensure area information is available
- Better location context for issue management

The area name display issue should now be resolved! 🎉
