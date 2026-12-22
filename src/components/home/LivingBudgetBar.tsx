import { monthOf } from '@/lib/date'
import { barParts, dailyAllowance, monthLabel, usedPercent } from '@/lib/home'
import { compactWon, formatWon } from '@/lib/money'
import type { LivingBudget } from '@/lib/monthly'

const budgetButton = 'min-h-11 shrink-0 rounded-cell px-3.5 font-bold focus-visible:outline-2 focus-visible:outline-link'

export function LivingBudgetBar({
  livingBudget,
  month,
  today,
  onBudget,
}: {
  livingBudget: LivingBudget | null
  month: string
  today: string
  /** 예산 바꾸기를 연다. 지난 달에는 버튼이 없다. */
  onBudget: () => void
}) {
  const past = month < monthOf(today)
  if (!livingBudget) {
    if (past) return null
    const which = month === monthOf(today) ? '이번 달' : monthLabel(month, today)
    return (
      <button type="button" className={`${budgetButton} h-14 w-full rounded-control bg-field text-16`} onClick={onBudget}>
        {which} 예산 정하기
      </button>
    )
  }

  const { budget, remaining, status } = livingBudget
  const parts = barParts(livingBudget)
  const committedText = `고정·할부 ${formatWon(parts.committed)}`
  const daily = dailyAllowance(remaining, month, today)

  return (
    <div className="flex flex-col gap-5" data-testid="living">
      {status === 'fixedOver' ? (
        <div className="rounded-control bg-field p-4">
          <p className="m-0 text-18 font-bold text-warn">고정비가 예산보다 많아요</p>
          <p className="m-0 mt-1 text-14 text-sub tabular-nums">
            예산 {formatWon(budget)} · {committedText}
          </p>
        </div>
      ) : (
        <Bar livingBudget={livingBudget} />
      )}
      {!past && status === 'fixedOver' && (
        <button type="button" className={`${budgetButton} h-12 w-full rounded-control bg-field text-16`} onClick={onBudget}>
          예산 바꾸기
        </button>
      )}
      {!past && status !== 'fixedOver' && (
        <div className="flex items-center justify-between gap-3 rounded-control bg-field py-2.5 pr-2.5 pl-4">
          <p className="m-0 text-14 text-sub">
            {daily === null ? (
              `예산 ${formatWon(budget)}`
            ) : (
              <>
                하루에 <strong className="font-bold text-ink tabular-nums">{formatWon(daily)}</strong>까지 괜찮아요
              </>
            )}
          </p>
          <button type="button" className={`${budgetButton} bg-surface text-14`} onClick={onBudget}>
            예산 바꾸기
          </button>
        </div>
      )}
    </div>
  )
}

function Bar({ livingBudget }: { livingBudget: LivingBudget }) {
  const { budget, remaining, status } = livingBudget
  const parts = barParts(livingBudget)
  const over = status === 'over'
  const bubble = over ? `생활비를 ${formatWon(-remaining)} 넘었어요` : `생활비 ${formatWon(remaining)} 남았어요`
  const total = parts.committed + parts.used + parts.remaining
  // 말풍선 꼬리는 가장 중요한 조각(남은 돈, 넘었으면 쓴 돈)의 가운데를 가리킨다.
  const focus = over ? parts.used : parts.remaining
  const center = total > 0 ? 100 - (focus / total) * 50 : 100
  const segments = [
    { key: 'committed', size: parts.committed, color: 'bg-bar' },
    { key: 'used', size: parts.used, color: over ? 'bg-warn' : 'bg-mark' },
    { key: 'remaining', size: parts.remaining, color: 'bg-tint' },
  ].filter((s) => s.size > 0)

  return (
    <div className="flex flex-col gap-2.5">
      <div className="relative flex justify-end">
        <p className="m-0 rounded-cell bg-navy px-3 py-1.5 text-14 font-bold text-white tabular-nums">{bubble}</p>
        <span
          aria-hidden="true"
          className="absolute -bottom-1 size-2.5 -translate-x-1/2 rotate-45 bg-navy"
          style={{ left: `clamp(100% - 150px, ${center}%, 100% - 20px)` }}
        />
      </div>
      <div
        role="img"
        aria-label={`예산 ${formatWon(budget)} 중 고정·할부 ${formatWon(parts.committed)}, 쓴 생활비 ${formatWon(parts.used)}, 남은 생활비 ${formatWon(parts.remaining)}`}
        className="flex h-9 gap-0.5 overflow-hidden rounded-cell"
      >
        {segments.map((s) => (
          <span key={s.key} className={`min-w-1 basis-0 ${s.color}`} style={{ flexGrow: s.size }} />
        ))}
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-14 text-sub tabular-nums">
        <Legend color="bg-bar" text={`고정·할부 ${compactWon(parts.committed)}`} />
        <Legend color={over ? 'bg-warn' : 'bg-mark'} text={`쓴 생활비 ${compactWon(parts.used)}`} />
      </ul>
      {status !== 'ok' && (
        <p className="m-0 text-14 font-bold text-warn">
          {over ? '초과' : '주의'}: 생활비의 {usedPercent(livingBudget)}%를 썼어요
        </p>
      )}
    </div>
  )
}

function Legend({ color, text }: { color: string; text: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span aria-hidden="true" className={`size-3 rounded-[4px] ${color}`} />
      {text}
    </li>
  )
}
