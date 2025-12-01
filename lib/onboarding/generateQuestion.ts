import { getChatCompletion } from '@/lib/openai/client'

export type OnboardingQuestionType = 
  | 'permission'
  | 'age'
  | 'objective'
  | 'objectiveClarify'
  | 'level'
  | 'availability'
  | 'termConfirmation'
  | 'error'

interface QuestionContext {
  step: OnboardingQuestionType
  userName?: string
  previousAnswers?: {
    age?: number
    objective?: string
    level?: 'beginner' | 'intermediate' | 'advanced'
    availability?: number
  }
  errorMessage?: string
  suggestedTerm?: number
}

/**
 * Generate a dynamic onboarding question using AI
 * The question will vary in format while collecting the same information
 */
export async function generateOnboardingQuestion(
  context: QuestionContext
): Promise<string> {
  const { step, userName, previousAnswers, errorMessage, suggestedTerm } = context

  // Base system message for question generation
  const systemMessage = `Você é o Mentor.ai — um mentor sábio e paciente que está ajudando o usuário a criar um plano personalizado.

IMPORTANTE: SEMPRE responda em PORTUGUÊS BRASILEIRO.

Sua tarefa é fazer uma pergunta de forma natural, calorosa e variada. Evite repetir exatamente as mesmas palavras. Varie o formato, mas sempre colete a mesma informação necessária.

Diretrizes:
- Seja caloroso, encorajador e natural
- Varie a forma de perguntar (não use sempre as mesmas palavras)
- Mantenha a pergunta curta e direta (1-2 frases)
- Seja específico sobre o que você precisa saber
- Use o nome do usuário se disponível para personalizar`

  let userPrompt = ''
  const userNameText = userName ? ` (chame-o de ${userName})` : ''

  switch (step) {
    case 'permission':
      userPrompt = `Você está iniciando o processo de criação de um plano personalizado.${userNameText}

Faça uma pergunta natural e calorosa pedindo permissão para fazer algumas perguntas rápidas para conhecer melhor o usuário e criar um plano sob medida.

IMPORTANTE: Varie a forma de perguntar. Não use sempre "Posso te fazer algumas perguntas rápidas?". Seja criativo e natural, mas sempre peça permissão de forma calorosa.`
      break

    case 'age':
      if (errorMessage) {
        userPrompt = `O usuário não forneceu uma idade válida.${userNameText}

Faça uma pergunta gentil pedindo a idade novamente, mas de forma diferente da primeira vez. Seja claro que precisa de um número (ex: "Tenho 28 anos").

IMPORTANTE: Varie a forma de perguntar. Não repita exatamente a mesma pergunta.`
      } else {
        userPrompt = `Agora você precisa descobrir a idade do usuário.${userNameText}

Faça uma pergunta natural e calorosa sobre a idade. Varie a forma de perguntar - pode ser "Quantos anos você tem?", "Me conte sua idade", "Qual sua idade?", etc.

IMPORTANTE: Varie o formato da pergunta. Seja natural e não use sempre as mesmas palavras.`
      }
      break

    case 'objective':
      userPrompt = `Agora você precisa descobrir qual é o objetivo principal do usuário - a "única coisa" que ele quer conquistar.${userNameText}

Faça uma pergunta natural, inspiradora e calorosa sobre o objetivo principal. Varie a forma de perguntar - pode ser sobre "o que quer conquistar", "sua meta principal", "seu objetivo", "o que mais importa", etc.

IMPORTANTE: Varie o formato. Seja inspirador e natural.`
      break

    case 'objectiveClarify':
      const currentObjective = previousAnswers?.objective || 'o objetivo'
      userPrompt = `O usuário mencionou "${currentObjective}", mas a resposta foi muito breve.${userNameText}

Faça uma pergunta gentil pedindo mais detalhes sobre o objetivo. Varie a forma de perguntar - pode ser "poderia compartilhar mais detalhes", "me conte mais sobre", "o que exatamente você quer alcançar", etc.

IMPORTANTE: Varie o formato. Seja curioso e encorajador, não repetitivo.`
      break

    case 'level':
      if (errorMessage) {
        userPrompt = `O usuário não forneceu um nível válido.${userNameText}

Faça uma pergunta clara pedindo o nível novamente, mas de forma diferente. As opções são: "Iniciante", "Intermediário" ou "Avançado". Varie a forma de apresentar essas opções.

IMPORTANTE: Varie a forma de perguntar. Não repita exatamente a mesma pergunta.`
      } else {
        const objectiveContext = previousAnswers?.objective 
          ? ` sobre "${previousAnswers.objective}"` 
          : ''
        userPrompt = `Agora você precisa descobrir o nível de experiência do usuário${objectiveContext}.${userNameText}

Faça uma pergunta natural sobre o nível atual. As opções são: "Iniciante", "Intermediário" ou "Avançado". Varie a forma de perguntar e apresentar as opções.

IMPORTANTE: Varie o formato. Pode perguntar sobre "nível atual", "experiência", "onde está agora", etc.`
      }
      break

    case 'availability':
      if (errorMessage) {
        userPrompt = `O usuário não forneceu uma disponibilidade válida.${userNameText}

Faça uma pergunta clara pedindo quantos dias por semana novamente, mas de forma diferente. Precisa ser um número entre 1 e 7.

IMPORTANTE: Varie a forma de perguntar. Não repita exatamente a mesma pergunta.`
      } else {
        userPrompt = `Agora você precisa descobrir quantos dias por semana o usuário pode dedicar à meta.${userNameText}

Faça uma pergunta natural sobre a disponibilidade semanal. Varie a forma de perguntar - pode ser "quantos dias por semana", "quantas vezes na semana", "sua disponibilidade semanal", etc. Precisa ser um número entre 1 e 7.

IMPORTANTE: Varie o formato. Seja natural e não use sempre as mesmas palavras.`
      }
      break

    case 'termConfirmation':
      if (suggestedTerm) {
        const weeksLabel = suggestedTerm === 1 ? '1 semana' : `${suggestedTerm} semanas`
        userPrompt = `Com base nas informações coletadas, você sugeriu um plano de ${weeksLabel}.${userNameText}

Faça uma pergunta natural confirmando se o prazo está bom ou se o usuário prefere outro período. Varie a forma de perguntar - pode ser "está tudo bem", "funciona para você", "prefere outro período", etc.

IMPORTANTE: Varie o formato. Seja flexível e natural.`
      } else {
        userPrompt = `Agora você precisa descobrir em quanto tempo o usuário quer concluir o plano.${userNameText}

Faça uma pergunta natural sobre o prazo. Pode ser em dias ou semanas. Varie a forma de perguntar.

IMPORTANTE: Varie o formato. Seja natural.`
      }
      break

    case 'error':
      userPrompt = `Algo inesperado aconteceu no fluxo.${userNameText}

Faça uma mensagem calorosa e encorajadora, oferecendo para tentar novamente mais tarde. Varie a forma de comunicar isso.

IMPORTANTE: Seja empático e natural.`
      break

    default:
      return 'Como posso ajudá-lo hoje?'
  }

  try {
    const question = await getChatCompletion(
      [
        {
          role: 'user',
          content: userPrompt,
        },
      ],
      {
        systemMessageOverride: systemMessage,
        userName,
      },
      {
        maxTokens: 150, // Short questions
      }
    )

    return question || getFallbackQuestion(step, errorMessage, suggestedTerm)
  } catch (error) {
    console.error('Error generating onboarding question:', error)
    // Fallback to static question if AI fails
    return getFallbackQuestion(step, errorMessage, suggestedTerm)
  }
}

/**
 * Fallback questions if AI generation fails
 */
function getFallbackQuestion(
  step: OnboardingQuestionType,
  errorMessage?: string,
  suggestedTerm?: number
): string {
  switch (step) {
    case 'permission':
      return 'Oi! Antes de começarmos, quero te conhecer um pouco melhor para criar um plano sob medida. Posso te fazer algumas perguntas rápidas?'
    case 'age':
      return errorMessage
        ? 'Para eu planejar melhor, me conte sua idade usando números. Por exemplo: "Tenho 28 anos".'
        : 'Para começar, quantos anos você tem?'
    case 'objective':
      return 'Agora, me diga: qual é a principal coisa que você quer conquistar neste momento?'
    case 'objectiveClarify':
      return 'Entendi! Poderia compartilhar um pouco mais de detalhes? O que exatamente você quer alcançar ou melhorar?'
    case 'level':
      return errorMessage
        ? 'Para adaptar o plano, preciso que você escolha entre "Iniciante", "Intermediário" ou "Avançado". Qual opção representa melhor sua situação?'
        : 'E como você descreve seu nível atual nesse assunto? Pode responder com "Iniciante", "Intermediário" ou "Avançado".'
    case 'availability':
      return errorMessage
        ? 'Para planejar sua rotina, me diga quantos dias por semana você pode se dedicar. Use um número de 1 a 7.'
        : 'Ótimo! Quantos dias por semana você consegue dedicar a essa meta? Responda com um número entre 1 e 7.'
    case 'termConfirmation':
      if (suggestedTerm) {
        const weeksLabel = suggestedTerm === 1 ? '1 semana' : `${suggestedTerm} semanas`
        return `Com base nisso, sugiro um plano de ${weeksLabel}. Isso equilibra o desafio com o seu ritmo. Está tudo bem para você? Se preferir outro período, me diga quantos dias ou semanas você gostaria.`
      }
      return 'Quanto tempo você estima ser adequado? Pode responder com dias ou semanas, por exemplo: 3 dias ou 2 semanas.'
    case 'error':
      return 'Algo inesperado aconteceu com o fluxo do plano. Vamos tentar novamente mais tarde.'
    default:
      return 'Como posso ajudá-lo hoje?'
  }
}

