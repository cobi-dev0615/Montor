/**
 * Comprehensive Avatar Scoring System
 * Calculates avatar level based on multiple factors:
 * - Total progress points
 * - Goal completion percentage
 * - Consistency streak
 * - Recent activity
 */

import { SupabaseClient } from '@supabase/supabase-js'
import { Database } from '@/lib/types/database'

export interface AvatarScoreFactors {
  totalProgressPoints: number
  goalCompletionPercentage: number
  consistencyStreak: number
  recentActivityScore: number // 0-100 based on activity in last 7 days
  totalGoalsCompleted: number
  activeGoalsCount: number
}

export interface AvatarScore {
  totalScore: number // 0-1000
  level: number
  stage: string
  factors: AvatarScoreFactors
  progression: {
    currentLevel: number
    previousLevel: number
    evolved: boolean
    regressed: boolean
  }
}

/**
 * Calculate recent activity score (0-100)
 * Based on activity in last 7 days
 */
async function calculateRecentActivityScore(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<number> {
  const sevenDaysAgo = new Date()
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
  const sevenDaysAgoISO = sevenDaysAgo.toISOString()

  // Count progress logs in last 7 days
  const { count: recentActivity } = await supabase
    .from('progress_logs')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_deleted', false)
    .gte('created_at', sevenDaysAgoISO)

  // Score: 0-100 based on activity
  // 0 days: 0, 1 day: 20, 2 days: 40, 3 days: 60, 4 days: 80, 5+ days: 100
  const activityCount = recentActivity || 0
  if (activityCount === 0) return 0
  if (activityCount === 1) return 20
  if (activityCount === 2) return 40
  if (activityCount === 3) return 60
  if (activityCount === 4) return 80
  return 100
}

/**
 * Calculate comprehensive avatar score
 */
export async function calculateAvatarScore(
  supabase: SupabaseClient<Database>,
  userId: string,
  currentAvatarLevel: number = 1
): Promise<AvatarScore> {
  // Get user data
  const { data: userData } = await supabase
    .from('users')
    .select('total_progress, consistency_streak, last_activity_date')
    .eq('id', userId)
    .single()

  if (!userData) {
    return {
      totalScore: 0,
      level: 1,
      stage: 'seed',
      factors: {
        totalProgressPoints: 0,
        goalCompletionPercentage: 0,
        consistencyStreak: 0,
        recentActivityScore: 0,
        totalGoalsCompleted: 0,
        activeGoalsCount: 0,
      },
      progression: {
        currentLevel: 1,
        previousLevel: currentAvatarLevel,
        evolved: false,
        regressed: false,
      },
    }
  }

  // Get goal completion percentage
  const { data: goals } = await supabase
    .from('goals')
    .select('id, status')
    .eq('user_id', userId)
    .eq('is_deleted', false)

  const activeGoals = (goals || []).filter((g: { id: string; status: string }) => g.status === 'active')
  const completedGoals = (goals || []).filter((g: { id: string; status: string }) => g.status === 'completed')

  // Calculate goal completion percentage for active goals
  let goalCompletionPercentage = 0
  if (activeGoals.length > 0) {
    const { getUserGoalProgress } = await import('@/lib/avatar/getUserGoalProgress')
    const progress = await getUserGoalProgress(supabase, userId)
    goalCompletionPercentage = progress.averageProgress
  }

  // Calculate recent activity score
  const recentActivityScore = await calculateRecentActivityScore(supabase, userId)

  // Calculate total score (0-1000)
  // Weighted formula:
  // - Total progress points: 40% (0-400 points) - scales with points, max at 200 points = 400 score
  // - Goal completion: 30% (0-300 points) - based on average completion %
  // - Consistency streak: 20% (0-200 points, max at 30 days)
  // - Recent activity: 10% (0-100 points) - based on last 7 days activity
  
  // Progress points: 200 total_progress points = 400 score (max)
  const totalProgress = (userData as { total_progress?: number })?.total_progress || 0
  const consistencyStreak = (userData as { consistency_streak?: number })?.consistency_streak || 0
  
  const progressPointsScore = Math.min(400, (totalProgress / 200) * 400)
  
  // Goal completion: 100% completion = 300 score
  const goalCompletionScore = (goalCompletionPercentage / 100) * 300
  
  // Streak: 30 days = 200 score (max)
  const streakScore = Math.min(200, (consistencyStreak / 30) * 200)
  
  // Activity: 5+ days activity = 100 score
  const activityScore = recentActivityScore

  const totalScore = Math.round(
    progressPointsScore +
    goalCompletionScore +
    streakScore +
    activityScore
  )

  // Get avatar stages
  const { data: avatarStages } = await supabase
    .from('avatar_stages')
    .select('level, stage_name, min_progress_points')
    .order('level', { ascending: true })

  const typedAvatarStages = (avatarStages || []) as Array<{
    level: number;
    stage_name: string;
    min_progress_points: number;
  }>

  // Determine avatar level based on total score AND progress points
  // Use the higher of: score-based level OR points-based level
  // This ensures avatar reflects both overall progress and recent activity
  let newLevel = 1
  let newStage = 'seed'

  if (typedAvatarStages && typedAvatarStages.length > 0) {
    // Method 1: Score-based level (considers all factors)
    let scoreBasedLevel = 1
    if (totalScore >= 801) {
      scoreBasedLevel = 5
    } else if (totalScore >= 601) {
      scoreBasedLevel = 4
    } else if (totalScore >= 401) {
      scoreBasedLevel = 3
    } else if (totalScore >= 201) {
      scoreBasedLevel = 2
    } else {
      scoreBasedLevel = 1
    }

    // Method 2: Points-based level (legacy method, ensures minimum level)
    const pointsBasedResult = calculateAvatarFromPoints(
      totalProgress,
      typedAvatarStages
    )

    // Use the higher level to prevent regression below earned level
    // But allow regression if score drops significantly (user stops activity)
    // Regression logic: Can regress by max 1 level if score drops
    const pointsBasedLevel = pointsBasedResult.level
    
    // If score-based level is significantly lower, allow regression (max 1 level down)
    if (scoreBasedLevel < pointsBasedLevel - 1) {
      // Allow regression but not below points-based level - 1
      newLevel = Math.max(1, pointsBasedLevel - 1)
    } else {
      // Use the higher of the two methods
      newLevel = Math.max(scoreBasedLevel, pointsBasedLevel)
    }
    
    // Ensure level doesn't go below 1 or above 5
    newLevel = Math.max(1, Math.min(5, newLevel))

    // Find matching stage
    const targetStage = typedAvatarStages.find(s => s.level === newLevel)
    if (targetStage) {
      newStage = targetStage.stage_name
    }
  }

  // Determine progression/regression
  const evolved = newLevel > currentAvatarLevel
  const regressed = newLevel < currentAvatarLevel

  return {
    totalScore,
    level: newLevel,
    stage: newStage,
    factors: {
      totalProgressPoints: totalProgress,
      goalCompletionPercentage,
      consistencyStreak: consistencyStreak,
      recentActivityScore,
      totalGoalsCompleted: completedGoals.length,
      activeGoalsCount: activeGoals.length,
    },
    progression: {
      currentLevel: newLevel,
      previousLevel: currentAvatarLevel,
      evolved,
      regressed,
    },
  }
}

/**
 * Calculate avatar based on total progress points (legacy method)
 * Used as fallback or for specific calculations
 */
export function calculateAvatarFromPoints(
  totalProgress: number,
  avatarStages: Array<{ level: number; stage_name: string; min_progress_points: number }>
): { level: number; stage: string } {
  if (!avatarStages || avatarStages.length === 0) {
    return { level: 1, stage: 'seed' }
  }

  const sortedStages = [...avatarStages].sort(
    (a, b) => a.min_progress_points - b.min_progress_points
  )

  // Find highest qualifying stage
  let highestQualifyingStage = sortedStages[0]

  for (const stage of sortedStages) {
    if (totalProgress >= stage.min_progress_points) {
      highestQualifyingStage = stage
    } else {
      break
    }
  }

  return {
    level: highestQualifyingStage.level,
    stage: highestQualifyingStage.stage_name,
  }
}

