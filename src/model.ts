import { z } from 'zod'

const date = z.iso.date()
const short = z.string().max(250)
const long = z.string().max(10000)
const id = z.string().min(1).max(100)
const nullableNumber = z.number().nonnegative().nullable()
const uuidObject = { id, title: short }
const check = z.enum(['full', 'minimum'])

export const moduleKeys = ['trackers', 'training', 'food', 'money', 'goals', 'journal', 'board', 'reviews', 'insights'] as const
export type ModuleKey = (typeof moduleKeys)[number]

const daySchema = z.object({
  main: short, minimum: short, done: check.nullable(), easy: z.boolean(),
  habits: z.record(id, check), sleep: nullableNumber, weight: nullableNumber,
})
const habitSchema = z.object({
  ...uuidObject, minimum: short, created: date, archived: date.nullable(),
})
const exerciseSchema = z.object({
  name: short, sets: z.number().int().min(1).max(999), reps: z.number().int().min(1).max(999),
  weight: z.number().min(0).max(9999),
})
const workoutSchema = z.object({ ...uuidObject, date, exercises: z.array(exerciseSchema).min(1).max(50), notes: long })
const mealSchema = z.object({
  ...uuidObject, date, kind: z.enum(['Завтрак', 'Обед', 'Ужин', 'Перекус']),
  calories: nullableNumber, protein: nullableNumber, fat: nullableNumber, carbs: nullableNumber,
})
const moneyAmount = z.number().int().min(1).max(9_999_999_999)
const moneyCategory = z.string().trim().min(1).max(80)
const moneyEntrySchema = z.object({
  id, date, kind: z.enum(['income', 'expense']), amount: moneyAmount, category: moneyCategory, note: short,
})
const moneyLimitSchema = z.object({
  month: date.refine((value) => value.endsWith('-01')), category: moneyCategory, amount: moneyAmount,
})
export const isMoneyAmount = (value: number) => moneyAmount.safeParse(value).success
const goalSchema = z.object({
  ...uuidObject, detail: long, due: date.nullable(), done: z.boolean(),
  steps: z.array(z.object({ ...uuidObject, done: z.boolean() })),
})
const entrySchema = z.object({ ...uuidObject, date, text: long })
const boardSchema = z.object({
  ...uuidObject, text: long, tone: z.enum(['blue', 'neutral', 'ink', 'violet', 'orange', 'magenta']),
  image: z.string().max(1_500_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/).nullable(),
})
const reviewSchema = z.object({ wins: long, change: long })

export const stateSchema = z.object({
  version: z.literal(1),
  theme: z.enum(['light', 'dark']),
  start: date.nullable(),
  cycleTitle: short,
  hidden: z.array(z.enum(moduleKeys)),
  days: z.record(date, daySchema),
  habits: z.array(habitSchema),
  focus: z.record(date, short),
  workouts: z.array(workoutSchema),
  meals: z.array(mealSchema),
  money: z.array(moneyEntrySchema).default([]),
  moneyLimits: z.array(moneyLimitSchema).default([]),
  goals: z.array(goalSchema),
  journal: z.array(entrySchema),
  board: z.array(boardSchema),
  reviews: z.record(z.string().regex(/^(?:week|month):\d{4}-\d{2}-\d{2}$/), reviewSchema),
})

export type State = z.infer<typeof stateSchema>
export type Day = z.infer<typeof daySchema>
export type Habit = z.infer<typeof habitSchema>
export type Exercise = z.infer<typeof exerciseSchema>
export type Workout = z.infer<typeof workoutSchema>
export type Meal = z.infer<typeof mealSchema>
export type MoneyEntry = z.infer<typeof moneyEntrySchema>
export type MoneyKind = MoneyEntry['kind']
export type MoneyLimit = z.infer<typeof moneyLimitSchema>
export type Goal = z.infer<typeof goalSchema>
export type Entry = z.infer<typeof entrySchema>
export type BoardCard = z.infer<typeof boardSchema>
export type Status = z.infer<typeof check>
export type Theme = State['theme']
export type Update = (edit: (state: State) => State) => void

export function newState(): State {
  return {
    version: 1, theme: 'light', start: null, cycleTitle: '', hidden: [],
    days: {}, habits: [], focus: {}, workouts: [], meals: [], money: [], moneyLimits: [], goals: [], journal: [], board: [], reviews: {},
  }
}

export const emptyDay: Day = { main: '', minimum: '', done: null, easy: false, habits: {}, sleep: null, weight: null }
export const day = (state: State, key: string) => state.days[key] ?? emptyDay
export const newId = () => crypto.randomUUID()

export function dayKey(value = new Date()): string {
  const y = String(value.getFullYear()).padStart(4, '0')
  const m = String(value.getMonth() + 1).padStart(2, '0')
  const d = String(value.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function asDate(key: string) { return new Date(`${key}T12:00:00`) }
export function shift(key: string, count: number) {
  const value = asDate(key)
  value.setDate(value.getDate() + count)
  return dayKey(value)
}

export function difference(a: string, b: string) {
  return Math.round((Date.parse(a) - Date.parse(b)) / 86_400_000)
}

export function weekStart(key: string) { return shift(key, -((asDate(key).getDay() + 6) % 7)) }
export function monthStart(key: string) { return `${key.slice(0, 7)}-01` }
export function shiftMonth(key: string, count: number) {
  const value = asDate(monthStart(key))
  value.setMonth(value.getMonth() + count)
  return dayKey(value)
}
export function daysFrom(key: string, count: number) { return Array.from({ length: count }, (_, i) => shift(key, i)) }
export const fmt = (key: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('ru-RU', options).format(asDate(key))
export const dateLabel = (key: string) => fmt(key, { day: 'numeric', month: 'long' })
export const monthLabel = (key: string) => `${capitalize(fmt(key, { month: 'long' }))} ${key.slice(0, 4)}`
export const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1)
export const numberLabel = (value: number) => value.toLocaleString('ru-RU', { maximumFractionDigits: 1 })
const dayPlural = new Intl.PluralRules('ru-RU')
export const countDays = (count: number) => `${count} ${dayPlural.select(count) === 'one' ? 'день' : dayPlural.select(count) === 'few' ? 'дня' : 'дней'}`

export function setDay(state: State, key: string, edit: (current: Day) => Day): State {
  return { ...state, days: { ...state.days, [key]: edit(day(state, key)) } }
}

export function setHabitStatus(current: Day, habitId: string, status: Status | null): Day {
  const habits = { ...current.habits }
  if (status) habits[habitId] = status
  else delete habits[habitId]
  return { ...current, habits }
}

export function removeArchivedHabit(state: State, habitId: string): State {
  if (!state.habits.some((habit) => habit.id === habitId && habit.archived !== null)) return state

  const days = Object.fromEntries(Object.entries(state.days).map(([key, item]) => [
    key,
    Object.hasOwn(item.habits, habitId) ? setHabitStatus(item, habitId, null) : item,
  ]))

  return { ...state, habits: state.habits.filter((habit) => habit.id !== habitId), days }
}

export function cycleDay(state: State, key: string) {
  return state.start ? Math.max(0, Math.min(90, difference(key, state.start) + 1)) : 0
}

export function habitStats(state: State, keys: string[]) {
  let possible = 0
  let done = 0
  for (const key of keys) {
    const marks = day(state, key).habits
    for (const habit of state.habits) {
      if (key >= habit.created && (!habit.archived || key < habit.archived || marks[habit.id])) {
        possible++
        if (marks[habit.id]) done++
      }
    }
  }
  return { possible, done, percent: possible ? Math.round(done / possible * 100) : null }
}

export function habitStreak(state: State, habitId: string, key: string) {
  let cursor = day(state, key).habits[habitId] ? key : shift(key, -1)
  let streak = 0
  while (day(state, cursor).habits[habitId]) {
    streak++
    cursor = shift(cursor, -1)
  }
  return streak
}

export function average(values: (number | null)[]) {
  const present = values.filter((value): value is number => value !== null)
  return present.length ? present.reduce((sum, value) => sum + value, 0) / present.length : null
}

export function replaceById<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some((candidate) => candidate.id === item.id)
    ? items.map((candidate) => candidate.id === item.id ? item : candidate)
    : [item, ...items]
}

export function demoState(today: string): State {
  const state = newState()
  const start = shift(today, -17)
  state.start = start
  state.cycleTitle = 'Больше энергии на свою работу'
  state.focus[weekStart(today)] = 'Заканчивать работу до 19:00'
  state.habits = [
    { id: 'walk', title: 'Прогулка', minimum: '5 минут на улице', created: start, archived: null },
    { id: 'read', title: 'Чтение', minimum: '1 страница', created: start, archived: null },
    { id: 'phone', title: 'Утро без телефона', minimum: 'Первые 10 минут', created: start, archived: null },
  ]
  const sleep = [7.6, 6.4, 7.1, 8, 6.8, 7.5, 6.9]
  for (const [index, key] of daysFrom(start, 18).entries()) {
    const current: Day = {
      ...emptyDay,
      main: index === 17 ? 'Закончить первый экран проекта' : 'Поработать над главным проектом',
      minimum: 'Сделать один набросок',
      done: index === 17 || index % 5 === 0 ? null : index % 4 === 1 ? 'minimum' : 'full',
      sleep: sleep[index % sleep.length],
      weight: index % 3 === 0 ? 72.5 - index / 20 : null,
      habits: {
        ...(index % 5 !== 0 ? { walk: 'full' as const } : {}),
        ...(index % 3 === 0 ? { read: 'minimum' as const } : {}),
        ...(index !== 17 && index % 4 !== 0 ? { phone: 'full' as const } : {}),
      },
    }
    state.days[key] = current
  }
  state.workouts = [{ id: 'sample-workout', title: 'Тренировка A', date: shift(today, -2), notes: '', exercises: [{ name: 'Приседания', sets: 3, reps: 8, weight: 40 }] }]
  state.meals = [{ id: 'sample-meal', title: 'Овсянка с ягодами', date: today, kind: 'Завтрак', calories: 390, protein: 16, fat: 10, carbs: 58 }]
  const month = monthStart(today)
  const previousMonth = shiftMonth(month, -1)
  state.money = [
    { id: 'sample-income', kind: 'income', amount: 8_500_000, date: month, category: 'Зарплата', note: '' },
    { id: 'sample-groceries', kind: 'expense', amount: 147_400, date: today, category: 'Продукты', note: '' },
    { id: 'sample-cafe', kind: 'expense', amount: 465_000, date: today, category: 'Кафе и доставка', note: '' },
    { id: 'sample-cafe-previous', kind: 'expense', amount: 325_000, date: previousMonth, category: 'Кафе и доставка', note: '' },
    { id: 'sample-travel', kind: 'expense', amount: 232_100, date: today, category: 'Транспорт', note: '' },
  ]
  state.moneyLimits = [
    { month, category: 'Кафе и доставка', amount: 500_000 },
    { month, category: 'Продукты', amount: 1_500_000 },
  ]
  state.goals = [{ id: 'sample-goal', title: 'Обновить портфолио', detail: 'Добавить три свежих проекта', due: shift(today, 30), done: false, steps: [{ id: 'step-1', title: 'Выбрать проекты', done: true }, { id: 'step-2', title: 'Собрать первый кейс', done: false }] }]
  state.journal = [{ id: 'sample-entry', title: 'Выспался и начал сразу', date: shift(today, -1), text: 'Утро без уведомлений помогло быстрее включиться в работу' }]
  state.board = [{ id: 'sample-board', title: 'Два дня на природе', text: 'Выбраться за город и провести выходные без ноутбука', tone: 'blue', image: null }]
  return state
}
