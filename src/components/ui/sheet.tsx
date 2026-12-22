import { useEffect, useRef, type ReactNode } from 'react'

/**
 * 아래에서 올라오는 시트. <dialog>를 써서 뒤 화면은 눌리지 않고 Esc로 닫힌다.
 * 내용이 길면 시트 전체가 위아래로 움직인다. 위의 어두운 곳을 누르면 닫힌다.
 */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    // 올라오는 중인 닫기 버튼에 초점이 가면서 아래로 밀리므로 맨 위로 돌린다.
    dialog.scrollTop = 0
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={label}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-x-hidden overflow-y-auto overscroll-contain border-0 bg-dim p-0 text-ink"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div className="flex min-h-full flex-col pt-[calc(env(safe-area-inset-top)+32px)]" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div className="sheet-panel mx-auto flex w-full max-w-md flex-1 flex-col gap-6 rounded-t-sheet bg-surface pt-5 pr-[calc(env(safe-area-inset-right)+20px)] pb-[calc(env(safe-area-inset-bottom)+28px)] pl-[calc(env(safe-area-inset-left)+20px)]">
          {children}
        </div>
      </div>
    </dialog>
  )
}
