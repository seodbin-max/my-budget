import { useState } from 'react'
import { Home } from '@/components/home/Home'
import { SettingsScreen } from '@/components/SettingsScreen'

export default function App() {
  const [settings, setSettings] = useState(false)
  // 설정에 다녀와도 보던 달이 유지된다.
  const [month, setMonth] = useState<string | null>(null)

  function open(next: boolean) {
    setSettings(next)
    window.scrollTo(0, 0)
  }

  return settings ? (
    <SettingsScreen onBack={() => open(false)} />
  ) : (
    <Home month={month} onMonth={setMonth} onSettings={() => open(true)} />
  )
}
