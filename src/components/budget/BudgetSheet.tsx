import { X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { setBudget } from '@/db/budgets'
import { budgetFor, type Budget } from '@/lib/budget'
import { committedParts, monthResults, previousMonthSummary } from '@/lib/budgetView'
import { monthOf, previousMonth } from '@/lib/date'
import { monthLabel } from '@/lib/home'
import { formatWon } from '@/lib/money'
import type { MonthData } from '@/lib/monthly'

const focus = 'focus-visible:outline-2 focus-visible:outline-link'

/** 예산 바꾸기(기획서 4-5). 분류별 예산은 T08-6에서. */
export function BudgetSheet({
  data,
  month,
  today,
  onClose,
  onSaved,
}: {
  data: MonthData
  month: string
  today: string
  onClose: () => void
  onSaved: () => void
}) {
  const current = budgetFor(data.budgets, month)
  const [digits, setDigits] = useState(current === null ? '' : String(current))
  const [scope, setScope] = useState<Budget['scope']>('once')
  const [error, setError] = useState('')
  const saving = useRef(false)

  const amount = digits === '' ? null : Number(digits)
  const parts = committedParts(data, month, today)
  const living = amount === null ? null : amount - parts.fixed - parts.installment
  const before = previousMonthSummary(data, month, today)
  const results = monthResults(data, today)
  const thisMonth = monthOf(today)
  const label = monthLabel(month, today)
  const which = month === thisMonth ? '이번 달' : '이 달'
  const title = `${label}에 얼마까지 쓸까요?`

  async function save() {
    if (saving.current) return
    if (!amount) return setError('예산 금액을 써 주세요')
    saving.current = true
    try {
      await setBudget({ month, scope, category: null, amount })
      onSaved()
    } catch {
      saving.current = false
      setError('저장하지 못했어요. 다시 눌러 주세요')
    }
  }

  return (
    <Sheet label={title} onClose={onClose}>
      <div className="-mt-1.5 -mr-3 flex items-center justify-between gap-3">
        <h2 className="m-0 text-20 font-bold">{title}</h2>
        <button type="button" aria-label="닫기" className={`grid size-11 shrink-0 place-items-center rounded-cell ${focus}`} onClick={onClose}>
          <X aria-hidden="true" strokeWidth={1.8} />
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-baseline gap-1 border-b-2 border-pri pb-1">
          <input
            aria-label="한 달 예산"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            className={`h-13 min-w-0 flex-1 border-0 bg-transparent p-0 text-32 font-bold tabular-nums placeholder:text-mute ${focus}`}
            value={amount === null ? '' : amount.toLocaleString('ko-KR')}
            onChange={(e) => {
              setDigits(e.target.value.replace(/\D/g, '').slice(0, 12))
              setError('')
            }}
          />
          <span className="text-20 font-medium">원</span>
        </div>
        {before && (
          <p className="m-0 text-14 text-mute tabular-nums">
            {before.month === previousMonth(thisMonth) ? '지난달' : monthLabel(before.month, today)}{' '}
            {[
              before.budget !== null && `예산 ${formatWon(before.budget)}`,
              before.spent !== null && `쓴 돈 ${formatWon(before.spent)}`,
            ]
              .filter(Boolean)
              .join(', ')}
          </p>
        )}
      </div>

      <div role="group" aria-label="언제까지" className="grid grid-cols-2 gap-2">
        {(
          [
            ['once', `${which}만`],
            ['onward', `${which}부터 계속`],
          ] as const
        ).map(([key, text]) => (
          <button
            key={key}
            type="button"
            aria-pressed={scope === key}
            className={`min-h-12 rounded-control px-2 font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link ${scope === key ? 'bg-navy text-white' : 'bg-field'}`}
            onClick={() => setScope(key)}
          >
            {text}
          </button>
        ))}
      </div>

      <dl data-testid="living-preview" className="m-0 flex flex-col gap-2 rounded-control bg-field p-4 tabular-nums">
        <Line label="예산" value={amount === null ? '-' : formatWon(amount)} />
        <Line label="고정" value={`- ${formatWon(parts.fixed)}`} />
        <Line label="할부" value={`- ${formatWon(parts.installment)}`} />
        <div className="flex flex-wrap items-center justify-between gap-x-3 border-t border-bar pt-3" aria-live="polite">
          <dt className="font-bold">쓸 수 있는 생활비</dt>
          <dd className="m-0 ml-auto text-20 font-bold text-link">{living === null ? '-' : formatWon(living)}</dd>
        </div>
        {living !== null && living <= 0 && <p className="m-0 text-14 text-warn">고정비가 예산보다 많아요</p>}
      </dl>

      {results.length > 0 && (
        <section aria-label="월별 결과" className="flex flex-col gap-2">
          <h3 className="m-0 text-16 font-bold">월별 결과</h3>
          <ul className="m-0 flex list-none flex-col gap-2 p-0 tabular-nums">
            {results.map((r) => (
              <li key={r.month} className="flex flex-wrap items-center justify-between gap-x-3">
                <span className="text-sub">
                  {monthLabel(r.month, today)}
                  {r.month === thisMonth && ', 진행 중'}
                </span>
                <span className={`ml-auto font-medium ${r.remaining < 0 ? 'text-warn' : ''}`}>
                  {formatWon(Math.abs(r.remaining))} {r.remaining < 0 ? '넘음' : '남음'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-auto flex flex-col gap-3">
        {error && (
          <p role="alert" className="m-0 text-14 font-bold text-warn">
            {error}
          </p>
        )}
        <Button onClick={() => void save()}>저장하기</Button>
      </div>
    </Sheet>
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3">
      <dt className="text-sub">{label}</dt>
      <dd className="m-0 ml-auto font-medium">{value}</dd>
    </div>
  )
}
