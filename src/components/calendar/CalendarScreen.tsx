import { ChevronLeft, ChevronRight } from 'lucide-react'
import { CategoryTile, utilityIcon } from '@/components/CategoryTile'
import { TabBar } from '@/components/home/TabBar'
import { UndoToast } from '@/components/home/UndoToast'
import { Button } from '@/components/ui/button'
import { useHomeData } from '@/components/useHomeData'
import { undoEntry, type SavedEntry } from '@/db/entry'
import type { HomeData } from '@/db/home'
import { calendarDays, calendarWeeks, cellWon, type CalendarDay } from '@/lib/calendar'
import { categoryStyle } from '@/lib/categoryStyle'
import { addMonths, monthOf, weekdayOf } from '@/lib/date'
import { monthLabel, paymentName } from '@/lib/home'
import { formatWon } from '@/lib/money'
import { monthSaving, monthSpending } from '@/lib/summary'
import type { Transaction } from '@/lib/transaction'

/** 보고 있는 달과 고른 날. null이면 이번 달, 오늘 */
export interface CalendarView {
  month: string | null
  day: string | null
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
const focus = 'focus-visible:outline-2 focus-visible:outline-link'
const iconButton = `grid size-11 shrink-0 place-items-center rounded-cell ${focus}`

/** 캘린더(기획서 4-7) */
export function CalendarScreen({
  view,
  onView,
  onHome,
  onPattern,
  onAdd,
  saved,
  onUndone,
}: {
  view: CalendarView
  onView: (view: CalendarView) => void
  onHome: () => void
  onPattern: () => void
  onAdd: (date?: string) => void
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
        {state.status === 'ready' && (
          <Ready data={state.data} today={state.today} view={view} onView={onView} onAdd={onAdd} />
        )}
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
      <TabBar current="calendar" onAdd={() => onAdd()} onHome={onHome} onPattern={onPattern} />
    </div>
  )
}

function Ready({
  data,
  today,
  view,
  onView,
  onAdd,
}: {
  data: HomeData
  today: string
  view: CalendarView
  onView: (view: CalendarView) => void
  onAdd: (date: string) => void
}) {
  const month = view.month ?? monthOf(today)
  const picked = view.day ?? (month === monthOf(today) ? today : null)
  const days = calendarDays(data, month, today)
  const spending = monthSpending(data.transactions, month, today).amount
  const saving = monthSaving(data.transactions, month, today).amount
  const move = (count: number) => onView({ month: addMonths(month, count), day: null })
  const selected = picked ? days.get(picked) : undefined

  return (
    <>
      <div className="flex items-center px-2 pt-3">
        <button type="button" aria-label="지난달" className={iconButton} onClick={() => move(-1)}>
          <ChevronLeft aria-hidden="true" strokeWidth={1.8} />
        </button>
        <h1 className="m-0 text-18 font-bold">
          {month.slice(0, 4)}년 {Number(month.slice(5))}월
        </h1>
        <button type="button" aria-label="다음 달" className={iconButton} onClick={() => move(1)}>
          <ChevronRight aria-hidden="true" strokeWidth={1.8} />
        </button>
      </div>

      <dl data-testid="totals" className="m-0 flex flex-wrap gap-2 px-4 pt-2 pb-4">
        <Total label="지출" value={formatWon(spending)} box="bg-tint" dot="bg-mark" />
        <Total label="저축" value={`${saving > 0 ? '+' : ''}${formatWon(saving)}`} box="bg-goodtint" dot="bg-goodbar" />
      </dl>

      <div aria-hidden="true" className="grid grid-cols-7 px-3 pb-2 text-center text-14 text-sub">
        {WEEKDAYS.map((name, i) => (
          <span key={name} className={i === 0 ? 'text-warn' : ''}>
            {name}
          </span>
        ))}
      </div>
      <div data-testid="grid" className="px-3">
        {calendarWeeks(month).map((week, i) => (
          <div key={i} className="grid grid-cols-7 border-t border-line py-[4px]">
            {week.map((date, weekday) =>
              date ? (
                <Cell
                  key={date}
                  day={days.get(date)!}
                  today={today}
                  selected={date === picked}
                  onClick={() => onView({ month: view.month, day: date })}
                />
              ) : (
                <span key={weekday} />
              ),
            )}
          </div>
        ))}
      </div>
      <ul aria-label="표시 설명" className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 px-5 pt-2 pb-5 text-14 text-sub">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3.5 rounded-[4px] bg-heavy" />
          많이 쓴 날
        </li>
        <li>
          <span className="font-bold text-good">+</span> 저축
        </li>
        <li>( ) 나갈 예정</li>
      </ul>

      <div aria-hidden="true" className="h-2.5 bg-ground" />
      {selected ? (
        <Detail data={data} day={selected} today={today} onAdd={onAdd} />
      ) : (
        <p className="m-0 px-5 py-7 text-14 text-mute">날짜를 누르면 그날 내역이 보여요</p>
      )}
    </>
  )
}

function Total({ label, value, box, dot }: { label: string; value: string; box: string; dot: string }) {
  return (
    <div className={`flex flex-1 flex-col rounded-control px-3.5 py-2.5 ${box}`}>
      <dt className="flex items-center gap-1.5 text-14 text-sub">
        <span aria-hidden="true" className={`size-2 rounded-[4px] ${dot}`} />
        {label}
      </dt>
      <dd className="m-0 text-20 font-bold whitespace-nowrap tabular-nums">{value}</dd>
    </div>
  )
}

/** 칸이 넓으면 원 단위, 좁거나 100만 이상이면 줄여 쓴다. */
function CellAmount({ amount, planned }: { amount: number; planned?: boolean }) {
  const short = cellWon(amount)
  const full = Math.abs(amount) < (planned ? 100_000 : 1_000_000) ? amount.toLocaleString('ko-KR') : short
  const wrap = (text: string) => (planned ? `(${text})` : text)
  return (
    <>
      <span className="@min-[3rem]:hidden">{wrap(short)}</span>
      <span className="hidden @min-[3rem]:inline">{wrap(full)}</span>
    </>
  )
}

function Cell({
  day,
  today,
  selected,
  onClick,
}: {
  day: CalendarDay
  today: string
  selected: boolean
  onClick: () => void
}) {
  const { date, spent, saving, planned, heavy } = day
  const number = Number(date.slice(8))
  const isToday = date === today
  const label = [
    `${number}일`,
    isToday && '오늘',
    spent !== null && `지출 ${formatWon(spent)}`,
    planned !== null && `나갈 예정 ${formatWon(planned)}`,
    spent === null && planned === null && '지출 없음',
    heavy && '많이 쓴 날',
    saving !== null && `저축 ${formatWon(saving)}`,
  ]
    .filter(Boolean)
    .join(', ')
  const tone = selected
    ? 'bg-navy text-white'
    : `${heavy ? 'bg-heavy' : ''} ${isToday ? 'text-link' : date > today ? 'text-mute' : 'text-ink'}`
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      aria-current={isToday ? 'date' : undefined}
      className={`@container flex min-h-16 min-w-0 flex-col items-center rounded-cell pt-1 text-12 whitespace-nowrap tabular-nums ${focus} ${tone}`}
      onClick={onClick}
    >
      <span className={`text-16 ${isToday || heavy ? 'font-bold' : 'font-medium'}`}>{number}</span>
      {spent !== null && (
        <span className={heavy ? 'font-bold' : ''}>
          <CellAmount amount={spent} />
        </span>
      )}
      {planned !== null && (
        <span>
          <CellAmount amount={planned} planned />
        </span>
      )}
      {saving !== null && (
        <span className={`font-bold ${selected ? '' : 'text-good'}`}>
          {saving > 0 ? '+' : ''}
          {cellWon(saving)}
        </span>
      )}
    </button>
  )
}

function Detail({
  data,
  day,
  today,
  onAdd,
}: {
  data: HomeData
  day: CalendarDay
  today: string
  onAdd: (date: string) => void
}) {
  const { date, spent, saving, planned, heavy, records, upcoming } = day
  const title = `${Number(date.slice(8))}일 ${WEEKDAYS[weekdayOf(date)]}요일`
  const [amount, after] =
    spent !== null
      ? [formatWon(spent), '썼어요']
      : planned !== null
        ? [formatWon(planned), '나갈 예정이에요']
        : saving !== null
          ? [formatWon(saving), '저축했어요']
          : ['', date > today ? '아직 기록이 없어요' : '기록이 없어요']
  const empty = records.length === 0 && upcoming.length === 0

  return (
    <section aria-label="그날 내역" className="flex flex-col gap-4 px-5 py-7">
      <div className="flex flex-col gap-1">
        <h2 className="m-0 text-24 font-light">
          {date.slice(0, 7) === today.slice(0, 7) ? '' : `${monthLabel(monthOf(date), today)} `}
          {title}
          <br />
          {amount && <strong className="font-bold tabular-nums">{amount}</strong>} {after}
        </h2>
        {heavy && <span className="text-14 text-warn">보통 하루 {formatWon(heavy.usual)}보다 많이 쓴 날이에요</span>}
      </div>
      {!empty && (
        <ul aria-label="그날 기록" className="m-0 flex list-none flex-col gap-2 p-0">
          {records.map((t) => (
            <Record key={t.id} data={data} t={t} />
          ))}
          {upcoming.map((t) => (
            <Record key={t.id} data={data} t={t} planned />
          ))}
        </ul>
      )}
      {empty && date <= today && (
        <Button variant="secondary" onClick={() => onAdd(date)}>
          이 날짜로 기록하기
        </Button>
      )}
    </section>
  )
}

function Record({ data, t, planned }: { data: HomeData; t: Transaction; planned?: boolean }) {
  const saving = t.kind === 'saving'
  const category = data.categories.find((c) => c.id === t.category)
  const kind = saving ? '저축' : categoryStyle(category).name
  const amount = `${planned && t.needsCheck ? '약 ' : ''}${saving && t.amount > 0 ? '+' : ''}${formatWon(t.amount)}`
  return (
    <li className="flex min-h-12 items-center gap-3">
      <CategoryTile category={category} icon={saving ? 'trending-up' : t.source === 'fixed' ? utilityIcon(t.merchant) : undefined} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium break-words">{t.merchant || kind}</span>
        <span className="text-14 text-mute">
          {kind} · {paymentName(t.payment, data.cards)}
          {planned && ' · 예정'}
        </span>
      </span>
      <span className={`whitespace-nowrap tabular-nums ${planned ? 'font-medium' : 'font-bold'} ${saving ? 'text-good' : ''}`}>
        {planned ? `(${amount})` : amount}
      </span>
    </li>
  )
}
