import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from 'lucide-react'
import { CategoryTile } from '@/components/CategoryTile'
import { TabBar } from '@/components/home/TabBar'
import { UndoToast } from '@/components/home/UndoToast'
import { Button } from '@/components/ui/button'
import { useHomeData } from '@/components/useHomeData'
import { undoEntry, type SavedEntry } from '@/db/entry'
import type { HomeData } from '@/db/home'
import { cellWon } from '@/lib/calendar'
import { categoryStyle } from '@/lib/categoryStyle'
import { addMonths, monthOf, previousMonth } from '@/lib/date'
import { monthLabel } from '@/lib/home'
import { formatWon } from '@/lib/money'
import {
  categoryChanges,
  frequentPlaces,
  hasSpending,
  patternSpending,
  patternTransactions,
  topWeek,
  weekdayAverages,
  weeklyTotals,
  type Change,
} from '@/lib/pattern'
import { Bars } from './Bars'
import { Categories } from './Categories'

/** 보고 있는 달(null이면 이번 달)과 "고정·할부 빼기" */
export interface PatternView {
  month: string | null
  exclude: boolean
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
const focus = 'focus-visible:outline-2 focus-visible:outline-link'
const iconButton = `grid size-11 shrink-0 place-items-center rounded-cell ${focus}`

/** 소비 패턴(기획서 4-8) */
export function PatternScreen({
  view,
  onView,
  onHome,
  onCalendar,
  onAdd,
  saved,
  onUndone,
}: {
  view: PatternView
  onView: (view: PatternView) => void
  onHome: () => void
  onCalendar: () => void
  onAdd: () => void
  saved: SavedEntry | null
  onUndone: () => void
}) {
  const { state, reload } = useHomeData()
  return (
    <div className="min-h-dvh bg-surface pb-[calc(env(safe-area-inset-bottom)+88px)]">
      <main className="mx-auto max-w-md pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
        {state.status === 'loading' && <p className="m-0 p-5 pt-7 text-mute">불러오는 중</p>}
        {state.status === 'error' && (
          <div className="p-5 pt-7" role="alert">
            <p className="m-0 mb-4 text-warn">기록을 불러오지 못했어요</p>
            <Button variant="secondary" onClick={reload}>
              다시 시도
            </Button>
          </div>
        )}
        {state.status === 'ready' && <Ready data={state.data} today={state.today} view={view} onView={onView} />}
      </main>
      {saved && (
        <UndoToast
          onUndo={async () => {
            await undoEntry(saved)
            onUndone()
            reload()
          }}
        />
      )}
      <TabBar current="pattern" onAdd={onAdd} onHome={onHome} onCalendar={onCalendar} />
    </div>
  )
}

const Band = () => <div aria-hidden="true" className="h-2.5 bg-ground" />

function Ready({
  data,
  today,
  view,
  onView,
}: {
  data: HomeData
  today: string
  view: PatternView
  onView: (view: PatternView) => void
}) {
  const month = view.month ?? monthOf(today)
  const label = monthLabel(month, today)
  const list = patternTransactions(data.transactions, view.exclude)
  const move = (count: number) => onView({ ...view, month: addMonths(month, count) })

  return (
    <>
      <div className="flex items-center px-2 pt-3">
        <button type="button" aria-label="지난달" className={iconButton} onClick={() => move(-1)}>
          <ChevronLeft aria-hidden="true" strokeWidth={1.8} />
        </button>
        <h1 className="m-0 text-18 font-bold">{label} 소비 패턴</h1>
        <button type="button" aria-label="다음 달" className={iconButton} onClick={() => move(1)}>
          <ChevronRight aria-hidden="true" strokeWidth={1.8} />
        </button>
      </div>

      {!hasSpending(data.transactions, month, today) ? (
        <p className="m-0 px-5 py-7 text-mute">
          {month === monthOf(today) ? '이번 달 기록이 아직 없어요' : `${label} 기록이 없어요`}
        </p>
      ) : (
        <>
          <div role="group" aria-label="고정·할부" className="mx-5 mt-3 flex flex-wrap gap-1 rounded-control bg-field p-1">
            {[
              { exclude: false, name: '전체' },
              { exclude: true, name: '고정·할부 빼기' },
            ].map(({ exclude, name }) => {
              const on = view.exclude === exclude
              const amount = patternSpending(data.transactions, month, today, exclude)
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={on}
                  className={`flex min-h-11 flex-auto flex-wrap items-center justify-center gap-x-1.5 rounded-cell px-3 ${focus} ${on ? 'bg-surface font-bold' : 'text-mute'}`}
                  onClick={() => onView({ ...view, exclude })}
                >
                  <span>{name}</span>
                  <span className="whitespace-nowrap tabular-nums" aria-hidden="true">
                    {cellWon(amount)}
                  </span>
                  <span className="sr-only">{formatWon(amount)}</span>
                </button>
              )
            })}
          </div>
          {hasSpending(list, month, today) ? (
            <>
              <Weekly list={list} month={month} today={today} />
              <Band />
              <Categories transactions={list} categories={data.categories} month={month} today={today} />
            </>
          ) : (
            <p className="m-0 px-5 py-7 text-mute">고정·할부를 빼면 기록이 없어요</p>
          )}
          <Weekdays data={data} month={month} today={today} />
          <Changes data={data} list={list} month={month} today={today} />
          <Places data={data} list={list} month={month} today={today} />
        </>
      )}
    </>
  )
}

type ListProps = { list: ReturnType<typeof patternTransactions>; month: string; today: string }

function Weekly({ list, month, today }: ListProps) {
  const weeks = weeklyTotals(list, month, today)
  const top = topWeek(weeks)
  return (
    <section aria-label="주별 지출" className="flex flex-col gap-6 px-5 py-7">
      <h2 className="m-0 text-24 font-light">
        {top ? (
          <>
            <strong className="font-bold">{top.number}주차</strong>에
            <br />
            가장 많이 썼어요
          </>
        ) : (
          '주별 지출'
        )}
      </h2>
      <Bars
        label="주별 금액"
        strong={top ? String(top.number) : null}
        bars={weeks.map((w) => {
          const range = w.from === w.to ? `${w.from}일` : `${w.from}~${w.to}일`
          return {
            key: String(w.number),
            amount: w.amount,
            label: `${w.number}주`,
            sub: w.current ? [range, '진행 중'] : [range],
            spoken: `${w.number}주, ${range}, ${formatWon(w.amount)}${w.current ? ', 진행 중' : ''}`,
          }
        })}
      />
    </section>
  )
}

function Weekdays({ data, month, today }: { data: HomeData; month: string; today: string }) {
  const { averages, days, top } = weekdayAverages(data.transactions, month, today)
  if (days === 0) return null
  const months = `${Number(addMonths(month, -2).slice(5))}~${Number(month.slice(5))}월`
  // 문장의 금액은 천 원 아래를 버린다.
  const about = top === null ? 0 : averages[top]! >= 1000 ? Math.floor(averages[top]! / 1000) * 1000 : averages[top]!
  return (
    <>
      <Band />
      <section aria-label="요일별 하루 평균" className="flex flex-col gap-6 px-5 py-7">
        <div className="flex flex-col gap-1">
          {top === null ? (
            <h2 className="m-0 text-20 font-bold">요일별 하루 평균</h2>
          ) : (
            <h2 className="m-0 text-24 font-light">
              <strong className="font-bold">{WEEKDAYS[top]}요일</strong>마다
              <br />
              {formatWon(about)}쯤 써요
            </h2>
          )}
          <span className="text-14 text-mute">{months} 하루 평균, 고정·할부 제외</span>
        </div>
        <Bars
          label="요일별 금액"
          strong={top === null ? null : String(top)}
          bars={averages.map((amount, i) => ({
            key: String(i),
            amount,
            label: WEEKDAYS[i]!,
            spoken: `${WEEKDAYS[i]}요일, ${formatWon(amount)}`,
          }))}
        />
      </section>
    </>
  )
}

function Changes({ data, list, month, today }: ListProps & { data: HomeData }) {
  const { up, down } = categoryChanges(list, month, today)
  if (!up && !down) return null
  const current = month === monthOf(today)
  const card = (change: Change) => {
    const category = data.categories.find((c) => c.id === change.id)
    const more = change.difference > 0
    const Arrow = more ? ArrowUp : ArrowDown
    return (
      <li key={change.id} className="flex flex-[1_0_40%] flex-col gap-2.5 rounded-control bg-field p-4">
        <CategoryTile category={category} />
        <span className="flex flex-col">
          <span className="text-14 text-sub">{categoryStyle(category).name}</span>
          <span className={`flex flex-wrap items-center text-18 font-bold tabular-nums ${more ? 'text-warn' : 'text-good'}`}>
            <Arrow aria-hidden="true" size={18} strokeWidth={1.8} />
            {formatWon(Math.abs(change.difference))}
          </span>
          <span className="text-14 text-sub">{more ? '늘었어요' : '줄었어요'}</span>
        </span>
      </li>
    )
  }
  return (
    <>
      <Band />
      <section aria-label="지난달과 비교" className="flex flex-col gap-4 px-5 py-7">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 className="m-0 text-20 font-bold">
            {current ? '지난달' : monthLabel(previousMonth(month), today)}과 비교
          </h2>
          {current && <span className="text-14 text-mute">{Number(today.slice(8))}일까지</span>}
        </div>
        <ul className="m-0 flex list-none flex-wrap gap-2.5 p-0">
          {up && card(up)}
          {down && card(down)}
        </ul>
      </section>
    </>
  )
}

function Places({ data, list, month, today }: ListProps & { data: HomeData }) {
  const places = frequentPlaces(list, month, today)
  if (places.length === 0) return null
  return (
    <>
      <Band />
      <section aria-label="자주 쓴 곳" className="flex flex-col gap-4 px-5 py-7">
        <h2 className="m-0 text-20 font-bold">자주 쓴 곳</h2>
        <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
          {places.map((p, i) => (
            <li key={p.name} className="flex min-h-12 items-center gap-3">
              <span className={`w-5 text-18 font-bold ${i === 0 ? 'text-link' : 'text-mute'}`}>{i + 1}</span>
              <CategoryTile category={data.categories.find((c) => c.id === p.category)} />
              <span className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-3">
                <span className="flex min-w-0 flex-[1_0_auto] flex-col">
                  <span className="max-w-full font-medium break-all">{p.name}</span>
                  <span className="text-14 text-mute">{p.count}번</span>
                </span>
                <span className="font-bold whitespace-nowrap tabular-nums">{formatWon(p.amount)}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}
