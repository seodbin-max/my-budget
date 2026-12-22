import { useEffect, useRef, type ReactNode } from 'react'

/**
 * 아래에서 올라오는 시트. <dialog>를 써서 뒤 화면은 눌리지 않고 Esc로 닫힌다.
 * 내용이 길면 시트 전체가 위아래로 움직인다. 위의 어두운 곳을 누르면 닫힌다.
 */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    // 올라오는 중인 버튼에 초점이 가면 시트가 아래로 밀려서 열린다. 여는 순간에는 내용을 빼고 시트에 초점을 둔다.
    panel.current!.inert = true
    dialog.showModal()
    panel.current!.inert = false
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={label}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-x-hidden overflow-y-auto overscroll-contain border-0 bg-dim p-0 text-ink outline-none"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div className="flex min-h-full flex-col pt-[calc(env(safe-area-inset-top)+32px)]" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div ref={panel} className="sheet-panel mx-auto flex w-full max-w-md flex-1 flex-col gap-6 rounded-t-sheet bg-surface pt-5 pr-[calc(env(safe-area-inset-right)+20px)] pb-[calc(env(safe-area-inset-bottom)+28px)] pl-[calc(env(safe-area-inset-left)+20px)]">
          {children}
        </div>
      </div>
    </dialog>
  )
}
