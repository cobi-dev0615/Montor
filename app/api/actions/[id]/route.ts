import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = await createSupabaseServerClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { status, completed_at } = body

    // Verify action ownership
    const { data: action } = await supabase
      .from('actions')
      .select('id, user_id')
      .eq('id', params.id)
      .eq('user_id', user.id)
      .eq('is_deleted', false)
      .single()

    if (!action) {
      return NextResponse.json({ error: 'Action not found' }, { status: 404 })
    }

    // Update action
    const updateData: any = {}
    if (status !== undefined) updateData.status = status
    if (completed_at !== undefined) updateData.completed_at = completed_at

    const { data: updatedAction, error } = await supabase
      .from('actions')
      .update(updateData)
      .eq('id', params.id)
      .eq('user_id', user.id)
      .eq('is_deleted', false)
      .select(`
        *,
        milestone:milestones(
          id,
          goal_id,
          goal:goals(id, title, main_goal)
        )
      `)
      .single()

    if (error) {
      console.error('Error updating action:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // If action was marked as completed, log progress and check for goal completion
    if (status === 'completed' && updatedAction) {
      const milestone = (updatedAction as any).milestone
      const goal = milestone?.goal

      if (milestone && goal) {
        try {
          // Log progress via progress API
          const progressRequest = new NextRequest(new URL('/api/progress', request.url), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              action_id: params.id,
              milestone_id: milestone.id,
              goal_id: goal.id,
              progress_type: 'action',
              points_earned: 5,
            }),
          })

          const { POST: progressHandler } = await import('@/app/api/progress/route')
          await progressHandler(progressRequest)

          // Check if goal is completed (all milestones done)
          const { data: allMilestones } = await supabase
            .from('milestones')
            .select('id, status')
            .eq('goal_id', goal.id)
            .eq('is_deleted', false)

          if (allMilestones && allMilestones.length > 0) {
            const allCompleted = allMilestones.every(m => m.status === 'completed')
            
            if (allCompleted) {
              // Mark goal as completed
              await supabase
                .from('goals')
                .update({
                  status: 'completed',
                  updated_at: new Date().toISOString(),
                })
                .eq('id', goal.id)
                .eq('is_deleted', false)

              // Log goal completion progress
              await supabase
                .from('progress_logs')
                .insert({
                  user_id: user.id,
                  goal_id: goal.id,
                  progress_type: 'goal',
                  points_earned: 20,
                  is_deleted: false,
                })
            }
          }
        } catch (progressError) {
          console.error('Error logging progress from action completion:', progressError)
          // Don't fail the action update if progress logging fails
        }
      }
    }

    return NextResponse.json({ 
      action: updatedAction,
      progressLogged: status === 'completed',
    })
  } catch (error) {
    console.error('Update action API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = await createSupabaseServerClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: action, error } = await supabase
      .from('actions')
      .select('*')
      .eq('id', params.id)
      .eq('user_id', user.id)
      .eq('is_deleted', false)
      .single()

    if (error || !action) {
      return NextResponse.json({ error: 'Action not found' }, { status: 404 })
    }

    return NextResponse.json({ action })
  } catch (error) {
    console.error('Get action API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

