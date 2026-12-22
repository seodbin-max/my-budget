import { useCallback, useEffect, useState } from 'react'
import { loadHomeData, type HomeData } from '@/db/home'
import { toKoreaDate } from '@/lib/date'

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: HomeData; today: string }

/** 열 때와 다시 돌아올 때 읽는다. 그사이 날짜가 바뀌었으면 고정·할부도 채워진다. */
export function useHomeData() {
  const [state, setState] = useState<State>({ status: 'loading' })
  const reload = useCallback(() => {
    const today = toKoreaDate(new Date())
    loadHomeData(today).then(
      (data) => setState({ status: 'ready', data, today }),
      () => setState({ status: 'error' }),
    )
  }, [])

  useEffect(() => {
    reload()
    const onVisible = () => document.visibilityState === 'visible' && reload()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload])

  return { state, reload }
}
