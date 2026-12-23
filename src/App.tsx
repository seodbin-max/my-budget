import { useEffect, useState } from 'react'
import { CardsScreen } from '@/components/cards/CardsScreen'
import { CalendarScreen, type CalendarView } from '@/components/calendar/CalendarScreen'
import { EntryScreen } from '@/components/entry/EntryScreen'
import { Home } from '@/components/home/Home'
import { PatternScreen, type PatternView } from '@/components/pattern/PatternScreen'
import { PlansScreen } from '@/components/plans/PlansScreen'
import { SettingsScreen } from '@/components/SettingsScreen'
import type { SavedEntry } from '@/db/entry'

/** 저장 뒤 "되돌리기"가 보이는 시간 */
const UNDO_MS = 5000

export default function App() {
  const [screen, setScreen] = useState<'home' | 'settings' | 'entry' | 'plans' | 'calendar' | 'pattern' | 'cards'>('home')
  // 설정에 다녀와도 보던 달이 유지된다.
  const [month, setMonth] = useState<string | null>(null)
  const [view, setView] = useState<CalendarView>({ month: null, day: null })
  const [pattern, setPattern] = useState<PatternView>({ month: null, exclude: false })
  // 캘린더나 소비 패턴에서 연 입력은 끝나면 그 화면으로 돌아온다.
  const [entry, setEntry] = useState<{ from: 'home' | 'calendar' | 'pattern'; date?: string }>({ from: 'home' })
  const [saved, setSaved] = useState<SavedEntry | null>(null)
  // 카드 실적은 홈과 설정에서 연다. 뒤로 가면 온 곳으로.
  const [cardsFrom, setCardsFrom] = useState<'home' | 'settings'>('home')

  useEffect(() => {
    if (!saved) return
    const timer = setTimeout(() => setSaved(null), UNDO_MS)
    return () => clearTimeout(timer)
  }, [saved])

  function open(next: typeof screen) {
    setScreen(next)
    window.scrollTo(0, 0)
  }

  const openCards = (from: 'home' | 'settings') => {
    setCardsFrom(from)
    open('cards')
  }

  if (screen === 'settings') return <SettingsScreen onBack={() => open('home')} onCards={() => openCards('settings')} />
  const add = (from: 'home' | 'calendar' | 'pattern' = 'home', date?: string) => {
    setSaved(null)
    setEntry({ from, date })
    open('entry')
  }
  const calendar = (next: CalendarView = { month: null, day: null }) => {
    setView(next)
    open('calendar')
  }

  const openPattern = () => {
    setPattern({ month: null, exclude: false })
    open('pattern')
  }

  if (screen === 'cards') {
    return (
      <CardsScreen
        onBack={() => open(cardsFrom)}
        onHome={() => open('home')}
        onAdd={() => add()}
        onCalendar={() => calendar()}
        onPattern={openPattern}
      />
    )
  }
  if (screen === 'plans') {
    return (
      <PlansScreen
        onBack={() => open('home')}
        onAdd={() => add()}
        onCalendar={() => calendar()}
        onPattern={openPattern}
      />
    )
  }
  if (screen === 'pattern') {
    return (
      <PatternScreen
        view={pattern}
        onView={setPattern}
        onHome={() => open('home')}
        onCalendar={() => calendar()}
        onAdd={() => add('pattern')}
        saved={saved}
        onUndone={() => setSaved(null)}
      />
    )
  }
  if (screen === 'calendar') {
    return (
      <CalendarScreen
        view={view}
        onView={setView}
        onHome={() => open('home')}
        onPattern={openPattern}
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
      onPattern={openPattern}
      onCards={() => openCards('home')}
      onDay={(date) => calendar({ month: date.slice(0, 7), day: date })}
      onAdd={() => add()}
      saved={saved}
      onUndone={() => setSaved(null)}
    />
  )
}
