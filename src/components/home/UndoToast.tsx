import { useState } from 'react'

/** 저장 뒤 5초 동안 아래 탭 위에 보인다. 시간은 App이 센다. */
export function UndoToast({ onUndo }: { onUndo: () => Promise<void> }) {
  const [state, setState] = useState<'ready' | 'busy' | 'failed'>('ready')
  return (
    <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+76px)] mx-auto max-w-md px-4">
      <div role="status" className="flex min-h-14 items-center justify-between gap-3 rounded-control bg-navy pr-2 pl-5 text-white">
        {state === 'failed' ? '되돌리지 못했어요' : '저장했어요'}
        <button
          type="button"
          disabled={state === 'busy'}
          className="min-h-11 rounded-cell px-3 font-bold focus-visible:outline-2 focus-visible:outline-white"
          onClick={() => {
            setState('busy')
            onUndo().catch(() => setState('failed'))
          }}
        >
          되돌리기
        </button>
      </div>
    </div>
  )
}
