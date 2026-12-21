export type RsvpQuestionType = 'single_choice' | 'multiple_choice' | 'boolean' | 'text'

export type RsvpQuestion = {
  id: string
  label: string
  type: RsvpQuestionType
  options: string[]
  required: boolean
  placeholder?: string
}

export type RsvpAnswerValue = string | string[] | boolean
export type RsvpAnswersMap = Record<string, RsvpAnswerValue>

const VALID_TYPES = new Set<RsvpQuestionType>([
  'single_choice',
  'multiple_choice',
  'boolean',
  'text',
])

export function defaultRsvpQuestions(): RsvpQuestion[] {
  return [
    {
      id: 'dietary-choice',
      label: 'Choix alimentaire',
      type: 'single_choice',
      options: ['Menu classique', 'Végétarien', 'Halal', 'Sans porc'],
      required: false,
    },
    {
      id: 'drink-choice',
      label: 'Boissons souhaitées',
      type: 'multiple_choice',
      options: ['Champagne', 'Vin', 'Jus & Softs', 'Eau'],
      required: false,
    },
    {
      id: 'allergies-notes',
      label: 'Allergies ou précisions particulières',
      type: 'text',
      options: [],
      required: false,
      placeholder: 'Ex. allergie aux arachides, chaise bébé…',
    },
  ]
}

export function sanitizeRsvpQuestions(raw: unknown): RsvpQuestion[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const result: RsvpQuestion[] = []

  for (const item of raw.slice(0, 30)) {
    if (!item || typeof item !== 'object') continue
    const obj = item as Record<string, unknown>
    const label = typeof obj.label === 'string' ? obj.label.trim().slice(0, 160) : ''
    if (!label) continue

    const type: RsvpQuestionType =
      typeof obj.type === 'string' && VALID_TYPES.has(obj.type as RsvpQuestionType)
        ? (obj.type as RsvpQuestionType)
        : 'text'

    const rawId = typeof obj.id === 'string' ? obj.id.trim().slice(0, 64) : ''
    const id = rawId && !seen.has(rawId) ? rawId : `q-${result.length + 1}`
    seen.add(id)

    const options =
      type === 'single_choice' || type === 'multiple_choice'
        ? Array.isArray(obj.options)
          ? Array.from(
              new Set(
                obj.options
                  .filter((o): o is string => typeof o === 'string')
                  .map((o) => o.trim().slice(0, 80))
                  .filter(Boolean),
              ),
            ).slice(0, 30)
          : []
        : []

    if ((type === 'single_choice' || type === 'multiple_choice') && options.length === 0) {
      continue
    }

    const placeholder =
      type === 'text' && typeof obj.placeholder === 'string'
        ? obj.placeholder.trim().slice(0, 140)
        : undefined

    result.push({
      id,
      label,
      type,
      options,
      required: Boolean(obj.required),
      ...(placeholder ? { placeholder } : {}),
    })
  }

  return result
}

export function parseRsvpQuestions(json: string | null | undefined): RsvpQuestion[] {
  if (!json) return []
  try {
    return sanitizeRsvpQuestions(JSON.parse(json))
  } catch {
    return []
  }
}

export function parseCustomAnswers(json: string | null | undefined): RsvpAnswersMap {
  if (!json) return {}
  try {
    const parsed = JSON.parse(json)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as RsvpAnswersMap)
      : {}
  } catch {
    return {}
  }
}

export function validateAndSanitizeAnswers(
  raw: unknown,
  questions: RsvpQuestion[],
): { answers: RsvpAnswersMap; error?: string } {
  const input =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const answers: RsvpAnswersMap = {}

  for (const q of questions) {
    const val = input[q.id]

    if (q.type === 'single_choice') {
      const str = typeof val === 'string' ? val.trim() : ''
      if (str && q.options.includes(str)) {
        answers[q.id] = str
      } else if (q.required) {
        return { answers, error: `Veuillez répondre à la question : « ${q.label} »` }
      }
    } else if (q.type === 'multiple_choice') {
      const arr = Array.isArray(val)
        ? Array.from(
            new Set(
              val
                .filter((x): x is string => typeof x === 'string')
                .map((x) => x.trim())
                .filter((x) => q.options.includes(x)),
            ),
          )
        : []
      if (arr.length > 0) {
        answers[q.id] = arr
      } else if (q.required) {
        return { answers, error: `Veuillez sélectionner au moins une option pour : « ${q.label} »` }
      }
    } else if (q.type === 'boolean') {
      if (typeof val === 'boolean') {
        answers[q.id] = val
      } else if (q.required) {
        return { answers, error: `Veuillez répondre Oui ou Non à : « ${q.label} »` }
      }
    } else {
      const str = typeof val === 'string' ? val.trim().slice(0, 500) : ''
      if (str) {
        answers[q.id] = str
      } else if (q.required) {
        return { answers, error: `Veuillez compléter le champ : « ${q.label} »` }
      }
    }
  }

  return { answers }
}
