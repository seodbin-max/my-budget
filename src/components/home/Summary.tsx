import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search, Settings } from 'lucide-react'
import { addMonths, monthOf } from '@/lib/date'
import { comparisonLine, monthLabel } from '@/lib/home'
import { formatWon } from '@/lib/money'
import type { Transaction } from '@/lib/transaction'
import { useRolling } from './useRolling'

const iconButton = 'grid size-11 shrink-0 place-items-center rounded-cell focus-visible:outline-2 focus-visible:outline-link'

export function TopBar({
  month,
  today,
  onMonth,
  onSettings,
}: {
  month: string
  today: string
  onMonth: (month: string) => void
  onSettings: () => void
}) {
  return (
    <div className="flex items-center px-2 pt-3">
      <button type="button" aria-label="지난달" className={iconButton} onClick={() => onMonth(addMonths(month, -1))}>
        <ChevronLeft aria-hidden="true" strokeWidth={1.8} />
      </button>
      <h1 className="m-0 text-18 font-bold">{monthLabel(month, today)}</h1>
      <button type="button" aria-label="다음 달" className={iconButton} onClick={() => onMonth(addMonths(month, 1))}>
        <ChevronRight aria-hidden="true" strokeWidth={1.8} />
      </button>
      {/* 검색은 T11에서 연다. */}
      <button type="button" aria-label="내역 검색" className={`${iconButton} ml-auto text-off`} disabled>
        <Search aria-hidden="true" strokeWidth={1.8} />
      </button>
      <button type="button" aria-label="설정" className={iconButton} onClick={onSettings}>
        <Settings aria-hidden="true" strokeWidth={1.8} />
      </button>
    </div>
  )
}

export function Spending({
  transactions,
  amount,
  month,
  today,
}: {
  transactions: readonly Transaction[]
  amount: number
  month: string
  today: string
}) {
  const shown = useRolling(amount)
  const thisMonth = monthOf(today)
  const label = monthLabel(month, today)
  const lead = month === thisMonth ? '이번 달 지금까지' : month < thisMonth ? `${label} 한 달 동안` : `${label}은 아직`
  const line = comparisonLine(transactions, month, today)
  // 억 단위는 40px로는 375 폭에 들어가지 않는다.
  const size = Math.abs(amount) >= 100_000_000 ? 'text-32' : 'text-40'

  return (
    <div data-testid="spending">
      <p className="m-0 text-24 font-light">{lead}</p>
      <p className="m-0 flex flex-wrap items-baseline gap-x-1.5 text-24 font-light">
        {/* 화면 읽기에는 굴러가는 숫자 대신 마지막 값을 읽힌다. */}
        <span className="sr-only">{formatWon(amount)}</span>
        <strong aria-hidden="true" className={`${size} font-bold whitespace-nowrap tabular-nums`}>
          {formatWon(shown)}
        </strong>
        <span>썼어요</span>
      </p>
      {line && (
        <p className="m-0 mt-1 flex flex-wrap items-center gap-1 text-14 text-sub">
          {line.difference === 0 ? (
            `${line.lead}와 똑같이 썼어요`
          ) : (
            <>
              {line.lead}보다
              <strong className={`flex items-center font-bold ${line.difference < 0 ? 'text-good' : 'text-warn'}`}>
                {line.difference < 0 ? (
                  <ArrowDown aria-hidden="true" size={14} strokeWidth={1.8} />
                ) : (
                  <ArrowUp aria-hidden="true" size={14} strokeWidth={1.8} />
                )}
                {formatWon(Math.abs(line.difference))} {line.difference < 0 ? '적어요' : '많아요'}
              </strong>
            </>
          )}
        </p>
      )}
    </div>
  )
}
