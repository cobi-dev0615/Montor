# Dynamic Onboarding Questions Implementation

## Overview

The onboarding questions in the plan wizard are now dynamically generated using AI, making each conversation more natural and varied while still collecting the same essential information.

## What Changed

### Before
- Static, hardcoded questions that were always the same
- Example: "Quantos anos você tem?" (always the same wording)

### After
- AI-generated questions that vary in format and wording
- Same information collected, but with natural variation
- Personalized based on user's name and previous answers

## Implementation

### 1. Question Generator Module

**File**: `chat/lib/onboarding/generateQuestion.ts`

A new module that:
- Generates dynamic questions using OpenAI
- Handles all onboarding question types
- Provides fallback questions if AI fails
- Personalizes questions based on context

**Question Types**:
- `permission`: Ask permission to start the wizard
- `age`: Ask for user's age
- `objective`: Ask for main goal
- `objectiveClarify`: Ask for more details about goal
- `level`: Ask for experience level
- `availability`: Ask for days per week available
- `termConfirmation`: Confirm or ask for plan duration
- `error`: Handle errors gracefully

### 2. Updated Chat Interface

**File**: `chat/components/chat/ChatInterface.tsx`

**Changes**:
- Replaced all static questions with calls to `generateOnboardingQuestion()`
- Passes context (userName, previousAnswers, etc.) to personalize questions
- Maintains same data collection flow
- Handles errors with dynamic error messages

## How It Works

### Question Generation Flow

```
User reaches onboarding step
  ↓
ChatInterface calls generateOnboardingQuestion()
  ↓
AI generates personalized question based on:
  - Step type
  - User name (if available)
  - Previous answers
  - Error context (if applicable)
  ↓
Question displayed to user
  ↓
If AI fails → Fallback to static question
```

### Example Variations

**Age Question** (Static):
- "Quantos anos você tem?"

**Age Question** (Dynamic variations):
- "Para começar, quantos anos você tem?"
- "Me conte sua idade, por favor"
- "Qual sua idade?"
- "Quantos anos você tem?"
- "Para personalizar seu plano, preciso saber sua idade"

**All variations collect the same information** (age), but feel more natural and varied.

## Benefits

1. **Natural Conversation**: Questions feel more like a real conversation
2. **Personalization**: Uses user's name when available
3. **Variety**: Each conversation feels unique
4. **Context-Aware**: Questions reference previous answers
5. **Error Handling**: Dynamic error messages that don't repeat
6. **Fallback Safety**: Static questions if AI fails

## Configuration

### AI Settings

- **Model**: `gpt-4o-mini`
- **Temperature**: 0.7 (default from getChatCompletion)
- **Max Tokens**: 150 (short questions)
- **Language**: Portuguese (Brazilian)

### System Message

The AI is instructed to:
- Always respond in Portuguese (Brazilian)
- Vary the format of questions
- Be warm, encouraging, and natural
- Keep questions short (1-2 sentences)
- Use user's name when available
- Avoid repeating exact same words

## Error Handling

### Fallback System

If AI generation fails:
1. Error is logged to console
2. Fallback static question is used
3. User experience continues normally
4. No interruption to the flow

### Fallback Questions

Each question type has a fallback static question that matches the original behavior, ensuring reliability.

## Testing

To test dynamic questions:

1. **Start a new goal creation** via chat
2. **Observe question variations**:
   - Create multiple goals
   - Notice different wordings each time
3. **Test error handling**:
   - Provide invalid input
   - See dynamic error messages
4. **Test personalization**:
   - Use a user with a name
   - See name used in questions

## Performance Considerations

- **Caching**: Questions are generated on-demand (not cached)
- **API Calls**: One OpenAI call per question
- **Latency**: ~1-2 seconds per question generation
- **Cost**: Minimal (150 tokens per question, gpt-4o-mini)

## Future Enhancements

Potential improvements:
1. **Question Templates**: Pre-defined templates with AI variation
2. **Caching**: Cache common question patterns
3. **A/B Testing**: Test different question styles
4. **Analytics**: Track which question formats work best
5. **Multi-language**: Support for other languages
6. **Context Memory**: Remember user preferences for question style

## Code Examples

### Using the Generator

```typescript
import { generateOnboardingQuestion } from '@/lib/onboarding/generateQuestion'

// Generate a question
const question = await generateOnboardingQuestion({
  step: 'age',
  userName: 'João',
  previousAnswers: {
    // Optional: previous answers for context
  }
})

// Display question
appendLocalMessage('assistant', question)
```

### With Error Handling

```typescript
const question = await generateOnboardingQuestion({
  step: 'age',
  userName: 'João',
  errorMessage: 'Invalid age provided' // Triggers error variation
})
```

### With Context

```typescript
const question = await generateOnboardingQuestion({
  step: 'level',
  userName: 'João',
  previousAnswers: {
    age: 28,
    objective: 'Aprender React'
  }
})
```

## Notes

- Questions are generated **on-demand** (not pre-generated)
- Each question is **unique** but collects the **same data**
- The system maintains **backward compatibility** with fallbacks
- **No breaking changes** to the data collection flow
- All validation logic remains the same

---

**Implementation Date**: January 2025  
**Status**: Production Ready

