import { useCallback, useEffect, useState, type ChangeEvent } from 'react'
import { Button } from '@/components/ui/button'
import { exportBackup, restoreBackup } from '@/db/backup'
import { BackupError, backupFileName, parseBackup, type Backup } from '@/lib/backup'
import { monthOf, toKoreaDate } from '@/lib/date'
import { formatWon } from '@/lib/money'
import { monthSpending } from '@/lib/summary'

interface Current {
  backup: Backup
  /** 누르자마자 공유 창을 열 수 있게 미리 만들어 둔다. */
  file: File
}

async function loadCurrent(): Promise<Current> {
  const backup = await exportBackup(new Date())
  const file = new File([JSON.stringify(backup)], backupFileName(backup), { type: 'application/json' })
  return { backup, file }
}

function download(file: File) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** 저장된 달마다의 지출. 확인표와 맞춰 볼 때 쓴다. */
function monthlySpending({ transactions }: Backup) {
  const today = toKoreaDate(new Date())
  const months = [...new Set(transactions.map((t) => monthOf(t.date)))].sort()
  return months.map((month) => ({ month, amount: monthSpending(transactions, month, today).amount }))
}

export function BackupSection() {
  const [current, setCurrent] = useState<Current | 'loading' | 'error'>('loading')
  const [picked, setPicked] = useState<Backup | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; wrong?: boolean }>({ text: '' })

  const refresh = useCallback(
    () =>
      loadCurrent().then(setCurrent, () => {
        setCurrent('error')
      }),
    [],
  )
  useEffect(() => {
    void refresh()
  }, [refresh])

  async function save(file: File) {
    setMessage({ text: '' })
    if (!navigator.canShare?.({ files: [file] })) {
      download(file)
      return
    }
    try {
      // 아이폰에서는 공유 창의 "파일에 저장"으로 파일 앱에 넣는다.
      await navigator.share({ files: [file] })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      download(file)
    }
  }

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    setPicked(null)
    try {
      setPicked(parseBackup(await file.text()))
      setMessage({ text: '' })
    } catch (error) {
      const reason = error instanceof BackupError ? error.message : '파일을 읽지 못했어요'
      setMessage({ text: `${reason}. 기존 기록은 그대로예요.`, wrong: true })
    }
    // 같은 파일을 다시 골라도 알 수 있게 비운다.
    input.value = ''
  }

  async function restore(backup: Backup) {
    setBusy(true)
    try {
      await restoreBackup(backup)
      await refresh()
      setMessage({ text: `${backup.transactions.length.toLocaleString('ko-KR')}건을 불러왔어요.` })
    } catch {
      setMessage({ text: '불러오지 못했어요. 기존 기록은 그대로예요.', wrong: true })
    }
    setPicked(null)
    setBusy(false)
  }

  const ready = typeof current === 'object' ? current : null
  const months = ready ? monthlySpending(ready.backup) : []
  const total = months.reduce((sum, m) => sum + m.amount, 0)
  const count = ready?.backup.transactions.length ?? 0

  return (
    <section className="mt-8 border-t border-line pt-8" aria-labelledby="backup-title">
      <h2 id="backup-title" className="m-0 text-20 font-bold">
        백업
      </h2>

      <div className="mt-4 rounded-card bg-field p-5" data-testid="stored">
        {current === 'loading' && <p className="m-0 text-14 text-sub">불러오는 중</p>}
        {current === 'error' && <p className="m-0 text-14 text-warn">저장된 기록을 읽지 못했어요</p>}
        {ready && count === 0 && <p className="m-0 text-14 text-sub">저장된 거래가 없어요</p>}
        {ready && count > 0 && (
          <>
            <p className="m-0 text-14 text-sub">저장된 거래 {count.toLocaleString('ko-KR')}건, 지출 합계</p>
            <p className="m-0 mt-1 text-right text-32 font-bold tabular-nums">{formatWon(total)}</p>
            <dl className="m-0 mt-4 text-14">
              {months.map((m) => (
                <div key={m.month} className="flex justify-between gap-4 py-1">
                  <dt className="text-sub">{m.month}</dt>
                  <dd className="m-0 text-right font-bold tabular-nums">{formatWon(m.amount)}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </div>

      {picked && ready ? (
        <div className="mt-4" role="group" aria-label="불러오기 확인">
          <p className="m-0 text-16">
            지금 <strong className="font-bold">{count.toLocaleString('ko-KR')}건</strong>을 지우고 파일의{' '}
            <strong className="font-bold">{picked.transactions.length.toLocaleString('ko-KR')}건</strong>으로 바꿔요.
            예산, 할부, 고정도 파일 내용이 돼요.
          </p>
          <Button variant="secondary" className="mt-4 text-warn" disabled={busy} onClick={() => restore(picked)}>
            {busy ? '바꾸는 중' : '모두 바꾸기'}
          </Button>
          <Button variant="secondary" className="mt-2" disabled={busy} onClick={() => setPicked(null)}>
            취소
          </Button>
        </div>
      ) : (
        <div className="mt-4">
          <Button variant="secondary" disabled={!ready} onClick={() => ready && save(ready.file)}>
            백업 내보내기
          </Button>
          <label className="mt-2 flex h-12 w-full items-center justify-center rounded-control bg-field text-16 font-bold focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-link">
            백업 불러오기
            <input type="file" accept=".json,application/json" className="sr-only" onChange={pick} />
          </label>
        </div>
      )}

      <p className={`m-0 mt-2 min-h-6 text-14 ${message.wrong ? 'text-warn' : 'text-mute'}`} role="status">
        {message.text}
      </p>
    </section>
  )
}
