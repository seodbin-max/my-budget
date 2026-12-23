import { ChevronDown, ChevronLeft, ChevronUp } from 'lucide-react'
import { useState } from 'react'
import { CategoryTile, utilityIcon } from '@/components/CategoryTile'
import { TabBar } from '@/components/home/TabBar'
import { Button } from '@/components/ui/button'
import { useHomeData } from '@/components/useHomeData'
import type { HomeData } from '@/db/home'
import { committedParts } from '@/lib/budgetView'
import { monthOf } from '@/lib/date'
import { monthLabel, paymentName } from '@/lib/home'
import { formatWon } from '@/lib/money'
import { monthNumbers } from '@/lib/monthly'
import { fixedRows, installmentRows, type FixedRow, type InstallmentRow } from '@/lib/plans'
import { FixedSheet } from './FixedSheet'
import { InstallmentSheet } from './InstallmentSheet'
import { focus, Line, shortMonth } from './parts'

/** 할부·고정(기획서 4-4). 늘 이번 달을 보여준다. */
export function PlansScreen({
  onBack,
  onAdd,
  onCalendar,
  onPattern,
}: {
  onBack: () => void
  onAdd: () => void
  onCalendar: () => void
  onPattern: () => void
}) {
  const { state, reload } = useHomeData()
  return (
    <div className="min-h-dvh bg-surface pb-[calc(env(safe-area-inset-bottom)+88px)]">
      <main className="mx-auto max-w-md pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
        <div className="flex items-center gap-1 px-2 pt-3">
          <button type="button" aria-label="뒤로" className={`grid size-11 place-items-center rounded-cell ${focus}`} onClick={onBack}>
            <ChevronLeft aria-hidden="true" strokeWidth={1.8} />
          </button>
          <h1 className="m-0 text-18 font-bold">고정·할부</h1>
        </div>
        {state.status === 'loading' && <p className="m-0 p-5 text-mute">불러오는 중</p>}
        {state.status === 'error' && (
          <div className="p-5" role="alert">
            <p className="m-0 mb-4 text-warn">기록을 불러오지 못했어요</p>
            <Button variant="secondary" onClick={reload}>
              다시 시도
            </Button>
          </div>
        )}
        {state.status === 'ready' && <Ready data={state.data} today={state.today} onChanged={reload} />}
      </main>
      <TabBar onAdd={onAdd} onHome={onBack} onCalendar={onCalendar} onPattern={onPattern} />
    </div>
  )
}

const Band = () => <div aria-hidden="true" className="h-2.5 bg-ground" />

function Ready({ data, today, onChanged }: { data: HomeData; today: string; onChanged: () => void }) {
  const month = monthOf(today)
  const [open, setOpen] = useState<{ type: 'fixed' | 'installment'; id: string } | null>(null)
  const [showClosed, setShowClosed] = useState(false)
  const total = monthNumbers(data, month, today).committed
  const parts = committedParts(data, month, today)
  const fixed = fixedRows(data, today)
  const installments = installmentRows(data, today)
  const visible = installments.filter((r) => !r.closed)
  const closed = installments.filter((r) => r.closed)
  const remaining = installments.reduce((sum, r) => sum + r.remaining, 0)
  const rule = open?.type === 'fixed' ? data.fixedRules.find((r) => r.id === open.id) : undefined
  const installment = open?.type === 'installment' ? installments.find((r) => r.installment.id === open.id) : undefined
  const fixedList = (rows: FixedRow[], label: string) => (
    <ul aria-label={label} className="m-0 flex list-none flex-col gap-3 p-0">
      {rows.map((r) => (
        <FixedItem key={r.key} data={data} row={r} today={today} onOpen={(id) => setOpen({ type: 'fixed', id })} />
      ))}
    </ul>
  )
  const installmentItem = (r: InstallmentRow) => (
    <InstallmentItem
      key={r.installment.id}
      data={data}
      row={r}
      onOpen={() => setOpen({ type: 'installment', id: r.installment.id })}
    />
  )
  const positive = Math.max(parts.fixed, 0) + Math.max(parts.installment, 0)

  return (
    <>
      <div data-testid="committed" className="flex flex-col gap-5 px-5 pt-3 pb-7">
        <h2 className="m-0 text-24 font-light">
          {monthLabel(month, today)}엔 숨만 쉬어도
          <br />
          <strong className="font-bold tabular-nums">{formatWon(total)}</strong> 나가요
        </h2>
        {positive > 0 && (
          <div aria-hidden="true" className="flex h-7 gap-0.5 overflow-hidden rounded-[10px]">
            {parts.fixed > 0 && <span className="bg-mark" style={{ flexGrow: parts.fixed }} />}
            {parts.installment > 0 && <span className="bg-bar" style={{ flexGrow: parts.installment }} />}
          </div>
        )}
        <dl className="m-0 flex flex-col gap-1.5 text-14 tabular-nums">
          {(
            [
              ['매달 고정', parts.fixed, 'bg-mark'],
              ['할부', parts.installment, 'bg-bar'],
            ] as const
          ).map(([label, amount, color]) => (
            <div key={label} className="flex flex-wrap items-center gap-x-2">
              <span aria-hidden="true" className={`size-3 rounded-[4px] ${color}`} />
              <dt className="text-sub">{label}</dt>
              <dd className="m-0 ml-auto font-medium">{formatWon(amount)}</dd>
            </div>
          ))}
        </dl>
      </div>

      <Band />
      <section aria-label="매달 고정" className="flex flex-col gap-4 px-5 py-7">
        <h2 className="m-0 text-20 font-bold">매달 고정</h2>
        {fixed.expense.length === 0 ? (
          <p className="m-0 text-14 text-mute">기록할 때 '매달 고정'을 켜면 여기에 모여요</p>
        ) : (
          fixedList(fixed.expense, '고정 지출')
        )}
        {fixed.saving.length > 0 && (
          <>
            <h3 className="m-0 mt-2 text-16 font-bold">매달 저축</h3>
            <p className="m-0 -mt-3 text-14 text-mute">위의 합계에는 넣지 않아요</p>
            {fixedList(fixed.saving, '고정 저축')}
          </>
        )}
      </section>

      <Band />
      <section aria-label="할부" className="flex flex-col gap-6 px-5 py-7">
        <div className="flex flex-col gap-0.5">
          <h2 className="m-0 text-20 font-bold">할부</h2>
          <p className="m-0 text-14 text-mute tabular-nums">
            {remaining > 0 ? `앞으로 ${formatWon(remaining)} 남았어요` : '남은 할부가 없어요'}
          </p>
        </div>
        {visible.map(installmentItem)}
        {closed.length > 0 && (
          <div className="flex flex-col gap-6">
            <button
              type="button"
              aria-expanded={showClosed}
              className={`flex min-h-11 items-center justify-center gap-1 rounded-cell text-14 text-mute ${focus}`}
              onClick={() => setShowClosed(!showClosed)}
            >
              끝난 할부 {closed.length}건
              {showClosed ? (
                <ChevronUp aria-hidden="true" size={18} strokeWidth={1.8} />
              ) : (
                <ChevronDown aria-hidden="true" size={18} strokeWidth={1.8} />
              )}
            </button>
            {showClosed && closed.map(installmentItem)}
          </div>
        )}
      </section>

      {rule && (
        <FixedSheet
          key={rule.id}
          data={data}
          rule={rule}
          today={today}
          onClose={() => setOpen(null)}
          onChanged={onChanged}
        />
      )}
      {installment && (
        <InstallmentSheet
          key={installment.installment.id}
          data={data}
          row={installment}
          today={today}
          onClose={() => setOpen(null)}
          onChanged={onChanged}
        />
      )}
    </>
  )
}

function FixedItem({
  data,
  row,
  today,
  onOpen,
}: {
  data: HomeData
  row: FixedRow
  today: string
  onOpen: (ruleId: string) => void
}) {
  const category = data.categories.find((c) => c.id === row.category)
  const saving = row.rule?.kind === 'saving'
  const month = monthOf(row.date)
  const day = `${Number(row.date.slice(8))}일`
  const when = month === monthOf(today) ? day : `${monthLabel(month, today)} ${day}`
  // 예정인 금액은 괄호로 쓴다(DESIGN.md).
  const planned = row.status === 'planned' || row.status === 'later' || row.status === 'skipped'
  const amount = `${row.estimated ? '약 ' : ''}${saving ? '+' : ''}${formatWon(row.amount)}`
  const status = {
    paid: saving ? '넣었어요' : '나갔어요',
    planned: '예정',
    check: '금액 확인',
    skipped: '이번 달 건너뜀',
    later: `${monthLabel(month, today)}부터`,
  }[row.status]
  const content = (
    <>
      <CategoryTile category={category} icon={saving ? 'trending-up' : utilityIcon(row.name)} />
      <span className="flex min-w-0 flex-1 flex-col text-left">
        <span className="font-medium break-words">{row.name}</span>
        <span className="text-14 text-mute">
          {when} · {paymentName(row.payment, data.cards)}
        </span>
      </span>
      <span className="flex flex-col items-end whitespace-nowrap tabular-nums">
        <span className={planned ? 'font-medium' : 'font-bold'}>{planned ? `(${amount})` : amount}</span>
        <span className={`text-14 ${row.status === 'check' ? 'font-bold text-warn' : 'text-mute'}`}>{status}</span>
      </span>
    </>
  )
  return (
    <li>
      {row.rule ? (
        <button type="button" className={`flex min-h-12 w-full items-center gap-3 rounded-cell ${focus}`} onClick={() => onOpen(row.rule!.id)}>
          {content}
        </button>
      ) : (
        <div className="flex min-h-12 items-center gap-3">{content}</div>
      )}
    </li>
  )
}

function InstallmentItem({
  data,
  row,
  onOpen,
}: {
  data: HomeData
  row: InstallmentRow
  onOpen: () => void
}) {
  const { installment: i, state } = row
  const category = data.categories.find((c) => c.id === i.category)
  const name = i.merchant || category?.name || '할부'
  const filled = state === 'paidOff' ? i.months : row.paid
  const note = {
    active: `${i.months - row.paid}회 남음`,
    done: '다 냈어요',
    paidOff: '한 번에 갚았어요',
    cancelled: '남은 할부 취소',
  }[state]
  return (
    <article aria-label={name}>
      <button type="button" className={`flex w-full flex-col gap-3 rounded-cell text-left ${focus}`} onClick={onOpen}>
        <span className="flex min-h-12 items-center gap-3">
          <CategoryTile category={category} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-medium break-words">{name}</span>
            <span className="text-14 text-mute">
              {shortMonth(row.startMonth)} ~ {shortMonth(row.endMonth)}
            </span>
          </span>
          <span className="flex flex-col items-end whitespace-nowrap tabular-nums">
            <span className={row.planned ? 'font-medium' : 'font-bold'}>
              {row.planned ? `(${formatWon(row.thisMonth)})` : formatWon(row.thisMonth)}
            </span>
            <span className="text-14 text-mute">{row.planned ? '이번 달 예정' : '이번 달'}</span>
          </span>
        </span>
        <span aria-hidden="true" className={`flex h-4 overflow-hidden rounded-full ${i.months > 18 ? 'gap-px' : 'gap-[3px]'}`}>
          {Array.from({ length: i.months }, (_, n) => (
            <span key={n} className={`flex-1 rounded-[2px] ${n < filled ? 'bg-mark' : 'bg-tint'}`} />
          ))}
        </span>
        <span className="flex flex-wrap justify-between gap-x-3 text-14 tabular-nums">
          <span className="font-bold text-link">
            {row.paid}/{i.months}회 냈어요
          </span>
          <span className="text-mute">{note}</span>
        </span>
      </button>
      <dl className="m-0 mt-3 flex flex-col gap-1.5 rounded-control bg-field px-4 py-3.5 tabular-nums">
        <Line label="전체 금액">{formatWon(i.total)}</Line>
        <Line label="남은 할부금" strong>
          {formatWon(row.remaining)}
        </Line>
      </dl>
    </article>
  )
}
