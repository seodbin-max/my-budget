import { cellWon } from '@/lib/calendar'

export interface Bar {
  key: string
  amount: number
  label: string
  /** 이름 아래 작은 글자 */
  sub?: string[]
  /** 화면 읽기에 읽힐 말 */
  spoken: string
}

/** 세로 막대. 강조할 하나만 mark, 나머지는 soft, 막대 위에 값(DESIGN.md). */
export function Bars({ label, bars, strong }: { label: string; bars: Bar[]; strong: string | null }) {
  const max = Math.max(...bars.map((b) => b.amount), 1)
  return (
    <ul aria-label={label} className="m-0 grid list-none auto-cols-[minmax(0,1fr)] grid-flow-col gap-1.5 p-0">
      {bars.map((bar) => {
        const on = bar.key === strong
        return (
          <li key={bar.key} className="@container flex min-w-0 flex-col justify-end">
            <span className="sr-only">{bar.spoken}</span>
            <span aria-hidden="true" className="flex flex-col items-center gap-1.5 whitespace-nowrap tabular-nums">
              <span className={`text-12 @min-[3rem]:text-14 ${on ? 'font-bold text-link' : 'text-sub'}`}>
                {cellWon(bar.amount)}
              </span>
              <span
                className={`w-full max-w-12 rounded-[8px] ${on ? 'bg-mark' : 'bg-soft'}`}
                style={{ height: bar.amount > 0 ? Math.max(Math.round((bar.amount / max) * 120), 4) : 0 }}
              />
              <span className={`flex flex-col items-center text-14 ${on ? 'font-bold' : 'text-mute'}`}>
                {bar.label}
                {bar.sub?.map((line) => (
                  <span key={line} className="text-12 font-normal text-mute">
                    {line}
                  </span>
                ))}
              </span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
