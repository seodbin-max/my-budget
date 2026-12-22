import Dexie, { type EntityTable } from 'dexie'

// T01 아이폰 저장 확인용 임시 저장소. 실제 데이터 저장소는 T02에서 만들고 이것은 지운다.
const db = new Dexie('budget-t01-test') as Dexie & {
  numbers: EntityTable<{ id: string; value: number }, 'id'>
}
db.version(1).stores({ numbers: 'id' })

export async function loadTestNumber(): Promise<number | null> {
  return (await db.numbers.get('test'))?.value ?? null
}

export async function saveTestNumber(value: number): Promise<void> {
  await db.numbers.put({ id: 'test', value })
}
