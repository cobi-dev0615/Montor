import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { validateGoal } from '@/lib/goals/validateGoal'
import { hasActiveGoals } from '@/lib/goals/hasActiveGoals'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient()
    
    // Get user from session
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Fetch goals (automatically filtered by RLS to exclude deleted)
    const { data: goals, error } = await supabase
      .from('goals')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_deleted', false)  // Explicitly filter deleted goals
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching goals:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Calculate progress for each goal
    const goalsWithProgress = await Promise.all(
      (goals || []).map(async (goal) => {
        const { data: milestoneRows, error: milestoneError } = await supabase
          .from('milestones')
          .select('id, status, actions(id, status)')
          .eq('goal_id', goal.id)
          .eq('is_deleted', false)

        if (milestoneError) {
          console.error('Error fetching milestones for goal progress:', milestoneError)
        }

        const milestones = milestoneRows || []
        const totalMilestones = milestones.length

        let totalActions = 0
        let completedActions = 0

        milestones.forEach((milestone: any) => {
          const milestoneActions = milestone.actions || []
          totalActions += milestoneActions.length
          completedActions += milestoneActions.filter((action: any) => action.status === 'completed').length
        })

        // Calculate progress based on actions only
        const progress = totalActions > 0
          ? Math.round((completedActions / totalActions) * 100)
          : 0

        return {
          ...goal,
          progress,
          hasPlan: totalMilestones > 0,
        }
      })
    )

    return NextResponse.json({ goals: goalsWithProgress })
  } catch (error) {
    console.error('Goals API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient()
    
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { 
      title, 
      description, 
      main_goal,
      // User profile data (optional, from chat wizard)
      userProfile 
    } = await request.json()

    if (!title || !main_goal) {
      return NextResponse.json(
        { error: 'Title and main goal are required' },
        { status: 400 }
      )
    }

    // Check if user already has an active goal
    const userHasActiveGoals = await hasActiveGoals(supabase, user.id)
    
    if (userHasActiveGoals) {
      return NextResponse.json(
        { 
          error: 'Você já possui uma meta ativa. Complete ou cancele sua meta atual antes de criar uma nova.',
          hasActiveGoal: true
        },
        { status: 400 }
      )
    }

    // Validate if goal is realistic and achievable
    const validation = await validateGoal(title, main_goal, description)
    
    if (!validation.isValid) {
      return NextResponse.json(
        { 
          error: validation.reason || 'Esta meta não parece ser realista ou alcançável. Por favor, revise sua meta e tente novamente.',
          validationError: true
        },
        { status: 400 }
      )
    }

    // Create goal
    const { data: goal, error: insertError } = await supabase
      .from('goals')
      .insert({
        user_id: user.id,
        title,
        description: description || null,
        main_goal,
        status: 'active',
        is_deleted: false,
      })
      .select()
      .single()

    if (insertError) {
      console.error('Error creating goal:', insertError)
      return NextResponse.json({ error: insertError.message }, { status: 500 })
    }

    // Update user profile if userProfile data is provided (from chat wizard)
    if (userProfile && typeof userProfile === 'object') {
      const { age, availability, level, preferences } = userProfile
      
      const profileUpdate: any = {}
      
      // Only update fields that are provided and valid
      if (typeof age === 'number' && age >= 5 && age <= 120) {
        profileUpdate.age = age
      }
      
      if (typeof availability === 'number' && availability >= 1 && availability <= 7) {
        profileUpdate.availability = availability
      }
      
      if (level && ['beginner', 'intermediate', 'advanced'].includes(level)) {
        profileUpdate.level = level
      }
      
      if (preferences && typeof preferences === 'object') {
        // Merge with existing preferences if any
        const { data: currentUser } = await supabase
          .from('users')
          .select('preferences')
          .eq('id', user.id)
          .single()
        
        const existingPreferences = (currentUser?.preferences as Record<string, any>) || {}
        profileUpdate.preferences = {
          ...existingPreferences,
          ...preferences,
          updated_at: new Date().toISOString(),
        }
      }
      
      // Update user profile if we have any valid fields
      if (Object.keys(profileUpdate).length > 0) {
        const { error: profileError } = await supabase
          .from('users')
          .update(profileUpdate)
          .eq('id', user.id)
        
        if (profileError) {
          console.error('Error updating user profile:', profileError)
          // Don't fail the goal creation if profile update fails
        }
      }
    }

    // Don't auto-generate milestones - user will trigger it manually
    return NextResponse.json({ goal: { ...goal, progress: 0 } })
  } catch (error) {
    console.error('Create goal API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

