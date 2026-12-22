import { expect, test } from '@playwright/test'

// 지어낸 데이터
const row = (id: string, date: string, amount: number) => ({
  id, date, amount, payment: '현금', merchant: '가게', item: '', category: 'none', memo: '',
  kind: 'expense', source: 'import', needsCheck: false,
})
const backup = {
  app: 'budget-solo',
  version: 1,
  exportedAt: '2026-01-31T12:00:00+09:00',
  transactions: [row('a', '2025-11-03', 10000), row('b', '2025-12-01', 6500), row('c', '2025-12-02', 3500)],
  installments: [], fixedRules: [], budgets: [], cards: [], categories: [],
  check: { weekday: 0, lastCheckedAt: null, history: [] },
  settings: { darkMode: 'system', textScale: 100, homeSections: [] },
  merchantCategory: {},
}
const file = (text: string) => ({ name: 'test.json', mimeType: 'application/json', buffer: Buffer.from(text) })

test('불러오기, 깨진 파일, 내보내기', async ({ page }) => {
  // 공유 창은 검사에서 누를 수 없어 내려받기로 확인한다.
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: () => false }))
  await page.goto('./')
  await page.getByRole('button', { name: '설정' }).click()
  const stored = page.getByTestId('stored')
  const input = page.getByLabel('백업 불러오기')
  await expect(stored).toContainText('저장된 거래가 없어요')

  for (const before of ['0건', '3건']) {
    await input.setInputFiles(file(JSON.stringify(backup)))
    await expect(page.getByRole('group', { name: '불러오기 확인' })).toContainText(`지금 ${before}`)
    await page.getByRole('button', { name: '모두 바꾸기' }).click()
    await expect(stored).toContainText('저장된 거래 3건')
    await expect(stored).toContainText('20,000원')
  }

  await input.setInputFiles(file('{"app":'))
  await expect(page.getByRole('status').filter({ hasText: '기존 기록은 그대로' })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: '설정' }).click()
  await expect(stored).toContainText('저장된 거래 3건')

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '백업 내보내기' }).click()
  const saved = await download
  expect(saved.suggestedFilename()).toMatch(/^가계부-백업-\d{4}-\d{2}-\d{2}\.json$/)
  const chunks: Buffer[] = []
  for await (const chunk of await saved.createReadStream()) chunks.push(chunk as Buffer)
  expect(JSON.parse(Buffer.concat(chunks).toString()).transactions).toEqual(backup.transactions)
})
