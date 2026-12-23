/** 카드 그림(DESIGN.md): 54:34 단색 바탕 + 칩 + 짧은 줄 */
export function CardPicture({ color, width = 44 }: { color: string; width?: 44 | 84 }) {
  const hex = /^#([0-9a-f]{6})$/i.exec(color)?.[1]
  const [r, g, b] = hex ? [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) : [0, 0, 0]
  // 밝은 카드에는 어두운 칩을 그려야 보인다.
  const ink = 0.299 * r! + 0.587 * g! + 0.114 * b! > 150 ? 'var(--onamber)' : 'var(--white)'
  return (
    <svg aria-hidden="true" width={width} height={width === 84 ? 53 : 28} viewBox="0 0 54 34" className="shrink-0">
      <rect x="0.5" y="0.5" width="53" height="33" rx="5" fill={color} stroke="var(--white)" strokeOpacity="0.25" />
      <rect x="7" y="11" width="10" height="8" rx="2" fill={ink} fillOpacity="0.75" />
      <path d="M7 26h15M42 26h5" stroke={ink} strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}
