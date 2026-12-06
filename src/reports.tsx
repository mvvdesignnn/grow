import { useState } from 'react'
import { ArrowLeft, ArrowRight, BarChart3, CalendarDays, Moon, Target, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { uiText } from '@/lib/typography'
import { EmptyState, Form, Panel, readText, ScreenTitle, SuccessStatus, TextField } from './common'
import { average, countDays, dateLabel, day, daysFrom, difference, habitStats, monthLabel, monthStart, numberLabel, shift, shiftMonth, weekStart, type State } from './model'
import type { PageProps } from './today'

function Summary({ state, keys }: { state: State; keys: string[] }) {
  const marked = keys.filter((key) => day(state, key).done).length
  const habits = habitStats(state, keys)
  const sleep = average(keys.map((key) => day(state, key).sleep))
  const workouts = state.workouts.filter((item) => keys.includes(item.date)).length
  return <div className="stat-grid">
    <Panel title="Главное дело"><p className="big-value">{marked}<small>{uiText(` / ${keys.length} дней`)}</small></p></Panel>
    <Panel title="Привычки"><p className="big-value">{habits.percent === null ? '—' : `${habits.percent}%`}</p></Panel>
    <Panel title="Сон"><p className="big-value">{sleep === null ? '—' : <>{numberLabel(sleep)} <small>ч</small></>}</p></Panel>
    <Panel title="Тренировки"><p className="big-value">{workouts}</p></Panel>
  </div>
}

export function Reviews({ state, update, today }: PageProps) {
  const [period, setPeriod] = useState<'week' | 'month'>('week')
  const [offset, setOffset] = useState(0)
  const [saved, setSaved] = useState('')
  const from = period === 'week' ? shift(weekStart(today), offset * 7) : shiftMonth(monthStart(today), offset)
  const next = period === 'week' ? shift(from, 7) : shiftMonth(from, 1)
  const to = shift(next, -1)
  const keys = daysFrom(from, difference(next, from)).filter((key) => key <= today)
  const reportKey = `${period}:${from}`
  const current = state.reviews[reportKey]
  return <>
    <ScreenTitle title="Итоги" description="Разбор недели и месяца" />
    <div className="report-controls">
      <Tabs value={period} onValueChange={(value) => { setPeriod(value as 'week' | 'month'); setOffset(0); setSaved('') }}>
        <TabsList><TabsTrigger value="week">Неделя</TabsTrigger><TabsTrigger value="month">Месяц</TabsTrigger></TabsList>
      </Tabs>
      <div className="date-control"><Button variant="ghost" size="icon" aria-label="Предыдущий период" onClick={() => { setOffset(offset - 1); setSaved('') }}><ArrowLeft /></Button>
        <span>{uiText(period === 'week' ? `${dateLabel(from)} — ${dateLabel(to)}` : monthLabel(from))}</span>
        <Button variant="ghost" size="icon" aria-label="Следующий период" disabled={offset >= 0} onClick={() => { setOffset(offset + 1); setSaved('') }}><ArrowRight /></Button></div>
    </div>
    <Summary state={state} keys={keys} />
    <Panel title={<><CalendarDays />Разбор периода</>}>
      <Form key={reportKey} label="Сохранить итоги" submit={(data) => {
        const wins = readText(data, 'wins')
        const change = readText(data, 'change')
        update((value) => ({
          ...value,
          reviews: { ...value.reviews, [reportKey]: { wins, change } },
          focus: period === 'week' ? { ...value.focus, [next]: readText(data, 'focus') } : value.focus,
        }))
        setSaved(reportKey)
      }}>
        <div className="two-columns"><TextField name="wins" label="Что получилось?" multiline defaultValue={current?.wins} />
          <TextField name="change" label="Что хочу изменить?" multiline defaultValue={current?.change} /></div>
        {period === 'week' && <TextField name="focus" label="Фокус следующей недели" defaultValue={state.focus[next]} />}
        {saved === reportKey && <SuccessStatus>Итоги сохранены</SuccessStatus>}
      </Form>
    </Panel>
  </>
}

export function Insights({ state, today }: PageProps) {
  const latest = state.start && state.start <= today ? Math.min(90, difference(today, state.start) + 1) : 90
  const keys = daysFrom(shift(today, 1 - latest), latest)
  const sleepers = keys.filter((key) => day(state, key).main && day(state, key).sleep !== null)
  const trained = new Set(state.workouts.map((item) => item.date))
  const planned = keys.filter((key) => day(state, key).main)
  const comparisons = [
    { title: 'Сон и главное дело', icon: Moon, groups: [
      { label: 'Сон от 7 часов', days: sleepers.filter((key) => day(state, key).sleep! >= 7) },
      { label: 'Сон меньше 7 часов', days: sleepers.filter((key) => day(state, key).sleep! < 7) },
    ] },
    { title: 'Тренировки и главное дело', icon: Target, groups: [
      { label: 'С тренировкой', days: planned.filter((key) => trained.has(key)) },
      { label: 'Без тренировки', days: planned.filter((key) => !trained.has(key)) },
    ] },
  ]
  const recent = keys.slice(-14)
  return <>
    <ScreenTitle title="Аналитика" description={`Период · ${countDays(keys.length)}`} />
    <Summary state={state} keys={keys} />
    <Panel title={<><BarChart3 />{uiText(`Ритм последних ${recent.length} дней`)}</>} description="Отметки выполнения главного дела">
      <div className="activity-strip">{recent.map((key) => { const status = day(state, key).done; return <div key={key} title={dateLabel(key)}><i className={status ?? ''} /><span>{Number(key.slice(-2))}</span></div> })}</div>
      <div className="habit-legend"><span><i className="legend-full" />Выполнено</span><span><i className="legend-min" />Минимум</span><span><i />{uiText('Без отметки')}</span></div>
    </Panel>
    <section data-scroll-enter className="report-insights">
      <header className="section-title"><h2><TrendingUp />{uiText('Что совпадает с продуктивными днями')}</h2></header>
      <div className="two-columns">{comparisons.map(({ title, icon: Icon, groups }) => <Panel key={title} title={<><Icon />{uiText(title)}</>} description="Доля дней с выполненным главным делом">
        {!groups.every(({ days }) => days.length >= 3) ? <EmptyState compact title="Пока мало данных" description="Для сравнения нужно по три дня с запланированным главным делом в каждой группе" /> :
          <div className="comparison">{groups.map(({ label, days }) => {
            const percent = Math.round(days.filter((key) => day(state, key).done).length / days.length * 100)
            return <div key={label}><div><span>{uiText(`${label} · ${countDays(days.length)}`)}</span><strong>{percent}%</strong></div><div className="comparison-bar"><i style={{ transform: `scaleX(${percent / 100})` }} /></div></div>
          })}</div>}
      </Panel>)}</div>
    </section>
  </>
}
