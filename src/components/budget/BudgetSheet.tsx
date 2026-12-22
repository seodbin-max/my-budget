import { X } from 'lucide-react'
import { useRef, useState } from 'react'
import { CategoryTile } from '@/components/CategoryTile'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { setBudgets } from '@/db/budgets'
import type { HomeData } from '@/db/home'
import { budgetFor, categoryBudgetSum, type Budget } from '@/lib/budget'
import { committedParts, monthResults, previousMonthSummary } from '@/lib/budgetView'
import { monthOf, previousMonth } from '@/lib/date'
import { monthLabel } from '@/lib/home'
import { formatWon } from '@/lib/money'
import { monthNumbers, variableCategoryTotals } from '@/lib/monthly'

const focus = 'focus-visible:outline-2 focus-visible:outline-link'

/** 예산 바꾸기(기획서 4-5). 분류별 예산을 쓰면 그 합이 생활비가 된다. */
export function BudgetSheet({
  data,
  month,
  today,
  onClose,
  onSaved,
}: {
  data: HomeData
  month: string
  today: string
  onClose: () => void
  onSaved: () => void
}) {
  // 숨긴 분류와 미분류는 이미 예산이 있을 때만 보인다.
  const rows = [...data.categories]
    .sort((a, b) => a.order - b.order)
    .filter((c) => (!c.hidden && c.name !== '미분류') || budgetFor(data.budgets, month, c.id))
  const [digits, setDigits] = useState<Record<string, string>>(() =>
    Object.fromEntries(rows.map((c) => [c.id, String(budgetFor(data.budgets, month, c.id) || '')])),
  )
  const [scope, setScope] = useState<Budget['scope']>('once')
  const [error, setError] = useState('')
  const saving = useRef(false)

  const sum = rows.reduce((total, c) => total + Number(digits[c.id] || 0), 0)
  // 분류별로 정하기 전에 쓰던 전체 예산
  const oldTotal = categoryBudgetSum(data.budgets, month) === null ? monthNumbers(data, month, today).livingBudget : null
  const spentBefore = variableCategoryTotals(data.transactions, previousMonth(month), today)
  const parts = committedParts(data, month, today)
  const before = previousMonthSummary(data, month, today)
  const results = monthResults(data, today)
  const thisMonth = monthOf(today)
  const label = monthLabel(month, today)
  const which = month === thisMonth ? '이번 달' : '이 달'
  const title = `${label}에 얼마까지 쓸까요?`

  async function save() {
    if (saving.current) return
    if (sum === 0) return setError('분류 예산을 하나 이상 써 주세요')
    saving.current = true
    try {
      // 비운 분류는 전에 예산이 있었으면 0으로 저장해 지운다.
      const list = rows
        .map((c) => ({ month, scope, category: c.id, amount: Number(digits[c.id] || 0) }))
        .filter((b) => b.amount > 0 || budgetFor(data.budgets, month, b.category) !== null)
      await setBudgets(list)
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
        <dl data-testid="living-preview" className="m-0 flex flex-col gap-2 rounded-control bg-field p-4 tabular-nums">
          <div className="flex flex-wrap items-center justify-between gap-x-3" aria-live="polite">
            <dt className="font-bold">쓸 수 있는 생활비</dt>
            <dd className="m-0 ml-auto text-20 font-bold text-link">{sum === 0 ? '-' : formatWon(sum)}</dd>
          </div>
          <Line label="고정" value={`+ ${formatWon(parts.fixed)}`} />
          <Line label="할부" value={`+ ${formatWon(parts.installment)}`} />
          <div className="border-t border-bar pt-2">
            <Line label="전체 예산" value={sum === 0 ? '-' : formatWon(sum + parts.fixed + parts.installment)} />
          </div>
        </dl>
        {oldTotal && (
          <p className="m-0 text-14 text-sub tabular-nums">
            지금은 전체 예산 {formatWon(oldTotal.budget)}을 쓰고 있어요. 분류별로 정하면 그 합계로 바뀌어요.
          </p>
        )}
        {before && (
          <p className="m-0 text-14 text-mute tabular-nums">
            {before.month === previousMonth(thisMonth) ? '지난달' : monthLabel(before.month, today)}{' '}
            {[
              before.budget !== null && `생활비 예산 ${formatWon(before.budget)}`,
              before.spent !== null && `쓴 생활비 ${formatWon(before.spent)}`,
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

      <section aria-label="분류별 예산" className="flex flex-col">
        <h3 className="m-0 text-16 font-bold">분류별 예산</h3>
        {rows.map((c) => {
          const spent = spentBefore.get(c.id)?.amount
          return (
            <label key={c.id} className="flex min-h-16 items-center gap-3 border-b border-line py-2">
              <CategoryTile category={c} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium break-words">{c.name}</span>
                {spent !== undefined && (
                  <span className="text-14 text-mute tabular-nums">
                    {month === thisMonth ? '지난달' : monthLabel(previousMonth(month), today)} {formatWon(spent)}
                  </span>
                )}
              </span>
              <input
                aria-label={`${c.name} 예산`}
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                className={`h-11 w-32 shrink-0 rounded-cell border border-edge bg-transparent px-3 text-right font-bold tabular-nums placeholder:text-mute ${focus}`}
                value={digits[c.id] ? Number(digits[c.id]).toLocaleString('ko-KR') : ''}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, '').slice(0, 9)
                  setDigits((all) => ({ ...all, [c.id]: value }))
                  setError('')
                }}
              />
              <span aria-hidden="true">원</span>
            </label>
          )
        })}
      </section>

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

      <div className="sticky bottom-0 mt-auto -mb-3 flex flex-col gap-3 bg-surface py-3">
        <p className="m-0 flex flex-wrap justify-between gap-x-3 text-14 text-sub tabular-nums">
          <span>분류 합계</span>
          <strong className="ml-auto font-bold text-ink">{formatWon(sum)}</strong>
        </p>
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
