import { expect, test, type Page } from '@playwright/test'

// 지어낸 데이터. 오늘은 2026-12-22.
const card = (id: string, name: string, issuer: string, color: string, order: number, installmentMode: string, goals = [300_000]) => ({
  id, name, issuer, color, aliases: [], order, goals, periodStartDay: 1, excludedCategories: ['tax'], installmentMode, active: true,
})
const tx = (id: string, date: string, amount: number, payment: string, merchant: string, category = 'etc') => ({
  id, date, amount, payment, merchant, item: '', category, memo: '', kind: 'expense', source: 'manual', needsCheck: false,
})

const backup = {
  app: 'budget-solo',
  version: 1,
  exportedAt: '2026-12-22T12:00:00+09:00',
  transactions: [
    tx('t1', '2026-12-03', 368_000, 'a', '마트'),
    tx('t2', '2026-12-05', 155_000, 'b', '서점'),
    tx('t3', '2026-12-08', 50_000, 'c', '도시가스', 'tax'),
    tx('t4', '2026-12-09', 55_000, 'c', '식당'),
    tx('t5', '2026-11-09', 320_000, 'a', '가전'),
  ],
  installments: [{
    id: 'i1', merchant: '노트북', payment: 'b', category: 'etc', purchaseDate: '2026-12-10', total: 1_200_000,
    months: 12, amounts: Array(12).fill(100_000), startFrom: 1, status: 'active',
  }],
  fixedRules: [],
  budgets: [],
  cards: [
    card('a', '신한', '신한', '#4a66e0', 0, 'full'),
    card('b', '현대', '현대', '#2b2f3a', 1, 'exclude'),
    card('c', 'KB국민', 'KB국민', '#f0ac2b', 2, 'full'),
  ],
  categories: [
    { id: 'etc', name: '기타', icon: 'ellipsis', color: '#5d6777', order: 0, hidden: false, builtIn: true },
    { id: 'tax', name: '주거·공과금', icon: 'house', color: '#6741d9', order: 1, hidden: false, builtIn: true },
  ],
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
})

const open = (page: Page) => page.getByRole('button', { name: '카드 실적 자세히' }).click()
const block = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const dialog = (page: Page) => page.getByRole('dialog')

test('홈, 실적 화면, 입력 버튼의 남은 금액이 같다', async ({ page }) => {
  const home = page.getByRole('region', { name: '카드 실적' })
  await expect(home.getByRole('listitem')).toHaveText([/신한다 채웠어요/, /현대145,000원 남음/, /KB국민245,000원 남음/])

  await open(page)
  await expect(page.getByTestId('card-headline')).toContainText('12월엔 카드 3장 중1장 채웠어요')
  await expect(page.getByTestId('card-headline')).toContainText('12월 31일까지 9일 남았어요')
  await expect(block(page, '현대')).toContainText('155,000원 인정')
  await expect(block(page, '현대')).toContainText('145,000원 남았어요')
  await expect(block(page, '현대')).toContainText('빠진 금액 100,000원할부 제외')
  await expect(block(page, '신한')).toContainText('지난 기간에 300,000원 채웠어요')

  await page.getByRole('button', { name: '기록하기' }).click()
  await expect(page.getByRole('button', { name: /^신한/ })).toContainText('실적 채움')
  await expect(page.getByRole('button', { name: /^현대/ })).toContainText('145,000원 남음')
  await expect(page.getByRole('button', { name: /^KB국민/ })).toContainText('245,000원 남음')
})

test('결제마다 넣기 / 빼기를 바꾸고 다시 열어도 남는다', async ({ page }) => {
  await open(page)
  await block(page, '현대').getByRole('button', { name: /빠진 금액/ }).click()
  await dialog(page).getByRole('button', { name: '노트북 실적에 넣기' }).click()
  // 제외 카드의 할부를 넣으면 전액
  await expect(dialog(page).getByRole('region', { name: '인정한 결제' })).toContainText('1,355,000원')
  await dialog(page).getByRole('button', { name: '서점 실적에서 빼기' }).click()
  await expect(dialog(page).getByRole('region', { name: '빠진 결제' })).toContainText('직접 뺐어요')
  await dialog(page).getByRole('button', { name: '닫기' }).click()
  await page.reload()
  await open(page)
  await expect(block(page, '현대')).toContainText('1,200,000원 인정')
  await expect(block(page, '현대')).toContainText('빠진 금액 155,000원직접 뺐어요')
})

test('조건을 바꾸고 종료 처리한다', async ({ page }) => {
  await open(page)
  await block(page, 'KB국민').getByRole('button', { name: '실적 조건 바꾸기' }).click()
  await dialog(page).getByLabel('목표 금액 1', { exact: true }).fill('50000')
  await dialog(page).getByRole('button', { name: '단계 더하기' }).click()
  await dialog(page).getByLabel('목표 금액 2', { exact: true }).fill('100000')
  await dialog(page).getByRole('button', { name: '저장하기' }).click()
  await expect(block(page, 'KB국민')).toContainText('45,000원 남았어요')
  await expect(block(page, 'KB국민')).toContainText('50,000원 단계는 채웠어요')

  await block(page, 'KB국민').getByRole('button', { name: '실적 조건 바꾸기' }).click()
  await dialog(page).getByRole('button', { name: '카드 종료 처리' }).click()
  await dialog(page).getByRole('button', { name: '종료하기' }).click()
  await expect(page.getByTestId('card-headline')).toContainText('카드 2장 중')
  await page.getByRole('button', { name: '종료한 카드 1장' }).click()
  await expect(page.getByRole('region', { name: '종료한 카드' })).toContainText('KB국민')
})

test('입력 화면에서 카드를 더해도 쓰던 금액이 남고 새 카드가 골라진다', async ({ page }) => {
  await page.getByRole('button', { name: '기록하기' }).click()
  await page.getByLabel('금액', { exact: true }).fill('12000')
  await page.getByRole('button', { name: '카드 추가' }).click()
  await dialog(page).getByRole('button', { name: '저장하기' }).click()
  await expect(dialog(page).getByRole('alert')).toContainText('카드 이름')
  await dialog(page).getByLabel('카드 이름').fill('새 카드')
  await dialog(page).getByLabel('목표 금액 1', { exact: true }).fill('200000')
  await dialog(page).getByRole('button', { name: '저장하기' }).click()
  await expect(page.getByLabel('금액', { exact: true })).toHaveValue('12,000')
  await expect(page.getByRole('button', { name: /^새 카드/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: /^새 카드/ })).toContainText('200,000원 남음')
})

test('설정의 카드 관리에서 열고 돌아온다', async ({ page }) => {
  await page.getByRole('button', { name: '설정' }).click()
  await page.getByRole('button', { name: '카드 관리' }).click()
  await expect(page.getByRole('heading', { name: '카드 실적' })).toBeVisible()
  await page.getByRole('button', { name: '뒤로' }).click()
  await expect(page.getByRole('heading', { name: '설정' })).toBeVisible()
})
