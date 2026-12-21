import { BarChart3, CheckCircle2, MessageSquareText, SlidersHorizontal } from 'lucide-react'
import { useMemo } from 'react'
import { barX, defineChart } from '@tanstack/charts'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { tooltip } from '@tanstack/charts/tooltip'
import { Chart } from '@tanstack/charts/react'
import type { RsvpAnswersMap, RsvpQuestion } from '../lib/rsvp-questions'

type CountRow = { label: string; count: number }

function RsvpBarChart({ rows, label }: { rows: CountRow[]; label: string }) {
  const definition = useMemo(
    () =>
      defineChart({
        marks: [
          barX(rows, {
            x: 'count',
            y: 'label',
            fill: '#9d1a27',
            inset: 3,
          }),
        ],
        scales: {
          x: {
            scale: scaleLinear,
            nice: true,
            grid: true,
            axis: { label: 'Nombre de réponses' },
          },
          y: {
            scale: () => scaleBand<string>().padding(0.2),
            axis: { line: false, ticks: { line: false } },
          },
        },
        tooltip,
      }),
    [rows],
  )

  return (
    <Chart
      definition={definition}
      height={Math.min(560, Math.max(190, rows.length * 38 + 72))}
      ariaLabel={label}
      className="w-full"
    />
  )
}

type StatsPerson = {
  id: string
  name: string
  response?: {
    status: string
    customAnswers?: RsvpAnswersMap
  } | null
}

export function RsvpStatsPanel({
  questions,
  confirmedPeople,
  responseCounts,
  onEditQuestions,
}: {
  questions: RsvpQuestion[]
  confirmedPeople: StatsPerson[]
  responseCounts?: {
    invited: number
    confirmed: number
    declined: number
    pending: number
    checkedIn: number
  }
  onEditQuestions: () => void
}) {
  return (
    <section className="mt-6 rounded-2xl border border-[#ede6e7] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f5e8ea] text-[#9d1a27]">
            <BarChart3 size={19} />
          </span>
          <div>
            <h3 className="font-semibold text-[#34272a]">
              Statistiques automatiques des formulaires RSVP
            </h3>
            <p className="mt-0.5 text-xs text-[#7b6e71]">
              Calculées en temps réel sur les {confirmedPeople.length} invité(s) confirmé(s)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onEditQuestions}
          className="inline-flex items-center gap-2 rounded-xl border border-[#e8dadd] bg-white px-3.5 py-2 text-xs font-semibold text-[#9d1a27] transition hover:bg-[#fbf5f6]"
        >
          <SlidersHorizontal size={14} /> Personnaliser les questions
        </button>
      </div>

      {responseCounts && (
        <div className="mt-5 rounded-2xl border border-[#f0e7e8] bg-[#fdf9f9] p-4 sm:p-5">
          <div className="mb-2">
            <h4 className="text-sm font-semibold text-[#34272a]">État des réponses RSVP</h4>
            <p className="mt-1 text-xs text-[#7b6e71]">
              {responseCounts.invited} personne(s) invitées · {responseCounts.checkedIn} arrivée(s) enregistrée(s)
            </p>
          </div>
          <RsvpBarChart
            label="Nombre de réponses RSVP et d’arrivées"
            rows={[
              { label: 'Confirmés', count: responseCounts.confirmed },
              { label: 'Déclinés', count: responseCounts.declined },
              { label: 'En attente', count: responseCounts.pending },
              { label: 'Arrivés', count: responseCounts.checkedIn },
            ]}
          />
        </div>
      )}

      {questions.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-[#e8dadd] bg-[#fcf9f9] p-6 text-center">
          <p className="text-sm text-[#72686b]">
            Aucune question personnalisée n’est encore configurée pour cet événement.
          </p>
          <button
            type="button"
            onClick={onEditQuestions}
            className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#9d1a27] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7f1724]"
          >
            Créer les questions du formulaire
          </button>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {questions.map((q) => {
            const answers = confirmedPeople
              .map((p) => ({
                personName: p.name,
                value: p.response?.customAnswers?.[q.id],
              }))
              .filter((item) => {
                if (item.value === undefined || item.value === null) return false
                if (typeof item.value === 'string') return item.value.trim().length > 0
                if (Array.isArray(item.value)) return item.value.length > 0
                return true
              })

            const totalConfirmed = confirmedPeople.length

            return (
              <article
                key={q.id}
                className="flex flex-col justify-between rounded-2xl border border-[#f0e7e8] bg-[#fdf9f9] p-4 sm:p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#34272a]">{q.label}</h4>
                    <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#74676a] ring-1 ring-[#ede6e7]">
                      {answers.length}/{totalConfirmed} rép.
                    </span>
                  </div>

                  {(q.type === 'single_choice' || q.type === 'multiple_choice') && (
                    <div className="mt-4">
                      <RsvpBarChart
                        label={`Réponses pour ${q.label}`}
                        rows={q.options.map((opt) => ({
                          label: opt,
                          count: answers.filter((answer) =>
                            Array.isArray(answer.value)
                              ? answer.value.includes(opt)
                              : answer.value === opt,
                          ).length,
                        }))}
                      />
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                        {q.options.map((option) => {
                          const count = answers.filter((answer) =>
                            Array.isArray(answer.value)
                              ? answer.value.includes(option)
                              : answer.value === option,
                          ).length
                          const percentage = totalConfirmed
                            ? Math.round((count / totalConfirmed) * 100)
                            : 0
                          return (
                            <span key={option} className="text-xs text-[#7b6e71]">
                              {option}: <b className="text-[#34272a]">{count}</b> ({percentage}%)
                            </span>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {q.type === 'boolean' && (
                    <div className="mt-4">
                      <RsvpBarChart
                        label={`Réponses Oui ou Non pour ${q.label}`}
                        rows={[
                          { label: 'Oui', count: answers.filter((answer) => answer.value === true).length },
                          { label: 'Non', count: answers.filter((answer) => answer.value === false).length },
                        ]}
                      />
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                        {[
                          { label: 'Oui', value: true },
                          { label: 'Non', value: false },
                        ].map((option) => {
                          const count = answers.filter((answer) => answer.value === option.value).length
                          const percentage = totalConfirmed
                            ? Math.round((count / totalConfirmed) * 100)
                            : 0
                          return (
                            <span key={option.label} className="inline-flex items-center gap-1 text-xs text-[#7b6e71]">
                              <CheckCircle2 size={13} className="text-[#9d1a27]" />
                              {option.label}: <b className="text-[#34272a]">{count}</b> ({percentage}%)
                            </span>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {q.type === 'text' && (
                    <div className="mt-3 max-h-40 space-y-2 overflow-y-auto pr-1">
                      {answers.length === 0 ? (
                        <p className="text-xs italic text-[#8f8386]">
                          Aucune réponse texte reçue pour le moment.
                        </p>
                      ) : (
                        answers.map((a, idx) => (
                          <div
                            key={`${a.personName}-${idx}`}
                            className="flex items-start gap-2 rounded-xl bg-white px-3 py-2 text-xs ring-1 ring-[#f0e7e8]"
                          >
                            <MessageSquareText
                              size={13}
                              className="mt-0.5 shrink-0 text-[#9d1a27]"
                            />
                            <div>
                              <span className="font-semibold text-[#34272a]">{a.personName} : </span>
                              <span className="text-[#665258]">{String(a.value)}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
