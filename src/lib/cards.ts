// 카드 관리의 값 확인과 기본값(기획서 4-14, 7번)
import type { Card } from './records'

export const ISSUERS = ['신한', '현대', 'KB국민', '비씨', '기타'] as const

/** DESIGN.md 표에 있는 색. 앞의 셋이 신한, 현대, KB국민의 기본 색 */
export const CARD_COLORS = [
  ['#4a66e0', '파랑'],
  ['#2b2f3a', '먹색'],
  ['#f0ac2b', '노랑'],
  ['#12a88d', '초록'],
  ['#d9480f', '주황'],
  ['#c2255c', '자주'],
  ['#7b3fe4', '보라'],
  ['#5d6777', '회색'],
] as const

export function defaultColor(issuer: string): string {
  return issuer === '현대' ? '#2b2f3a' : issuer === 'KB국민' ? '#f0ac2b' : '#4a66e0'
}

export function newCard(cards: readonly Card[]): Card {
  return {
    id: crypto.randomUUID(),
    name: '',
    issuer: '신한',
    color: defaultColor('신한'),
    aliases: [],
    order: cards.reduce((max, c) => Math.max(max, c.order + 1), 0),
    goals: [],
    periodStartDay: 1,
    excludedCategories: [],
    installmentMode: 'full',
    active: true,
  }
}

/** 이름과 별명을 다듬고 목표를 오름차순으로 둔다. 저장할 수 없으면 오류. */
export function cleanCard(card: Card, others: readonly Card[]): Card {
  const name = card.name.trim()
  if (!name) throw new Error('카드 이름을 써 주세요')
  if (others.some((c) => c.id !== card.id && c.name === name)) throw new Error('같은 이름의 카드가 있어요')
  const goals = [...new Set(card.goals.filter((g) => g > 0))].sort((a, b) => a - b)
  if (goals.some((g) => !Number.isSafeInteger(g))) throw new Error('목표는 원 단위 정수여야 해요')
  if (!Number.isInteger(card.periodStartDay) || card.periodStartDay < 1 || card.periodStartDay > 31) {
    throw new Error('기간 시작일은 1~31일이에요')
  }
  const aliases = [...new Set(card.aliases.map((a) => a.trim()).filter(Boolean))]
  return { ...card, name, goals, aliases }
}
