import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import type { RsvpQuestion, RsvpQuestionType } from '../lib/rsvp-questions'

const field =
  'w-full rounded-xl border border-[#e9dfe1] bg-[#fffdfd] px-3.5 py-2.5 text-sm text-[#2d2426] placeholder:text-[#a99da0] outline-none transition focus:border-[#b34854] focus:bg-white focus:ring-4 focus:ring-[#9d1a27]/10'

const typeLabels: Record<RsvpQuestionType, string> = {
  single_choice: 'Choix unique (liste)',
  multiple_choice: 'Choix multiple (cases)',
  boolean: 'Oui / Non',
  text: 'Réponse libre (texte)',
}

export function RsvpQuestionBuilder({
  questions,
  onChange,
}: {
  questions: RsvpQuestion[]
  onChange: (next: RsvpQuestion[]) => void
}) {
  function addQuestion() {
    onChange([
      ...questions,
      {
        id: crypto.randomUUID(),
        label: '',
        type: 'single_choice',
        options: ['Option 1', 'Option 2'],
        required: false,
      },
    ])
  }

  function updateQuestion(id: string, patch: Partial<RsvpQuestion>) {
    onChange(questions.map((q) => (q.id === id ? { ...q, ...patch } : q)))
  }

  function moveQuestion(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= questions.length) return
    const copy = [...questions]
    const [item] = copy.splice(index, 1)
    copy.splice(target, 0, item)
    onChange(copy)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-[#34272a]">Questions personnalisées du RSVP</h3>
          <p className="mt-1 text-xs text-[#7b6e71]">
            Créez librement les questions posées aux invités lorsqu’ils confirment (choix
            alimentaires, boissons, navette, musique…). Les statistiques se calculent
            automatiquement.
          </p>
        </div>
        <button
          type="button"
          onClick={addQuestion}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#e8dadd] bg-white px-3.5 py-2 text-xs font-semibold text-[#9d1a27] transition hover:bg-[#fbf5f6]"
        >
          <Plus size={14} /> Ajouter une question
        </button>
      </div>

      {questions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#e8dadd] bg-[#fcf9f9] p-6 text-center text-sm text-[#7b6e71]">
          Aucune question personnalisée pour le moment. Cliquez sur « Ajouter une question » pour
          composer votre formulaire RSVP.
        </div>
      ) : (
        <div className="space-y-3.5">
          {questions.map((q, index) => (
            <div key={q.id} className="rounded-2xl border border-[#f0e7e8] bg-[#fcf9f9] p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-[#f5e8ea] px-3 py-1 text-xs font-semibold text-[#9d1a27]">
                  Question {index + 1}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveQuestion(index, -1)}
                    aria-label="Monter la question"
                    className="rounded-lg p-1.5 text-[#75696c] hover:bg-white disabled:opacity-30"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    disabled={index === questions.length - 1}
                    onClick={() => moveQuestion(index, 1)}
                    aria-label="Descendre la question"
                    className="rounded-lg p-1.5 text-[#75696c] hover:bg-white disabled:opacity-30"
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(questions.filter((item) => item.id !== q.id))}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#7b6e71] transition hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 size={13} /> Retirer
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr]">
                <label className="text-xs font-medium text-[#665258]">
                  Intitulé de la question
                  <input
                    required
                    value={q.label}
                    onChange={(e) => updateQuestion(q.id, { label: e.target.value })}
                    className={`${field} mt-1`}
                    placeholder="Ex. Quel menu préférez-vous ?"
                  />
                </label>

                <label className="text-xs font-medium text-[#665258]">
                  Type de réponse
                  <select
                    value={q.type}
                    onChange={(e) => {
                      const nextType = e.target.value as RsvpQuestionType
                      const needsOptions =
                        nextType === 'single_choice' || nextType === 'multiple_choice'
                      updateQuestion(q.id, {
                        type: nextType,
                        options: needsOptions
                          ? q.options.length
                            ? q.options
                            : ['Option 1', 'Option 2']
                          : [],
                      })
                    }}
                    className={`${field} mt-1`}
                  >
                    {(Object.entries(typeLabels) as Array<[RsvpQuestionType, string]>).map(
                      ([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ),
                    )}
                  </select>
                </label>
              </div>

              {(q.type === 'single_choice' || q.type === 'multiple_choice') && (
                <div className="mt-3.5 rounded-xl border border-[#ede6e7] bg-white p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#5e4348]">
                      Choix proposés aux invités
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateQuestion(q.id, {
                          options: [...q.options, `Option ${q.options.length + 1}`],
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#e8dadd] px-2.5 py-1 text-xs font-semibold text-[#9d1a27] hover:bg-[#fbf5f6]"
                    >
                      <Plus size={12} /> Ajouter un choix
                    </button>
                  </div>
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => (
                      <div key={optIdx} className="flex items-center gap-1.5">
                        <input
                          required
                          value={opt}
                          onChange={(e) => {
                            const nextOpts = q.options.map((o, i) =>
                              i === optIdx ? e.target.value : o,
                            )
                            updateQuestion(q.id, { options: nextOpts })
                          }}
                          className={field}
                          placeholder={`Choix ${optIdx + 1}`}
                        />
                        <button
                          type="button"
                          disabled={q.options.length <= 1}
                          onClick={() =>
                            updateQuestion(q.id, {
                              options: q.options.filter((_, i) => i !== optIdx),
                            })
                          }
                          aria-label="Supprimer ce choix"
                          className="rounded-lg p-2 text-[#8f8386] hover:bg-rose-50 hover:text-rose-700 disabled:opacity-30"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {q.type === 'text' && (
                <label className="mt-3 block text-xs font-medium text-[#665258]">
                  Texte d’indication (optionnel)
                  <input
                    value={q.placeholder ?? ''}
                    onChange={(e) => updateQuestion(q.id, { placeholder: e.target.value })}
                    className={`${field} mt-1`}
                    placeholder="Ex. Précisez vos allergies ou besoins particuliers"
                  />
                </label>
              )}

              <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#665258]">
                <input
                  type="checkbox"
                  checked={q.required}
                  onChange={(e) => updateQuestion(q.id, { required: e.target.checked })}
                  className="rounded border-[#ded2d4]"
                />
                Réponse obligatoire lors de la confirmation
              </label>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
