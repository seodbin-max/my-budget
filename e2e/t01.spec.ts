import { expect, test } from '@playwright/test'

test('글꼴이 적용된다', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByTestId('spending')).toContainText('0원')
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready
    return document.fonts.check("700 40px 'Spoqa Han Sans Neo'", '0원')
  })
  expect(loaded).toBe(true)
})

test('서버 없이도 다시 열린다', async ({ page, context, browserName }) => {
  // Playwright WebKit은 오프라인 상태의 서비스 워커를 흉내 내지 못한다. 아이폰에서 직접 확인한다.
  test.skip(browserName !== 'chromium')
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByTestId('spending')).toContainText('0원')
})
