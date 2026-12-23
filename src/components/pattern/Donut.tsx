import { categoryVars } from '@/components/CategoryTile'
import type { Category } from '@/lib/records'

export interface Segment {
  id: string
  name: string
  percent: number
  category: Category | undefined
}

const RADIUS = 70
/** 조각 사이 틈(도) */
const GAP = 3

function point(degrees: number): string {
  const radian = ((degrees - 90) * Math.PI) / 180
  return `${(100 + RADIUS * Math.cos(radian)).toFixed(2)} ${(100 + RADIUS * Math.sin(radian)).toFixed(2)}`
}

/** 고른 분류만 그 분류 색, 나머지는 회색(DESIGN.md). 같은 정보는 아래 목록에 있다. */
export function Donut({
  segments,
  selected,
  onPick,
}: {
  segments: Segment[]
  selected: Segment
  onPick: (id: string) => void
}) {
  let start = 0
  return (
    <div className="relative size-50 self-center">
      <svg
        role="img"
        aria-label={segments.map((s) => `${s.name} ${s.percent}%`).join(', ')}
        className="size-full"
        viewBox="0 0 200 200"
        fill="none"
      >
        {segments.map((s) => {
          const sweep = (s.percent / 100) * 360
          const gap = segments.length > 1 ? Math.min(GAP, sweep / 2) : 0
          const from = start + gap / 2
          // 한 바퀴를 다 그리면 시작과 끝이 겹쳐 사라지므로 조금 덜 그린다.
          const to = Math.min(start + sweep - gap / 2, from + 359.99)
          start += sweep
          const on = s.id === selected.id
          return (
            <path
              key={s.id}
              d={`M ${point(from)} A ${RADIUS} ${RADIUS} 0 ${to - from > 180 ? 1 : 0} 1 ${point(to)}`}
              className={on ? 'category-stroke' : 'stroke-bar'}
              style={on ? categoryVars(s.category) : undefined}
              strokeWidth={on ? 40 : 30}
              onClick={() => onPick(s.id)}
            />
          )
        })}
      </svg>
      <div
        aria-hidden="true"
        data-testid="donut-center"
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center leading-tight"
      >
        <span className="max-w-24 text-center text-14 break-all text-sub">{selected.name}</span>
        <span className="text-24 font-bold tabular-nums">{selected.percent}%</span>
      </div>
    </div>
  )
}
