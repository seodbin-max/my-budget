import { useEffect, useState } from 'react'
import { EntryScreen } from '@/components/entry/EntryScreen'
import { Home } from '@/components/home/Home'
import { SettingsScreen } from '@/components/SettingsScreen'
import type { SavedEntry } from '@/db/entry'

/** 저장 뒤 "되돌리기"가 보이는 시간 */
const UNDO_MS = 5000

export default function App() {
  const [screen, setScreen] = useState<'home' | 'settings' | 'entry'>('home')
  // 설정에 다녀와도 보던 달이 유지된다.
  const [month, setMonth] = useState<string | null>(null)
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
  if (screen === 'entry') {
    return (
      <EntryScreen
        onClose={() => open('home')}
        onSaved={(entry) => {
          setSaved(entry)
          setMonth(null)
          open('home')
        }}
      />
    )
  }
  return (
    <Home
      month={month}
      onMonth={setMonth}
      onSettings={() => open('settings')}
      onAdd={() => {
        setSaved(null)
        open('entry')
      }}
      saved={saved}
      onUndone={() => setSaved(null)}
    />
  )
}
