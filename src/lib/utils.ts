import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// DESIGN.md 크기 이름(text-16 등)을 글자색과 헷갈리지 않게 알려 준다.
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ['12', '14', '16', '18', '20', '24', '32', '40'] } },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
