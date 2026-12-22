/** 띄어쓰기, 대소문자, "주식회사", "(주)"를 빼고 가맹점 이름을 비교한다. */
export function normalizeMerchant(name: string): string {
  return name.replace(/주식회사|\(주\)|㈜|\s/g, '').toLowerCase()
}
