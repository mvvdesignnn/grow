import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Moon, Plus, Scale } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { uiText } from '@/lib/typography'
import { confirmRemoval, DateControl, EmptyState, Form, Panel, readText, ScreenTitle, TextField } from './common'
import { average, dateLabel, day, daysFrom, difference, fmt, habitStats, habitStreak, monthLabel, monthStart, newId, numberLabel, removeArchivedHabit, replaceById, setDay, setHabitStatus, shift, shiftMonth, type Habit, type Status } from './model'
import { editMeasures, type PageProps } from './today'

export function Trackers({ state, update, open, today }: PageProps) {
  const [month, setMonth] = useState(monthStart(today))
  const [entryDate, setEntryDate] = useState(today)
  const dates = daysFrom(month, difference(shiftMonth(month, 1), month))
  const observations = dates.filter((key) => key <= today)
  const stats = habitStats(state, observations)
  const visible = state.habits.filter((habit) => habit.created <= dates.at(-1)! && (!habit.archived || habit.archived >= month))
  const archived = state.habits.filter((habit) => habit.archived !== null)
  function editHabit(habit?: Habit) {
    open({ title: habit ? 'Изменить привычку' : 'Новая привычка', body: (close) => <Form close={close} submit={(data) => {
      const current: Habit = { id: habit?.id ?? newId(), created: habit?.created ?? today, archived: habit?.archived ?? null, title: readText(data, 'title'), minimum: readText(data, 'minimum') }
      update((value) => ({ ...value, habits: replaceById(value.habits, current) }))
    }} extra={habit && <Button variant="ghost" type="button" onClick={() => {
      update((value) => ({ ...value, habits: replaceById(value.habits, { ...habit, archived: habit.archived ? null : today }) }))
      close()
    }}>{uiText(habit.archived ? 'Вернуть' : 'В архив')}</Button>}>
      <TextField name="title" label="Название" required defaultValue={habit?.title} placeholder="Прогулка 30 минут" />
      <TextField name="minimum" label="Минимум на сложный день" defaultValue={habit?.minimum} placeholder="5 минут на улице" />
    </Form> })
  }
  function toggleMark(key: string, habit: Habit, previous?: Status) {
    const next = !previous ? 'full' : previous === 'full' && habit.minimum ? 'minimum' : null
    update((value) => setDay(value, key, (item) => setHabitStatus(item, habit.id, next)))
  }
  return <>
    <ScreenTitle title="Трекеры" description="Ежедневные отметки"><Button onClick={() => editHabit()}><Plus data-icon="inline-start" />Привычка</Button></ScreenTitle>
    <Tabs defaultValue="habits" className="screen-tabs">
      <TabsList><TabsTrigger value="habits">Привычки</TabsTrigger><TabsTrigger value="body">{uiText('Сон и вес')}</TabsTrigger></TabsList>
      <TabsContent value="habits">
        <Panel title={monthLabel(month)}
          description="Нажимай на день, чтобы менять отметку"
          action={<div className="slider-arrows"><Button variant="outline" size="icon" aria-label="Предыдущий месяц" onClick={() => setMonth(shiftMonth(month, -1))}><ArrowLeft /></Button><Button variant="outline" size="icon" aria-label="Следующий месяц" disabled={month >= monthStart(today)} onClick={() => setMonth(shiftMonth(month, 1))}><ArrowRight /></Button></div>}>
          {visible.length ? <>
            <div className="calendar-scroll" data-lenis-prevent>
              <table className="habit-table"><thead><tr><th scope="col">Привычка</th>{dates.map((key) => <th key={key} scope="col" className={key === today ? 'table-today' : undefined}><small>{fmt(key, { weekday: 'short' })}</small>{Number(key.slice(-2))}</th>)}</tr></thead>
                <tbody>{visible.map((habit) => <tr key={habit.id}>
                  <th scope="row"><button className="table-habit" type="button" onClick={() => editHabit(habit)}><span>{uiText(habit.title)}</span><small>{uiText(`${habitStreak(state, habit.id, today)} подряд`)}</small></button></th>
                  {dates.map((key) => {
                    const mark = day(state, key).habits[habit.id]
                    const enabled = key >= habit.created && key <= today && (!habit.archived || key < habit.archived || !!mark)
                    return <td key={key}><button type="button" className={`day-cell ${mark ?? ''}`} disabled={!enabled}
                      aria-label={`${habit.title}, ${dateLabel(key)}: ${mark === 'full' ? 'выполнено' : mark === 'minimum' ? 'минимум' : 'без отметки'}`}
                      title={uiText(`${dateLabel(key)} · ${mark === 'full' ? 'Выполнено' : mark === 'minimum' ? 'Минимум' : 'Без отметки'}`)} onClick={() => toggleMark(key, habit, mark)}>{mark === 'full' && <Check />}{mark === 'minimum' && '·'}</button></td>
                  })}
                </tr>)}</tbody>
              </table>
            </div>
            <div className="habit-legend"><span><i className="legend-full" />Выполнено</span><span><i className="legend-min" />Минимум</span><span><i />{uiText('Без отметки')}</span><strong>{uiText(`${stats.percent === null ? '—' : `${stats.percent}%`} за месяц`)}</strong></div>
          </> : <EmptyState title="Здесь появятся привычки" description="Добавь привычку и отмечай её выполнение в календаре" compact action="Добавить привычку" onAction={() => editHabit()} />}
        </Panel>
        {archived.length > 0 && <Panel title="Архив">
          <div className="entry-list">
            {archived.map((habit) => <div key={habit.id} className="list-row">
              <button type="button" className="text-action min-w-0" onClick={() => editHabit(habit)}>{uiText(habit.title)}</button>
              <Button variant="ghost" size="sm" type="button" aria-label={`Удалить привычку «${habit.title}»`} onClick={() => confirmRemoval(
                open,
                'Удалить привычку?',
                () => update((value) => removeArchivedHabit(value, habit.id)),
                `«${habit.title}» и её отметки за все дни будут удалены`,
              )}>Удалить</Button>
            </div>)}
          </div>
        </Panel>}
      </TabsContent>
      <TabsContent value="body">
        <Panel title="Запись за день" action={<div className="screen-actions"><DateControl value={entryDate} setValue={setEntryDate} /><Button onClick={() => editMeasures(open, update, entryDate, day(state, entryDate))}><Plus data-icon="inline-start" />Записать</Button></div>}>
          <div className="measure-pair"><div><strong>{day(state, entryDate).sleep ?? '—'}</strong><small>Часов сна</small></div><div><strong>{day(state, entryDate).weight ?? '—'}</strong><small>Вес, кг</small></div></div>
        </Panel>
        <div className="two-columns">{(['sleep', 'weight'] as const).map((key) => {
          const sample = daysFrom(shift(today, -13), 14)
          const values = sample.map((date) => day(state, date)[key])
          const mean = average(values)
          const peak = Math.max(1, ...values.map((value) => value ?? 0))
          const floor = key === 'weight' ? Math.min(...values.filter((value): value is number => value !== null)) * 0.96 : 0
          return <Panel key={key} title={key === 'sleep' ? <><Moon />Сон</> : <><Scale />Вес</>} description="Последние 14 дней">
            {mean === null ? <EmptyState compact title="Пока нет записей" /> : <><p className="big-value">{numberLabel(mean)} <small>{uiText(`${key === 'sleep' ? 'ч' : 'кг'} в среднем`)}</small></p>
              <div className="bar-graph" role="list" aria-label={key === 'sleep' ? 'История сна' : 'История веса'}>{sample.map((date, index) => {
                const value = values[index]
                const label = `${dateLabel(date)}: ${value === null ? 'нет записи' : numberLabel(value)}`
                return <div key={date} role="listitem" aria-label={label} title={label}><i className={value === null ? 'missing' : ''} style={{ height: `${value === null ? 3 : Math.max(3, (value - floor) / Math.max(peak - floor, 1) * 100)}%` }} /></div>
              })}</div><div className="graph-axis"><span>{dateLabel(sample[0])}</span><span>{dateLabel(today)}</span></div></>}
          </Panel>
        })}</div>
      </TabsContent>
    </Tabs>
  </>
}
