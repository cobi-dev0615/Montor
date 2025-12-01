import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { calculateAvatarScore } from '@/lib/avatar/calculateAvatarScore'

/**
 * Recalculates and updates the user's avatar stage based on comprehensive scoring
 * This endpoint can be called to sync the avatar with current progress
 * Supports both progression and regression
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get current avatar level
    const { data: userData } = await supabase
      .from('users')
      .select('avatar_level')
      .eq('id', user.id)
      .single()

    const currentAvatarLevel = userData?.avatar_level || 1

    // Calculate comprehensive avatar score
    const avatarScore = await calculateAvatarScore(supabase, user.id, currentAvatarLevel)

    // Update user's avatar stage
    const { error: updateError } = await supabase
      .from('users')
      .update({
        avatar_level: avatarScore.level,
        avatar_stage: avatarScore.stage,
      })
      .eq('id', user.id)

    if (updateError) {
      console.error('Error updating avatar:', updateError)
      return NextResponse.json({ error: updateError.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      avatar: {
        level: avatarScore.level,
        stage: avatarScore.stage,
      },
      score: {
        totalScore: avatarScore.totalScore,
        factors: avatarScore.factors,
      },
      progression: avatarScore.progression,
    })
  } catch (error) {
    console.error('Recalculate avatar API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
