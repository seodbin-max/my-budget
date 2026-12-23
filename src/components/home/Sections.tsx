import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { CardPicture } from '@/components/cards/CardPicture'
import { PerfBar, shortStatus } from '@/components/cards/parts'
import { CategoryTile, utilityIcon } from '@/components/CategoryTile'
import type { HomeData } from '@/db/home'
import { categoryStyle } from '@/lib/categoryStyle'
import { categoryHighlights, monthLabel, nextCharge, paymentName, weekDays } from '@/lib/home'
import { compactWon, formatWon } from '@/lib/money'
import { monthOf } from '@/lib/date'
import { activePerformances } from '@/lib/performance'

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

function Card({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="mx-4 flex flex-col gap-4 rounded-card bg-surface p-5">
      {children}
    </section>
  )
}

function Row({ tile, name, detail, amount }: { tile: ReactNode; name: string; detail: string; amount: string }) {
  return (
    <li className="flex min-h-12 items-center gap-3">
      {tile}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium break-words">{name}</span>
        <span className="text-14 text-mute">{detail}</span>
      </span>
      <span className="text-right font-bold whitespace-nowrap tabular-nums">{amount}</span>
    </li>
  )
}

export function ThisWeek({ data, today, onDay }: { data: HomeData; today: string; onDay: (date: string) => void }) {
  const byId = new Map(data.categories.map((c) => [c.id, c]))
  const list = data.transactions.filter((t) => t.kind === 'expense' && t.date === today)
  return (
    <Card label="이번 주">
      <h2 className="m-0 text-20 font-bold">이번 주</h2>
      {/* 누르는 너비가 44px이 되게 카드 여백을 조금 쓴다. */}
      <ol className="-mx-2 my-0 grid list-none grid-cols-7 p-0 text-12">
        {weekDays(data.transactions, today).map(({ date, amount }, weekday) => {
          const isToday = date === today
          return (
            <li key={date} aria-current={isToday ? 'date' : undefined} className="flex min-w-0">
              <button
                type="button"
                className={`flex min-w-0 flex-1 flex-col items-center rounded-control py-2 focus-visible:outline-2 focus-visible:outline-link ${isToday ? 'bg-navy text-onnavy' : 'text-mute'}`}
                onClick={() => onDay(date)}
              >
                <span>{WEEKDAYS[weekday]}</span>
                <span
                  className={`text-16 ${isToday ? 'font-bold text-white' : date > today ? 'font-medium' : 'font-medium text-ink'}`}
                >
                  {Number(date.slice(8))}
                </span>
                <span className="min-h-4 tabular-nums">{amount === null ? '' : compactWon(amount)}</span>
              </button>
            </li>
          )
        })}
      </ol>
      {list.length === 0 ? (
        <p className="m-0 text-14 text-mute">오늘은 아직 기록이 없어요</p>
      ) : (
        <ul aria-label="오늘 내역" className="m-0 flex list-none flex-col gap-2 p-0">
          {list.map((t) => (
            <Row
              key={t.id}
              tile={<CategoryTile category={byId.get(t.category)} />}
              name={t.merchant || categoryStyle(byId.get(t.category)).name}
              detail={`${categoryStyle(byId.get(t.category)).name} · ${paymentName(t.payment, data.cards)}`}
              amount={formatWon(t.amount)}
            />
          ))}
        </ul>
      )}
    </Card>
  )
}

export function WhereSpent({ data, month, today }: { data: HomeData; month: string; today: string }) {
  const highlights = categoryHighlights(data.transactions, data.categories, month, today)
  if (!highlights) return null
  return (
    <Card label="어디에 썼나요">
      {/* 분류별 소비(전체)는 T08-6에서 */}
      <h2 className="m-0 text-24 font-light">
        <strong className="font-bold text-link">{categoryStyle(highlights.top.category).name}</strong>에
        <br />
        가장 많이 썼어요
      </h2>
      <div className="@container">
        <ul className="m-0 grid list-none grid-cols-2 gap-x-1.5 gap-y-4 p-0 @min-[18rem]:grid-cols-4">
          {highlights.tiles.map((c) => (
            <li key={c.id} className="flex min-w-0 flex-col items-center gap-1.5">
              <CategoryTile category={c.category} size={52} />
              <span className="flex max-w-full flex-col items-center">
                <span className="max-w-full truncate text-12 text-sub">{categoryStyle(c.category).name}</span>
                <span className="text-14 font-bold tabular-nums">{c.amount.toLocaleString('ko-KR')}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}

export function Committed({
  data,
  committed,
  month,
  today,
  onOpen,
}: {
  data: HomeData
  committed: number
  month: string
  today: string
  onOpen: () => void
}) {
  const current = month === monthOf(today)
  const next = current ? nextCharge(data, today) : null
  // 이번 달 몫이 없어도 할부·고정이 있으면 화면을 열 수 있어야 한다.
  if (committed === 0 && !next && data.installments.length === 0 && data.fixedRules.length === 0) return null
  const category = data.categories.find((c) => c.id === next?.charge.category)
  const name = next?.charge.merchant ?? ''
  return (
    <Card label="숨만 쉬어도 나가는 돈">
      <h2 className="m-0 text-24 font-light">
        {current ? '' : `${monthLabel(month, today)}엔 `}숨만 쉬어도
        <br />
        <strong className="font-bold tabular-nums">{formatWon(committed)}</strong>{' '}
        {month < monthOf(today) ? '나갔어요' : '나가요'}
      </h2>
      {next && (
        <ul aria-label="다음에 나갈 돈" className="m-0 list-none p-0">
          <Row
            tile={
              <CategoryTile
                category={category}
                icon={utilityIcon(name)}
              />
            }
            name={name}
            detail={`${next.days}일 뒤 · ${paymentName(next.charge.payment, data.cards)}`}
            amount={`${next.charge.needsCheck ? '약 ' : ''}${formatWon(next.charge.amount)}`}
          />
        </ul>
      )}
      <button
        type="button"
        aria-label="할부·고정 펼치기"
        className="-mb-2 flex min-h-11 items-center justify-center gap-1 rounded-cell text-14 text-mute focus-visible:outline-2 focus-visible:outline-link"
        onClick={onOpen}
      >
        펼치기
        <ChevronRight aria-hidden="true" size={18} strokeWidth={1.8} />
      </button>
    </Card>
  )
}

/** 카드마다 막대와 남은 금액. 지금 기간의 이야기라 이번 달에만 보인다. */
export function CardPerformances({ data, today, onOpen }: { data: HomeData; today: string; onOpen: () => void }) {
  const list = activePerformances(data, today)
  if (list.length === 0) return null
  return (
    <Card label="카드 실적">
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-20 font-bold">카드 실적</h2>
        <button
          type="button"
          aria-label="카드 실적 자세히"
          className="-my-2 flex min-h-11 items-center gap-1 rounded-cell text-14 whitespace-nowrap text-mute focus-visible:outline-2 focus-visible:outline-link"
          onClick={onOpen}
        >
          자세히
          <ChevronRight aria-hidden="true" size={18} strokeWidth={1.8} />
        </button>
      </div>
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {list.map((p) => (
          <li key={p.card.id} className="flex items-center gap-3.5">
            <CardPicture color={p.card.color} />
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="flex flex-wrap justify-between gap-x-3 text-14 tabular-nums">
                <span className="font-medium break-words">{p.card.name}</span>
                <span className={`ml-auto font-bold ${p.status?.done ? 'text-good' : ''}`}>{shortStatus(p)}</span>
              </span>
              {p.status && <PerfBar percent={p.status.percent} done={p.status.done} />}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
