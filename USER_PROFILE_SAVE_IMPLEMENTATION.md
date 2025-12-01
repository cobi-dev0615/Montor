# User Profile Save Implementation

## Overview

This document describes the implementation of saving user profile information (Age, Availability, Level, Preferences) to the database when creating a goal via the chat wizard.

## Changes Made

### 1. Database Migration

**File**: `chat/migrations/add-user-profile-fields.sql`

Added new columns to the `users` table:
- `age` (INTEGER): User's age in years
- `availability` (INTEGER): Days per week user can dedicate (1-7)
- `level` (TEXT): Experience level ('beginner', 'intermediate', 'advanced')
- `preferences` (JSONB): User preferences stored as JSON

**To Apply**:
1. Go to Supabase SQL Editor
2. Run the migration script: `migrations/add-user-profile-fields.sql`

### 2. API Updates

**File**: `chat/app/api/goals/route.ts`

**Changes**:
- Added `userProfile` parameter to the POST request body
- Validates and saves user profile data when creating a goal
- Updates user record with:
  - `age` (if valid: 5-120 years)
  - `availability` (if valid: 1-7 days)
  - `level` (if valid: beginner/intermediate/advanced)
  - `preferences` (merged with existing preferences)

**Validation**:
- Age: Must be between 5 and 120
- Availability: Must be between 1 and 7
- Level: Must be one of: 'beginner', 'intermediate', 'advanced'
- Preferences: Must be a valid JSON object

### 3. Frontend Updates

**File**: `chat/components/chat/ChatInterface.tsx`

**Changes**:
- Modified `handlePlanCreation` to include user profile data when creating a goal
- Sends user profile data in the request body:
  ```typescript
  {
    age: number,
    availability: number,
    level: 'beginner' | 'intermediate' | 'advanced',
    preferences: {
      termWeeks: number,
      suggestedTerm: number,
      createdVia: 'chat_wizard',
      createdAt: ISO timestamp
    }
  }
  ```

### 4. Type Definitions

**File**: `chat/lib/types/database.ts`

**Changes**:
- Updated `users` table type definitions to include:
  - `age: number | null`
  - `availability: number | null`
  - `level: 'beginner' | 'intermediate' | 'advanced' | null`
  - `preferences: Json | null`

## Data Flow

```
Chat Wizard Collection
  ↓
User provides: age, availability, level
  ↓
handlePlanCreation() in ChatInterface
  ↓
POST /api/goals with userProfile data
  ↓
Goals API validates and saves to users table
  ↓
User profile updated in database
  ↓
Goal created successfully
```

## Usage Example

When a user creates a goal through the chat wizard:

1. **Wizard collects data**:
   - Age: 28
   - Availability: 5 days/week
   - Level: intermediate

2. **Data sent to API**:
   ```json
   {
     "title": "Learn React",
     "main_goal": "Master React development",
     "description": "Meta criada via Mentor.ai...",
     "userProfile": {
       "age": 28,
       "availability": 5,
       "level": "intermediate",
       "preferences": {
         "termWeeks": 6,
         "suggestedTerm": 6,
         "createdVia": "chat_wizard",
         "createdAt": "2025-01-30T10:00:00.000Z"
       }
     }
   }
   ```

3. **Database updated**:
   ```sql
   UPDATE users 
   SET 
     age = 28,
     availability = 5,
     level = 'intermediate',
     preferences = '{"termWeeks": 6, "suggestedTerm": 6, ...}'
   WHERE id = 'user-uuid';
   ```

## Backward Compatibility

- Existing code that doesn't send `userProfile` will continue to work
- Profile data is optional in the API
- Only valid fields are updated (invalid data is ignored)
- Preferences are merged with existing preferences (not replaced)

## Benefits

1. **Persistent Storage**: User profile data is now stored in database columns instead of just JSON
2. **Queryable**: Can easily query users by age, availability, or level
3. **Type Safety**: TypeScript types ensure correct data structure
4. **Validation**: Server-side validation ensures data integrity
5. **Flexible**: Preferences stored as JSONB allow for future expansion

## Future Enhancements

- Add user profile editing in Settings page
- Use profile data for personalized recommendations
- Analytics on user demographics
- Filter users by profile criteria in admin panel

## Testing

To test the implementation:

1. Run the database migration
2. Create a goal via chat wizard
3. Verify user profile data is saved:
   ```sql
   SELECT age, availability, level, preferences 
   FROM users 
   WHERE id = 'your-user-id';
   ```

## Notes

- Profile data is saved **only when creating a goal via chat wizard**
- Data is validated before saving (invalid data is ignored)
- Preferences are merged, not replaced
- The old `onboarding_data.chat_plan_profile` is still maintained for backward compatibility

