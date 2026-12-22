import { expect, test, type Page } from '@playwright/test'

// 지어낸 데이터. 오늘은 2026-12-22.
const fixed = (id: string, day: number, amount: number, variable = false) => ({
  id, kind: 'expense', name: id, payment: '이체', category: 'etc', day, startMonth: '2026-12', endMonth: null,
  amounts: [{ from: '2026-12', amount }], variable, skipped: [],
})

const backup = {
  app: 'budget-solo',
  version: 1,
  exportedAt: '2026-12-22T12:00:00+09:00',
  transactions: [],
  installments: [{
    id: 'i1', merchant: '노트북', payment: '현금', category: 'etc', purchaseDate: '2026-09-10', total: 1_200_000,
    months: 12, amounts: Array(12).fill(100_000), startFrom: 1, status: 'active',
  }],
  fixedRules: [fixed('보험료', 5, 120_000), fixed('도시가스', 10, 50_000, true), fixed('전기요금', 25, 30_000, true)],
  budgets: [],
  cards: [],
  categories: [{ id: 'etc', name: '기타', icon: 'ellipsis', color: '#5d6777', order: 0, hidden: false, builtIn: true }],
  check: { weekday: 0, lastCheckedAt: null, history: [] },
  settings: { darkMode: 'system', textScale: 100, homeSections: [] },
  merchantCategory: {},
}

test.use({ viewport: { width: 390, height: 844 } })

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:00+09:00'))
  await page.goto('./')
  await page.getByRole('button', { name: '설정' }).click()
  await page.getByLabel('백업 불러오기').setInputFiles({
    name: 'test.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await page.getByRole('button', { name: '모두 바꾸기' }).click()
  await expect(page.getByRole('status')).toContainText('불러왔어요')
  await page.getByRole('button', { name: '홈으로' }).click()
  await page.getByRole('button', { name: '할부·고정 펼치기' }).click()
})

const committed = (page: Page) => page.getByTestId('committed')
const laptop = (page: Page) => page.getByRole('article', { name: '노트북' })
const dialog = (page: Page) => page.getByRole('dialog')

test('합계, 고정 상태, 할부 진행이 보인다', async ({ page }) => {
  await expect(committed(page)).toContainText('300,000원 나가요')
  const list = page.getByRole('list', { name: '고정 지출' }).getByRole('listitem')
  await expect(list).toHaveText([/보험료.*나갔어요/, /도시가스.*금액 확인/, /전기요금.*\(약 30,000원\)예정/])
  await expect(laptop(page)).toContainText('26년 9월 ~ 27년 8월')
  await expect(laptop(page)).toContainText('4/12회 냈어요')
  await expect(laptop(page)).toContainText('전체 금액1,200,000원')
  await expect(laptop(page)).toContainText('남은 할부금800,000원')

  await page.getByRole('button', { name: '뒤로' }).click()
  await expect(page.getByTestId('spending')).toBeVisible()
})

test('금액 확인, 금액 바꾸기, 건너뛰기, 끝내기', async ({ page }) => {
  await page.getByRole('button', { name: /도시가스/ }).click()
  await dialog(page).getByRole('button', { name: '이 금액이 맞아요' }).click()
  await expect(dialog(page).getByRole('status')).toHaveText('확인했어요')
  await dialog(page).getByRole('button', { name: '닫기' }).click()
  await expect(page.getByRole('button', { name: /도시가스/ })).toContainText('나갔어요')

  await page.getByRole('button', { name: /보험료/ }).click()
  await dialog(page).getByLabel('새 금액').fill('130000')
  await dialog(page).getByRole('button', { name: '12월부터 계속' }).click()
  await dialog(page).getByRole('button', { name: '금액 저장' }).click()
  await expect(dialog(page)).toContainText('12월 금액130,000원')
  await dialog(page).getByRole('button', { name: '닫기' }).click()
  await expect(committed(page)).toContainText('310,000원')

  await page.getByRole('button', { name: /전기요금/ }).click()
  await dialog(page).getByRole('button', { name: '이번 달 건너뛰기' }).click()
  await dialog(page).getByRole('button', { name: '건너뛰기', exact: true }).click()
  await expect(dialog(page)).toContainText('12월은 건너뛰었어요')
  await dialog(page).getByRole('button', { name: '닫기' }).click()
  await expect(committed(page)).toContainText('280,000원')
  await expect(page.getByRole('button', { name: /전기요금/ })).toContainText('이번 달 건너뜀')

  await page.getByRole('button', { name: /전기요금/ }).click()
  await dialog(page).getByRole('button', { name: '끝내기' }).click()
  await dialog(page).getByRole('group', { name: '끝내기' }).getByRole('button', { name: '끝내기' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /전기요금/ })).toHaveCount(0)
})

test('회차 금액을 고치고 한 번에 갚는다', async ({ page }) => {
  await laptop(page).getByRole('button').click()
  const sheet = dialog(page)
  await expect(sheet.getByRole('region', { name: '회차' }).getByRole('listitem')).toHaveCount(12)
  await expect(sheet).toContainText('회차 합계1,200,000원')
  await sheet.getByRole('button', { name: /^5회/ }).click()
  await sheet.getByLabel('5회 금액').fill('110000')
  await sheet.getByRole('button', { name: '회차 금액 저장' }).click()
  await expect(sheet).toContainText('전체 금액1,210,000원')
  await expect(sheet).toContainText('남은 할부금810,000원')
  await expect(sheet).toContainText('회차 합계1,210,000원')

  await sheet.getByRole('button', { name: '남은 금액 한 번에 갚기' }).click()
  await sheet.getByLabel('갚은 날짜').fill('2026-12-01')
  await sheet.getByRole('button', { name: '갚기', exact: true }).click()
  await expect(sheet.getByRole('alert')).toContainText('26년 12월 10일부터 오늘까지')
  await sheet.getByRole('button', { name: '남은 금액 한 번에 갚기' }).click()
  await sheet.getByLabel('갚은 날짜').fill('2026-12-22')
  await sheet.getByRole('button', { name: '갚기', exact: true }).click()
  await expect(sheet).toContainText('남은 할부금0원')
  await expect(sheet).toContainText('회차 합계400,000원')
  await expect(sheet).toContainText('810,000원')
  await sheet.getByRole('button', { name: '닫기' }).click()
  await expect(committed(page)).toContainText('1,110,000원')
  await expect(laptop(page)).toContainText('한 번에 갚았어요')
})

test('남은 할부를 취소한다', async ({ page }) => {
  await laptop(page).getByRole('button').click()
  await dialog(page).getByRole('button', { name: '남은 할부 취소' }).click()
  await dialog(page).getByRole('button', { name: '취소하기' }).click()
  await expect(dialog(page)).toContainText('취소한 8회800,000원')
  await dialog(page).getByRole('button', { name: '닫기' }).click()
  await expect(laptop(page)).toContainText('남은 할부 취소')
  await expect(page.getByRole('region', { name: '할부', exact: true })).toContainText('남은 할부가 없어요')
})
