import { NextRequest, NextResponse } from 'next/server'
import { generateOnboardingQuestion } from '@/lib/onboarding/generateQuestion'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { step, userName, previousAnswers, errorMessage, suggestedTerm } = body

    if (!step) {
      return NextResponse.json(
        { error: 'Step is required' },
        { status: 400 }
      )
    }

    // Generate dynamic question
    const question = await generateOnboardingQuestion({
      step,
      userName,
      previousAnswers,
      errorMessage,
      suggestedTerm,
    })

    return NextResponse.json({ question })
  } catch (error) {
    console.error('Error generating onboarding question:', error)
    return NextResponse.json(
      { 
        error: 'Failed to generate question',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

