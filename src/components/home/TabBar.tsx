import { Calendar, ChartPie, House, Plus, ReceiptText, type LucideIcon } from 'lucide-react'

function Tab({
  icon: Icon,
  label,
  current,
  onClick,
}: {
  icon: LucideIcon
  label: string
  current?: boolean
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      disabled={!current && !onClick}
      onClick={onClick}
      aria-current={current ? 'page' : undefined}
      className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-12 ${current ? 'font-bold text-link' : 'text-mute'}`}
    >
      <Icon aria-hidden="true" strokeWidth={1.8} fill={current ? 'currentColor' : 'none'} fillOpacity={0.2} />
      {label}
    </button>
  )
}

/** 아래 탭. 내역은 T11에서 연다. */
export function TabBar({
  current = 'home',
  onAdd,
  onHome,
  onCalendar,
  onPattern,
}: {
  current?: 'home' | 'calendar' | 'pattern'
  onAdd: () => void
  onHome?: () => void
  onCalendar?: () => void
  onPattern?: () => void
}) {
  return (
    <nav
      aria-label="아래 탭"
      className="fixed inset-x-0 bottom-0 border-t border-line bg-surface pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 px-2 py-1">
        <Tab icon={House} label="홈" current={current === 'home'} onClick={onHome} />
        <Tab icon={Calendar} label="캘린더" current={current === 'calendar'} onClick={onCalendar} />
        <button
          type="button"
          aria-label="기록하기"
          className="grid place-items-center rounded-control focus-visible:outline-2 focus-visible:outline-link"
          onClick={onAdd}
        >
          <span className="grid size-13 place-items-center rounded-[34%] bg-pri text-white">
            <Plus aria-hidden="true" size={28} strokeWidth={2} />
          </span>
        </button>
        <Tab icon={ChartPie} label="소비 패턴" current={current === 'pattern'} onClick={onPattern} />
        <Tab icon={ReceiptText} label="내역" />
      </div>
    </nav>
  )
}
