import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { BudgetSheet } from '@/components/budget/BudgetSheet'
import { undoEntry, type SavedEntry } from '@/db/entry'
import { loadHomeData, type HomeData } from '@/db/home'
import { monthOf, toKoreaDate } from '@/lib/date'
import { monthNumbers } from '@/lib/monthly'
import { LivingBudgetBar } from './LivingBudgetBar'
import { Committed, ThisWeek, WhereSpent } from './Sections'
import { Spending, TopBar } from './Summary'
import { TabBar } from './TabBar'
import { UndoToast } from './UndoToast'

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: HomeData; today: string }

/** 열 때와 다시 돌아올 때 읽는다. 그사이 날짜가 바뀌었으면 고정·할부도 채워진다. */
function useHomeData() {
  const [state, setState] = useState<State>({ status: 'loading' })
  const reload = useCallback(() => {
    const today = toKoreaDate(new Date())
    loadHomeData(today).then(
      (data) => setState({ status: 'ready', data, today }),
      () => setState({ status: 'error' }),
    )
  }, [])

  useEffect(() => {
    reload()
    const onVisible = () => document.visibilityState === 'visible' && reload()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload])

  return { state, reload }
}

export function Home({
  month: picked,
  onMonth,
  onSettings,
  onAdd,
  saved,
  onUndone,
}: {
  /** 고른 달. null이면 이번 달을 따라간다. */
  month: string | null
  onMonth: (month: string | null) => void
  onSettings: () => void
  onAdd: () => void
  /** 방금 저장해서 되돌릴 수 있는 것 */
  saved: SavedEntry | null
  onUndone: () => void
}) {
  const { state, reload } = useHomeData()

  return (
    <div className="min-h-dvh bg-ground pb-[calc(env(safe-area-inset-bottom)+88px)]">
      <main className="mx-auto max-w-md">
        {state.status === 'loading' && <p className="m-0 p-5 pt-[calc(env(safe-area-inset-top)+28px)] text-mute">불러오는 중</p>}
        {state.status === 'error' && (
          <div className="p-5 pt-[calc(env(safe-area-inset-top)+28px)]" role="alert">
            <p className="m-0 mb-4 text-warn">기록을 불러오지 못했어요</p>
            <Button variant="secondary" onClick={reload}>
              다시 시도
            </Button>
          </div>
        )}
        {state.status === 'ready' && (
          <Ready
            data={state.data}
            today={state.today}
            month={picked ?? monthOf(state.today)}
            onMonth={(next) => onMonth(next === monthOf(state.today) ? null : next)}
            onSettings={onSettings}
            onChanged={reload}
          />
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
      <TabBar onAdd={onAdd} />
    </div>
  )
}

function Ready({
  data,
  today,
  month,
  onMonth,
  onSettings,
  onChanged,
}: {
  data: HomeData
  today: string
  month: string
  onMonth: (month: string) => void
  onSettings: () => void
  /** 저장한 것이 바뀌어 다시 읽어야 한다 */
  onChanged: () => void
}) {
  const [budgetOpen, setBudgetOpen] = useState(false)
  const numbers = monthNumbers(data, month, today)
  return (
    <>
      <header className="bg-surface pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-6 pl-[env(safe-area-inset-left)]">
        <TopBar month={month} today={today} onMonth={onMonth} onSettings={onSettings} />
        <div className="flex flex-col gap-5 px-5 pt-3">
          <Spending transactions={data.transactions} amount={numbers.spending} month={month} today={today} />
          <LivingBudgetBar
            livingBudget={numbers.livingBudget}
            month={month}
            today={today}
            onBudget={() => setBudgetOpen(true)}
          />
        </div>
      </header>
      <div className="flex flex-col gap-3 py-3">
        {month === monthOf(today) && <ThisWeek data={data} today={today} />}
        <WhereSpent data={data} month={month} today={today} />
        <Committed data={data} committed={numbers.committed} month={month} today={today} />
      </div>
      {budgetOpen && (
        <BudgetSheet
          key={month}
          data={data}
          month={month}
          today={today}
          onClose={() => setBudgetOpen(false)}
          onSaved={() => {
            setBudgetOpen(false)
            onChanged()
          }}
        />
      )}
    </>
  )
}
