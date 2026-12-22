import { useEffect, useState } from 'react'
import { CalendarScreen, type CalendarView } from '@/components/calendar/CalendarScreen'
import { EntryScreen } from '@/components/entry/EntryScreen'
import { Home } from '@/components/home/Home'
import { PlansScreen } from '@/components/plans/PlansScreen'
import { SettingsScreen } from '@/components/SettingsScreen'
import type { SavedEntry } from '@/db/entry'

/** 저장 뒤 "되돌리기"가 보이는 시간 */
const UNDO_MS = 5000

export default function App() {
  const [screen, setScreen] = useState<'home' | 'settings' | 'entry' | 'plans' | 'calendar'>('home')
  // 설정에 다녀와도 보던 달이 유지된다.
  const [month, setMonth] = useState<string | null>(null)
  const [view, setView] = useState<CalendarView>({ month: null, day: null })
  // 캘린더에서 연 입력은 끝나면 캘린더로 돌아온다.
  const [entry, setEntry] = useState<{ from: 'home' | 'calendar'; date?: string }>({ from: 'home' })
  const [saved, setSaved] = useState<SavedEntry | null>(null)

  useEffect(() => {
    if (!saved) return
    const timer = setTimeout(() => setSaved(null), UNDO_MS)
    return () => clearTimeout(timer)
  }, [saved])

  function open(next: typeof screen) {
    setScreen(next)
    window.scrollTo(0, 0)
  }

  if (screen === 'settings') return <SettingsScreen onBack={() => open('home')} />
  const add = (from: 'home' | 'calendar' = 'home', date?: string) => {
    setSaved(null)
    setEntry({ from, date })
    open('entry')
  }
  const calendar = (next: CalendarView = { month: null, day: null }) => {
    setView(next)
    open('calendar')
  }

  if (screen === 'plans') {
    return <PlansScreen onBack={() => open('home')} onAdd={() => add()} onCalendar={() => calendar()} />
  }
  if (screen === 'calendar') {
    return (
      <CalendarScreen
        view={view}
        onView={setView}
        onHome={() => open('home')}
        onAdd={(date) => add('calendar', date)}
        saved={saved}
        onUndone={() => setSaved(null)}
      />
    )
  }
  if (screen === 'entry') {
    return (
      <EntryScreen
        date={entry.date}
        onClose={() => open(entry.from)}
        onSaved={(result) => {
          setSaved(result)
          if (entry.from === 'home') setMonth(null)
          open(entry.from)
        }}
      />
    )
  }
  return (
    <Home
      month={month}
      onMonth={setMonth}
      onSettings={() => open('settings')}
      onPlans={() => open('plans')}
      onCalendar={() => calendar()}
      onDay={(date) => calendar({ month: date.slice(0, 7), day: date })}
      onAdd={() => add()}
      saved={saved}
      onUndone={() => setSaved(null)}
    />
  )
}
