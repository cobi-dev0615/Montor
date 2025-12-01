import { SupabaseClient } from '@supabase/supabase-js'
import { Database } from '@/lib/types/database'

/**
 * Get the next pending action for a goal
 * This ensures chat always reads fresh data from database
 */
export async function getNextAction(
  supabase: SupabaseClient<Database>,
  goalId: string,
  userId: string
): Promise<{
  action: any | null
  milestone: any | null
  goalCompleted: boolean
}> {
  // First check if goal is completed
  const { data: goal } = await supabase
    .from('goals')
    .select('status')
    .eq('id', goalId)
    .eq('user_id', userId)
    .eq('is_deleted', false)
    .single()

  if (!goal || goal.status === 'completed') {
    return {
      action: null,
      milestone: null,
      goalCompleted: true,
    }
  }

  // Get all milestones for this goal, ordered by order_index
  const { data: milestones } = await supabase
    .from('milestones')
    .select('*')
    .eq('goal_id', goalId)
    .eq('is_deleted', false)
    .order('order_index', { ascending: true })

  if (!milestones || milestones.length === 0) {
    return {
      action: null,
      milestone: null,
      goalCompleted: false,
    }
  }

  // Find first milestone with pending actions
  for (const milestone of milestones) {
    // Skip completed milestones
    if (milestone.status === 'completed') {
      continue
    }

    // Get first pending action for this milestone
    const { data: actions } = await supabase
      .from('actions')
      .select('*')
      .eq('milestone_id', milestone.id)
      .eq('status', 'pending')
      .eq('is_deleted', false)
      .order('created_at', { ascending: true })
      .limit(1)

    if (actions && actions.length > 0) {
      return {
        action: actions[0],
        milestone: milestone,
        goalCompleted: false,
      }
    }
  }

  // No pending actions found - check if all milestones are completed
  const allMilestonesCompleted = milestones.every(m => m.status === 'completed')
  
  if (allMilestonesCompleted) {
    // Mark goal as completed
    await supabase
      .from('goals')
      .update({
        status: 'completed',
        updated_at: new Date().toISOString(),
      })
      .eq('id', goalId)
      .eq('is_deleted', false)

    return {
      action: null,
      milestone: null,
      goalCompleted: true,
    }
  }

  return {
    action: null,
    milestone: null,
    goalCompleted: false,
  }
}

