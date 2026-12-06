import { difference, isMoneyAmount, shift, shiftMonth, type MoneyEntry, type MoneyLimit } from './model'

const rubles = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 0 })
const rublesAndKopecks = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' })
export const moneyLabel = (kopecks: number) => (kopecks % 100 ? rublesAndKopecks : rubles).format(kopecks / 100)
export const categoryName = (name: string) => name.trim().replace(/\s+/g, ' ')
export const categoryKey = (name: string) => categoryName(name).toLocaleLowerCase('ru-RU')

export function readKopecks(text: string) {
  const parts = /^(\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[,.](\d{1,2}))?$/.exec(text)
  if (!parts) throw new Error('Введи сумму в рублях, например 1250,50')
  const kopecks = Number(parts[1].replace(/\s/g, '')) * 100 + Number((parts[2] ?? '').padEnd(2, '0'))
  if (!isMoneyAmount(kopecks)) throw new Error('Сумма должна быть от 0,01 до 99 999 999,99 ₽')
  return kopecks
}

export function moneyChange(amount: number, previous: number) {
  return previous ? Math.round((amount - previous) / previous * 100) : null
}

export function monthMoney(entries: MoneyEntry[], limits: MoneyLimit[], month: string, today: string) {
  const next = shiftMonth(month, 1)
  const previousMonth = shiftMonth(month, -1)
  const daysInMonth = difference(next, month)
  const elapsed = Math.min(daysInMonth, Math.max(0, difference(today, month) + 1))
  const cutoff = shift(month, elapsed)
  const previousCutoff = elapsed === daysInMonth ? month : shift(previousMonth, Math.min(elapsed, difference(month, previousMonth)))
  const transactions = entries.filter((entry) => entry.date >= month && entry.date < cutoff)
    .sort((a, b) => b.date.localeCompare(a.date))
  const previousByCategory = new Map<string, number>()
  let previousExpenses = 0
  for (const entry of entries) {
    if (entry.kind === 'expense' && entry.date >= previousMonth && entry.date < previousCutoff) {
      const key = categoryKey(entry.category)
      previousByCategory.set(key, (previousByCategory.get(key) ?? 0) + entry.amount)
      previousExpenses += entry.amount
    }
  }

  const categories = new Map<string, { name: string; spent: number; limit: number | null; previous: number }>()
  for (const limit of limits) {
    if (limit.month !== month) continue
    const key = categoryKey(limit.category)
    categories.set(key, { name: limit.category, spent: 0, limit: limit.amount, previous: previousByCategory.get(key) ?? 0 })
  }
  let income = 0
  let expenses = 0
  for (const entry of transactions) {
    if (entry.kind === 'income') {
      income += entry.amount
      continue
    }
    expenses += entry.amount
    const key = categoryKey(entry.category)
    const category = categories.get(key)
    if (category) category.spent += entry.amount
    else categories.set(key, { name: entry.category, spent: entry.amount, limit: null, previous: previousByCategory.get(key) ?? 0 })
  }
  return {
    transactions, income, expenses, previousExpenses,
    daily: elapsed ? Math.round(expenses / elapsed) : 0,
    forecast: elapsed ? Math.round(expenses / elapsed * daysInMonth) : 0,
    categories: Array.from(categories.values()).sort((a, b) => b.spent - a.spent || a.name.localeCompare(b.name, 'ru')),
  }
}
