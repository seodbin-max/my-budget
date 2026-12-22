import { useEffect, useState, type FormEvent } from 'react'
import { BackupSection } from '@/components/BackupSection'
import { Button } from '@/components/ui/button'
import { loadTestNumber, saveTestNumber } from '@/db/testStore'
import { formatWon, parseWon } from '@/lib/money'

type Saved =
  | { state: 'loading' }
  | { state: 'error' }
  | { state: 'ready'; value: number | null }

/** T01 아이폰 확인용 임시 화면. T05에서 홈 화면으로 바꾼다. 백업 구역은 설정(T13-2)으로 옮길 때까지 남긴다. */
export default function App() {
  const [saved, setSaved] = useState<Saved>({ state: 'loading' })
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    loadTestNumber().then(
      (value) => setSaved({ state: 'ready', value }),
      () => setSaved({ state: 'error' }),
    )
  }, [])

  async function save(event: FormEvent) {
    event.preventDefault()
    const value = parseWon(text)
    if (value === null) {
      setMessage('숫자만 입력해 주세요.')
      return
    }
    try {
      await saveTestNumber(value)
    } catch {
      setMessage('저장하지 못했어요.')
      return
    }
    setSaved({ state: 'ready', value })
    setText('')
    setMessage('저장했어요.')
  }

  return (
    <main className="mx-auto max-w-md pt-[calc(env(safe-area-inset-top)+28px)] pr-[calc(env(safe-area-inset-right)+20px)] pb-[calc(env(safe-area-inset-bottom)+28px)] pl-[calc(env(safe-area-inset-left)+20px)]">
      <h1 className="m-0 text-24 font-light">
        아이폰에서 <strong className="font-bold">저장이 되는지</strong> 확인해요
      </h1>

      <section className="mt-8">
        <p className="m-0 text-14 text-sub">글꼴 확인</p>
        <p className="m-0 mt-1 text-40 font-bold tabular-nums">{formatWon(832400)}</p>
      </section>

      <section className="mt-8 rounded-card bg-field p-5">
        <p className="m-0 text-14 text-sub">저장된 숫자</p>
        <p className="m-0 mt-1 text-right text-32 font-bold tabular-nums" data-testid="saved">
          {saved.state === 'loading' && '불러오는 중'}
          {saved.state === 'error' && <span className="text-warn">불러오지 못했어요</span>}
          {saved.state === 'ready' && (saved.value === null ? '없음' : formatWon(saved.value))}
        </p>
      </section>

      <form className="mt-8" onSubmit={save}>
        <label htmlFor="amount" className="text-14 text-sub">
          저장할 숫자
        </label>
        <div className="flex items-end gap-2 border-b-2 border-edge focus-within:border-pri">
          <input
            id="amount"
            className="h-14 min-w-0 flex-1 bg-transparent text-right text-32 font-bold tabular-nums outline-none"
            inputMode="numeric"
            autoComplete="off"
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              setMessage('')
            }}
          />
          <span className="pb-3 text-18">원</span>
        </div>
        <p className="m-0 mt-2 min-h-6 text-14 text-mute" role="status">
          {message}
        </p>
        <Button type="submit" className="mt-4">
          저장
        </Button>
      </form>

      <BackupSection />

      <p className="mt-8 text-14 text-mute">
        사파리의 공유 버튼 → "홈 화면에 추가"를 누른 뒤, 홈 화면 아이콘으로 열어서 확인하세요.
      </p>
    </main>
  )
}
