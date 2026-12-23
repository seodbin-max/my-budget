import { SheetTitle, useAction } from '@/components/plans/parts'
import { Sheet } from '@/components/ui/sheet'
import { setPerfOverride } from '@/db/cards'
import { formatWon } from '@/lib/money'
import { overrideFor, type CardPerformance, type ExcludeReason, type PerfItem } from '@/lib/performance'
import type { Category } from '@/lib/records'

export const REASONS: Record<ExcludeReason, string> = {
  manual: '직접 뺐어요',
  category: '빠지는 분류',
  installment: '할부 제외',
}

/** 이번 실적 기간의 결제 목록. 결제마다 "실적에 넣기 / 빼기"를 바꾼다. */
export function PaymentsSheet({
  performance,
  categories,
  onClose,
  onChanged,
}: {
  performance: CardPerformance
  categories: readonly Category[]
  onClose: () => void
  onChanged: () => void
}) {
  const { card, current } = performance
  const { error, run } = useAction(onChanged)
  const title = `${card.name} 이번 기간 결제`
  const excluded = current.items.filter((i) => i.excluded)
  const counted = current.items.filter((i) => !i.excluded)

  const list = (label: string, items: PerfItem[], total: number) => (
    <section aria-label={label} className="flex flex-col">
      <h3 className="m-0 flex flex-wrap justify-between gap-x-3 text-16 font-bold tabular-nums">
        <span>{label}</span>
        <span>{formatWon(total)}</span>
      </h3>
      {items.length === 0 && <p className="m-0 mt-2 text-14 text-mute">없어요</p>}
      <ul className="m-0 flex list-none flex-col p-0">
        {items.map((item) => {
          const name = item.merchant || categories.find((c) => c.id === item.category)?.name || '결제'
          const detail = [
            `${Number(item.date.slice(5, 7))}월 ${Number(item.date.slice(8))}일`,
            item.note,
            item.excluded && REASONS[item.excluded],
          ]
            .filter(Boolean)
            .join(' · ')
          const action = item.excluded ? '실적에 넣기' : '실적에서 빼기'
          return (
            <li key={item.key} className="flex flex-col border-b border-line py-2">
              <span className="flex items-start justify-between gap-3">
                <span className="flex min-w-0 flex-col">
                  <span className="font-medium break-words">{name}</span>
                  <span className="text-14 text-mute">{detail}</span>
                </span>
                <span className="font-bold whitespace-nowrap tabular-nums">{formatWon(item.amount)}</span>
              </span>
              <button
                type="button"
                aria-label={`${name} ${action}`}
                className="min-h-11 self-end rounded-cell px-2 text-14 font-bold text-link focus-visible:outline-2 focus-visible:outline-link"
                onClick={() =>
                  void run(() => setPerfOverride(item.target, overrideFor(card, item, item.excluded !== null)))
                }
              >
                {action}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )

  return (
    <Sheet label={title} onClose={onClose}>
      <SheetTitle title={title} onClose={onClose} />
      {current.items.some((i) => i.target.type === 'installment') && (
        <p className="m-0 text-14 text-sub">할부는 한 번 바꾸면 모든 회차에 함께 적용돼요</p>
      )}
      {error && (
        <p role="alert" className="m-0 text-14 font-bold text-warn">
          {error}
        </p>
      )}
      {list('빠진 결제', excluded, current.excluded)}
      {list('인정한 결제', counted, current.counted)}
    </Sheet>
  )
}
