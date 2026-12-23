// 카드 실적 화면과 홈이 같이 쓰는 조각
import type { CardPerformance } from '@/lib/performance'
import { formatWon } from '@/lib/money'

/** 홈과 입력 버튼의 짧은 상태. 목표가 없으면 쓴 금액만 */
export function shortStatus({ status, current }: CardPerformance): string {
  if (!status) return `${formatWon(current.used)} 썼어요`
  return status.done ? '다 채웠어요' : `${formatWon(status.remaining)} 남음`
}

/** 실적 막대. 채우면 초록. 뜻은 옆의 글자로도 알 수 있다. */
export function PerfBar({ percent, done, thick }: { percent: number; done: boolean; thick?: boolean }) {
  return (
    <span aria-hidden="true" className={`block overflow-hidden rounded-full ${thick ? 'h-7' : 'h-2'} ${done ? 'bg-goodtint' : 'bg-tint'}`}>
      <span className={`block h-full rounded-full ${done ? 'bg-goodbar' : 'bg-mark'}`} style={{ width: `${percent}%` }} />
    </span>
  )
}
