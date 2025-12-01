# Avatar Scoring System - Implementation Guide

## Overview

The avatar system is now fully connected to real user data with a comprehensive scoring algorithm that considers multiple factors. The system supports both progression (leveling up) and regression (leveling down) based on user activity.

## Scoring Formula

The avatar level is calculated using a **weighted scoring system (0-1000 points)**:

### Score Components

1. **Total Progress Points (40% - 0-400 points)**
   - Based on cumulative `total_progress` from completed actions
   - Formula: `(total_progress / 200) * 400`
   - Max: 200 progress points = 400 score points

2. **Goal Completion Percentage (30% - 0-300 points)**
   - Average completion % of all active goals
   - Formula: `(average_completion / 100) * 300`
   - Max: 100% completion = 300 score points

3. **Consistency Streak (20% - 0-200 points)**
   - Number of consecutive days with activity
   - Formula: `(streak / 30) * 200`
   - Max: 30 days = 200 score points

4. **Recent Activity (10% - 0-100 points)**
   - Activity in last 7 days
   - Scoring:
     - 0 days: 0 points
     - 1 day: 20 points
     - 2 days: 40 points
     - 3 days: 60 points
     - 4 days: 80 points
     - 5+ days: 100 points

### Total Score Calculation

```
totalScore = progressPointsScore + goalCompletionScore + streakScore + activityScore
```

## Avatar Level Mapping

Total score maps to avatar levels:

- **Level 1 (Seed)**: 0-200 points
- **Level 2 (Sprout)**: 201-400 points
- **Level 3 (Sapling)**: 401-600 points
- **Level 4 (Tree)**: 601-800 points
- **Level 5 (Oak)**: 801-1000 points

## Progression & Regression Logic

### Progression (Leveling Up)

Avatar evolves when:
- Total score increases to next level threshold
- User completes actions consistently
- Goal completion percentage improves
- Consistency streak increases

### Regression (Leveling Down)

Avatar can regress when:
- Recent activity drops significantly (no activity for 7+ days)
- Goal completion percentage decreases
- Consistency streak breaks

**Regression Rules**:
- Maximum regression: 1 level down
- Cannot regress below points-based minimum level
- Regression is gradual (not instant)

### Dual-Level System

The system uses **two methods** to determine level:

1. **Score-Based Level**: Considers all factors (score, activity, streak)
2. **Points-Based Level**: Based only on total progress points (minimum floor)

**Final Level**: `max(scoreBasedLevel, pointsBasedLevel - 1)`

This ensures:
- Users don't regress too far below their earned level
- Recent inactivity is penalized but not harshly
- Progress points provide a safety net

## Implementation Files

### Core Logic

- **`chat/lib/avatar/calculateAvatarScore.ts`**
  - Main scoring calculation function
  - Handles progression/regression logic
  - Returns comprehensive score data

### API Routes

- **`chat/app/api/progress/route.ts`**
  - Updates avatar when progress is logged
  - Calls `calculateAvatarScore()` on each progress update
  - Returns evolution/regression status

- **`chat/app/api/avatar/recalculate/route.ts`**
  - Recalculates avatar for existing users
  - Useful for syncing after schema changes
  - Can be called manually or on component mount

### Components

- **`chat/components/chat/ProgressUpdateToast.tsx`**
  - Shows evolution/regression notifications
  - Displays score breakdown
  - Visual feedback for level changes

- **`chat/components/progress/AvatarEvolution.tsx`**
  - Displays avatar with current level
  - Shows progress to next level
  - Recalculates on mount

- **`chat/components/dashboard/AvatarDisplay.tsx`**
  - Dashboard avatar display
  - Shows level and progress
  - Auto-recalculates on mount

## Points System

### Points Awarded

- **Action Completed**: +5 points
- **Milestone Completed**: +10 points
- **Goal Completed**: +20 points

### Points Calculation

Points are cumulative and stored in `users.total_progress`. This value:
- Never decreases (only increases)
- Provides minimum level floor
- Contributes to overall score

## Usage Examples

### Calculating Avatar Score

```typescript
import { calculateAvatarScore } from '@/lib/avatar/calculateAvatarScore'

const avatarScore = await calculateAvatarScore(supabase, userId, currentLevel)

// Returns:
// {
//   totalScore: 650,
//   level: 4,
//   stage: 'tree',
//   factors: {
//     totalProgressPoints: 150,
//     goalCompletionPercentage: 75,
//     consistencyStreak: 15,
//     recentActivityScore: 80,
//     totalGoalsCompleted: 3,
//     activeGoalsCount: 2
//   },
//   progression: {
//     currentLevel: 4,
//     previousLevel: 3,
//     evolved: true,
//     regressed: false
//   }
// }
```

### Updating Avatar on Progress

```typescript
// In /api/progress route
const avatarScore = await calculateAvatarScore(supabase, user.id, currentAvatarLevel)

await supabase
  .from('users')
  .update({
    avatar_level: avatarScore.level,
    avatar_stage: avatarScore.stage,
  })
  .eq('id', user.id)

// Return evolution status
return {
  avatarEvolved: avatarScore.progression.evolved,
  avatarRegressed: avatarScore.progression.regressed,
  avatarScore: {
    totalScore: avatarScore.totalScore,
    factors: avatarScore.factors
  }
}
```

## Testing

### Test Cases

1. **New User (No Activity)**
   - Score: 0
   - Level: 1 (Seed)
   - Factors: All zeros

2. **Active User (Regular Activity)**
   - Score: 400-600
   - Level: 3-4 (Sapling/Tree)
   - Factors: Balanced across all metrics

3. **Inactive User (No Recent Activity)**
   - Score: Drops due to activity = 0
   - Level: May regress 1 level
   - Factors: Low recent activity score

4. **Power User (High Activity)**
   - Score: 800+
   - Level: 5 (Oak)
   - Factors: All metrics high

## Benefits

1. **Real Data Connection**: Avatar reflects actual user progress
2. **Comprehensive Scoring**: Multiple factors ensure fair evaluation
3. **Progression & Regression**: Motivates consistent activity
4. **Transparent System**: Users can see score breakdown
5. **Fair Regression**: Prevents harsh penalties while encouraging activity

## Future Enhancements

1. **Streak Bonuses**: Extra points for long streaks
2. **Goal Difficulty Weighting**: Harder goals = more points
3. **Time-Based Decay**: Gradual score reduction over time
4. **Achievement System**: Special avatars for milestones
5. **Leaderboards**: Compare scores with other users

---

**Implementation Date**: January 2025  
**Status**: Production Ready

