import { describe, expect, it } from 'vitest'
import { dateInMonth, isValidDate, lastDayOfMonth, previousMonth, toKoreaDate } from './date'

describe('toKoreaDate', () => {
  it('한국 0시 직후는 UTC로는 전날이어도 한국 날짜다', () => {
    expect(toKoreaDate(new Date('2026-12-21T15:00:01Z'))).toBe('2026-12-22')
    expect(toKoreaDate(new Date('2026-12-22T00:00:01+09:00'))).toBe('2026-12-22')
  })
  it('0시 직전은 아직 전날이다', () => {
    expect(toKoreaDate(new Date('2026-12-21T23:59:59+09:00'))).toBe('2026-12-21')
  })
  it('새해 0시 직후', () => {
    expect(toKoreaDate(new Date('2027-01-01T00:00:00+09:00'))).toBe('2027-01-01')
  })
})

describe('달 계산', () => {
  it('1월의 지난달은 작년 12월', () => {
    expect(previousMonth('2027-01')).toBe('2026-12')
    expect(previousMonth('2026-10')).toBe('2026-09')
  })
  it('말일', () => {
    expect(lastDayOfMonth('2026-02')).toBe(28)
    expect(lastDayOfMonth('2028-02')).toBe(29)
    expect(lastDayOfMonth('2026-04')).toBe(30)
    expect(lastDayOfMonth('2026-12')).toBe(31)
  })
  it('없는 날은 말일', () => {
    expect(dateInMonth('2026-02', 31)).toBe('2026-02-28')
    expect(dateInMonth('2026-03', 5)).toBe('2026-03-05')
  })
  it('달력에 없는 날짜와 다른 형식은 거른다', () => {
    expect(isValidDate('2028-02-29')).toBe(true)
    for (const bad of ['2026-02-29', '2026-13-01', '2026-12-00', '2026-1-5', '']) {
      expect(isValidDate(bad)).toBe(false)
    }
  })
})
