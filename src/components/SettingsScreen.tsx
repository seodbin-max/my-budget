import { ChevronLeft } from 'lucide-react'
import { BackupSection } from '@/components/BackupSection'

/** 설정 화면은 T13-2에서 만든다. 그 전까지는 백업만 둔다. */
export function SettingsScreen({ onBack }: { onBack: () => void }) {
  return (
    <main className="mx-auto max-w-md pt-[calc(env(safe-area-inset-top)+12px)] pr-[calc(env(safe-area-inset-right)+20px)] pb-[calc(env(safe-area-inset-bottom)+28px)] pl-[calc(env(safe-area-inset-left)+20px)]">
      <div className="-ml-3 flex items-center gap-1">
        <button
          type="button"
          aria-label="홈으로"
          className="grid size-11 place-items-center rounded-cell focus-visible:outline-2 focus-visible:outline-link"
          onClick={onBack}
        >
          <ChevronLeft aria-hidden="true" strokeWidth={1.8} />
        </button>
        <h1 className="m-0 text-18 font-bold">설정</h1>
      </div>
      <BackupSection />
    </main>
  )
}
