// 할부·고정 화면과 상세 시트가 같이 쓰는 조각
import { X } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

export const focus = 'focus-visible:outline-2 focus-visible:outline-link'

/** "26년 9월" */
export function shortMonth(month: string): string {
  return `${month.slice(2, 4)}년 ${Number(month.slice(5))}월`
}

export function Line({ label, children, strong }: { label: string; children: ReactNode; strong?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3">
      <dt className="text-sub">{label}</dt>
      <dd className={`m-0 ml-auto text-right ${strong ? 'font-bold' : 'font-medium'}`}>{children}</dd>
    </div>
  )
}

export function SheetTitle({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="-mt-1.5 -mr-3 flex items-center justify-between gap-3">
      <h2 className="m-0 min-w-0 text-20 font-bold break-words">{title}</h2>
      <button type="button" aria-label="닫기" className={`grid size-11 shrink-0 place-items-center rounded-cell ${focus}`} onClick={onClose}>
        <X aria-hidden="true" strokeWidth={1.8} />
      </button>
    </div>
  )
}

export function AmountInput({ label, value, onChange }: { label: string; value: string; onChange: (digits: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <input
        aria-label={label}
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        className={`h-12 min-w-0 flex-1 rounded-cell border border-edge bg-transparent px-3 text-right text-20 font-bold tabular-nums placeholder:text-mute ${focus}`}
        value={value === '' ? '' : Number(value).toLocaleString('ko-KR')}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 12))}
      />
      <span aria-hidden="true">원</span>
    </div>
  )
}

/** 저장 작업 하나를 한 번만 실행하고, 안 되면 알린다. */
export function useAction(onDone: () => void) {
  const [error, setError] = useState('')
  const busy = useRef(false)
  async function run(action: () => Promise<unknown>) {
    if (busy.current) return
    busy.current = true
    setError('')
    try {
      await action()
      onDone()
    } catch (e) {
      setError(e instanceof Error && /[가-힣]/.test(e.message) ? e.message : '저장하지 못했어요. 다시 눌러 주세요')
    } finally {
      busy.current = false
    }
  }
  return { error, setError, run }
}

/** 되돌릴 수 없는 일은 한 번 더 묻는다. */
export function Confirm({
  label,
  message,
  confirm,
  onConfirm,
  children,
}: {
  label: string
  message: string
  confirm: string
  onConfirm: () => void
  /** 묻기 전에 고를 것 */
  children?: ReactNode
}) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <Button variant="secondary" onClick={() => setAsking(true)}>
        {label}
      </Button>
    )
  }
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-3 rounded-control border border-edge p-4">
      <p className="m-0 text-14 text-sub">{message}</p>
      {children}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => setAsking(false)}>
          그만두기
        </Button>
        <Button
          className="h-12"
          onClick={() => {
            setAsking(false)
            onConfirm()
          }}
        >
          {confirm}
        </Button>
      </div>
    </div>
  )
}
