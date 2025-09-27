# 📋 Checklist Assignment Logic - Complete Workflow

## 🎯 **Role-Based Workflow**

### **👑 Admin Role**
- **Creates checklist templates** (templates only, no assignments)
- **Manages users, plants, zones, areas**
- **Views all assignments and reports**
- **Cannot assign checklists directly to technicians**

### **👨‍💼 Supervisor Role**
- **Assigns checklist templates to technicians**
- **Sets frequency, due dates, shifts, and repetition limits**
- **Creates recurring assignments with max 10 repetitions**
- **Manages assignment schedules for their team**
- **Approves/rejects technician submissions**

### **👷‍♂️ Technician Role**
- **Receives assigned checklists with specific schedules**
- **Completes checklists within due dates**
- **Views their assignment schedule**
- **Cannot modify assignment parameters**

---

## 🏗️ **Database Structure**

### **Main Tables:**

#### **1. `checklist_assignments` (Enhanced)**
```sql
- id (UUID, Primary Key)
- checklist_id (UUID, References checklists)
- user_id (UUID, References profiles)
- assigned_by (UUID, References profiles)
- assignment_type ('single' | 'recurring')
- frequency ('daily' | 'weekly' | 'monthly')
- frequency_interval (INTEGER, default 1)
- max_repetitions (INTEGER, default 10)
- current_repetition (INTEGER, default 1)
- shift ('morning' | 'afternoon' | 'evening' | 'night' | 'all')
- start_date (DATE)
- end_date (DATE)
- due_date (TIMESTAMP)
- status ('pending' | 'in_progress' | 'completed' | 'overdue' | 'cancelled')
- instructions (TEXT)
- parent_assignment_id (UUID, for recurring)
- is_template (BOOLEAN)
- template_id (UUID)
```

#### **2. `assignment_schedules` (New)**
```sql
- id (UUID, Primary Key)
- assignment_id (UUID, References checklist_assignments)
- scheduled_date (DATE)
- scheduled_time (TIME)
- status ('pending' | 'completed' | 'overdue' | 'cancelled')
- completed_at (TIMESTAMP)
```

---

## 🔄 **Assignment Workflow**

### **Step 1: Admin Creates Template**
```typescript
// Admin creates checklist template
const checklistTemplate = {
  name: "Daily Safety Check",
  type: "safety",
  plant_id: "plant-1",
  zone_id: "zone-1",
  area_id: "area-1",
  general_questions: [...],
  equipment_questions: [...],
  frequency: "daily", // Template frequency (not assignment frequency)
  status: "active"
};
```

### **Step 2: Supervisor Assigns with Parameters**
```typescript
// Supervisor assigns template to technician with specific parameters
const assignment = {
  checklist_id: "template-id",
  user_id: "technician-id",
  assigned_by: "supervisor-id",
  assignment_type: "recurring",
  frequency: "daily",
  frequency_interval: 1,
  max_repetitions: 10,
  shift: "morning",
  start_date: "2025-01-21",
  end_date: "2025-01-31",
  instructions: "Check all safety equipment",
  status: "pending"
};
```

### **Step 3: System Generates Schedule**
```typescript
// System automatically generates assignment_schedules
const schedules = [
  { assignment_id: "assignment-id", scheduled_date: "2025-01-21", status: "pending" },
  { assignment_id: "assignment-id", scheduled_date: "2025-01-22", status: "pending" },
  { assignment_id: "assignment-id", scheduled_date: "2025-01-23", status: "pending" },
  // ... up to max_repetitions
];
```

### **Step 4: Technician Sees Schedule**
```typescript
// Technician dashboard shows their assignments
const technicianAssignments = [
  {
    checklist_name: "Daily Safety Check",
    scheduled_date: "2025-01-21",
    scheduled_time: "08:00",
    shift: "morning",
    status: "pending",
    due_date: "2025-01-21T17:00:00Z"
  }
];
```

---

## ⚙️ **Assignment Logic Examples**

### **Example 1: Daily Assignment (10 days)**
```typescript
// Supervisor assigns daily safety check for 10 days
const dailyAssignment = {
  assignment_type: "recurring",
  frequency: "daily",
  frequency_interval: 1,
  max_repetitions: 10,
  start_date: "2025-01-21",
  end_date: "2025-01-30",
  shift: "morning"
};

// System generates:
// 2025-01-21, 2025-01-22, 2025-01-23, ..., 2025-01-30 (10 instances)
```

### **Example 2: Weekly Assignment (4 weeks)**
```typescript
// Supervisor assigns weekly maintenance for 4 weeks
const weeklyAssignment = {
  assignment_type: "recurring",
  frequency: "weekly",
  frequency_interval: 1,
  max_repetitions: 4,
  start_date: "2025-01-21",
  end_date: "2025-02-11",
  shift: "afternoon"
};

// System generates:
// 2025-01-21, 2025-01-28, 2025-02-04, 2025-02-11 (4 instances)
```

### **Example 3: Single Assignment**
```typescript
// Supervisor assigns one-time inspection
const singleAssignment = {
  assignment_type: "single",
  due_date: "2025-01-21T17:00:00Z",
  shift: "all",
  instructions: "Complete before end of day"
};

// System generates:
// Only one assignment_schedule entry
```

---

## 🎯 **Assignment Limits & Rules**

### **Repetition Limits:**
- **Maximum 10 repetitions** per assignment
- **After 10 completions**, assignment becomes "completed"
- **Supervisor must reassign** for more instances

### **Shift Logic:**
- **Morning**: 06:00 - 12:00
- **Afternoon**: 12:00 - 18:00  
- **Evening**: 18:00 - 24:00
- **Night**: 00:00 - 06:00
- **All**: Any time

### **Overdue Logic:**
- **Pending assignments** become "overdue" after due_date
- **Recurring assignments** continue generating until max_repetitions
- **Completed assignments** don't generate new instances

---

## 🔧 **System Functions**

### **1. Generate Recurring Assignments**
```sql
-- Automatically creates assignment_schedules for recurring assignments
SELECT generate_recurring_assignments();
```

### **2. Mark Overdue Assignments**
```sql
-- Marks pending assignments as overdue
SELECT mark_overdue_assignments();
```

### **3. Cleanup Completed Assignments**
```sql
-- Cleans up completed recurring assignments
SELECT cleanup_completed_recurring_assignments();
```

---

## 📱 **UI/UX Changes Needed**

### **Admin Interface:**
- ✅ **Create checklist templates** (already working)
- ❌ **Remove direct assignment capability**
- ✅ **View all assignments and reports**

### **Supervisor Interface:**
- ✅ **Assignment form with frequency options**
- ✅ **Shift selection dropdown**
- ✅ **Repetition limit slider (1-10)**
- ✅ **Start/end date pickers**
- ✅ **Assignment schedule calendar view**

### **Technician Interface:**
- ✅ **Assignment schedule view**
- ✅ **Filter by shift, date, status**
- ✅ **Due date warnings**
- ✅ **Progress tracking**

---

## 🚀 **Implementation Priority**

### **Phase 1: Database Changes**
1. ✅ Run migration to add new fields
2. ✅ Create assignment_schedules table
3. ✅ Add system functions

### **Phase 2: Backend Logic**
1. ✅ Update assignment creation logic
2. ✅ Implement recurring assignment generation
3. ✅ Add overdue detection

### **Phase 3: Frontend Updates**
1. ✅ Update supervisor assignment form
2. ✅ Add technician schedule view
3. ✅ Implement assignment management

### **Phase 4: Automation**
1. ✅ Set up scheduled jobs
2. ✅ Add real-time notifications
3. ✅ Implement assignment cleanup

---

## 💡 **Benefits of This Approach**

1. **Clear Role Separation**: Admin creates, Supervisor assigns, Technician executes
2. **Flexible Scheduling**: Support for daily, weekly, monthly assignments
3. **Assignment Limits**: Prevents infinite recurring assignments
4. **Shift Management**: Proper shift-based assignment distribution
5. **Scalable**: Can handle complex scheduling requirements
6. **Audit Trail**: Complete history of all assignments and completions
7. **Automation**: System handles recurring assignment generation

This structure provides a robust, scalable solution for checklist assignments that properly separates concerns between roles while maintaining flexibility and control.
