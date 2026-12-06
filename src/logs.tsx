import { useState } from 'react'
import { Dumbbell, Pencil, Plus, Repeat2, Trash2, Trophy, Utensils } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { uiText } from '@/lib/typography'
import { confirmRemoval, DateControl, EmptyState, Form, Panel, readNumber, readText, ScreenTitle, SelectField, TextField } from './common'
import { dateLabel, newId, numberLabel, replaceById, type Exercise, type Meal, type Workout } from './model'
import type { PageProps } from './today'

const mealTypes: Meal['kind'][] = ['Завтрак', 'Обед', 'Ужин', 'Перекус']
const blankExercise: Exercise = { name: '', sets: 3, reps: 8, weight: 0 }

function WorkoutForm({ current, onSave, close }: { current: Workout; onSave: (item: Workout) => void; close: () => void }) {
  const [rows, setRows] = useState(() => current.exercises.map((exercise) => ({ ...exercise, key: newId() })))
  return <Form close={close} submit={(data) => {
    const exercises = rows.map(({ key }) => ({
      name: readText(data, `name-${key}`),
      sets: Number(readText(data, `sets-${key}`)),
      reps: Number(readText(data, `reps-${key}`)),
      weight: Number(readText(data, `weight-${key}`)),
    }))
    onSave({ ...current, title: readText(data, 'title'), date: readText(data, 'date'), notes: readText(data, 'notes'), exercises })
  }}>
    <div className="two-columns"><TextField name="title" label="Название" required defaultValue={current.title} placeholder="Тренировка A" />
      <TextField name="date" label="Дата" type="date" required defaultValue={current.date} /></div>
    <div className="exercise-editor">{rows.map((row, index) => <div key={row.key} className="exercise-edit-row">
      <TextField name={`name-${row.key}`} label={`Упражнение ${index + 1}`} required defaultValue={row.name} placeholder="Приседания" />
      <TextField name={`sets-${row.key}`} label="Подходы" required type="number" min="1" max="999" defaultValue={row.sets} />
      <TextField name={`reps-${row.key}`} label="Повторы" required type="number" min="1" max="999" defaultValue={row.reps} />
      <TextField name={`weight-${row.key}`} label="Вес, кг" required type="number" min="0" max="9999" step="0.1" defaultValue={row.weight} />
      <Button type="button" size="icon" variant="ghost" aria-label={`Убрать упражнение ${index + 1}`} disabled={rows.length === 1} onClick={() => setRows((value) => value.filter(({ key }) => key !== row.key))}><Trash2 /></Button>
    </div>)}</div>
    <Button type="button" variant="outline" disabled={rows.length >= 50} onClick={() => setRows((value) => [...value, { ...blankExercise, key: newId() }])}><Plus data-icon="inline-start" />Упражнение</Button>
    <TextField name="notes" label="Заметка" multiline defaultValue={current.notes} />
  </Form>
}

export function Training({ state, update, open, today }: PageProps) {
  const log = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date))
  const records = new Map<string, Exercise>()
  for (const workout of log.filter((item) => item.date <= today)) {
    for (const item of workout.exercises) {
      const name = item.name.toLocaleLowerCase('ru')
      if (!records.has(name) || records.get(name)!.weight < item.weight) records.set(name, item)
    }
  }
  function edit(workout?: Workout, repeat = false) {
    const item: Workout = workout && !repeat ? workout : { id: newId(), date: today, title: workout?.title ?? '', notes: '', exercises: workout?.exercises ?? [blankExercise] }
    open({ title: workout ? repeat ? 'Повторить тренировку' : 'Изменить тренировку' : 'Новая тренировка', body: (close) => <WorkoutForm current={item} close={close}
      onSave={(entry) => update((value) => ({ ...value, workouts: replaceById(value.workouts, entry) }))} /> })
  }
  return <>
    <ScreenTitle title="Тренировки" description="Журнал нагрузки"><Button onClick={() => edit()}><Plus data-icon="inline-start" />Тренировка</Button></ScreenTitle>
    {!log.length ? <EmptyState title="Запиши первую тренировку" description="Добавь упражнения, подходы, повторы и рабочий вес" action="Новая тренировка" onAction={() => edit()} /> :
      <div className="today-grid">
        <div className="entry-list">{log.map((workout, index) => <Panel key={workout.id} title={<><Dumbbell />{uiText(workout.title)}</>} description={dateLabel(workout.date)}
          action={<div className="slider-arrows"><Button variant="ghost" size="icon" aria-label="Изменить тренировку" onClick={() => edit(workout)}><Pencil /></Button><Button variant="ghost" size="icon" aria-label="Удалить тренировку" onClick={() => confirmRemoval(open, 'Удалить тренировку?', () => update((value) => ({ ...value, workouts: value.workouts.filter((item) => item.id !== workout.id) })))}><Trash2 /></Button></div>}>
          <ul className="plain-list record-list">{workout.exercises.map((exercise, exerciseIndex) => <li key={exerciseIndex}><span>{uiText(exercise.name)}</span><strong>{exercise.sets} × {exercise.reps}{exercise.weight > 0 && uiText(` · ${numberLabel(exercise.weight)} кг`)}</strong></li>)}</ul>
          {workout.notes && <p className="entry-notes">{uiText(workout.notes)}</p>}
          {index === 0 && <Button variant="outline" onClick={() => edit(workout, true)}><Repeat2 data-icon="inline-start" />Повторить тренировку</Button>}
        </Panel>)}</div>
        <Panel title={<><Trophy />Рекорды</>} description="Максимальный рабочий вес" className="align-start">
          <ul className="plain-list record-list">{Array.from(records.values()).map((item) => <li key={item.name.toLocaleLowerCase('ru')}><span>{uiText(item.name)}</span><strong>{uiText(`${numberLabel(item.weight)} кг`)}</strong></li>)}</ul>
          {!records.size && <EmptyState compact title="Пока нет рекордов" />}
        </Panel>
      </div>}
  </>
}

export function Food({ state, update, open, today }: PageProps) {
  const [selected, setSelected] = useState(today)
  const log = state.meals.filter((meal) => meal.date === selected)
  const metrics = [['calories', 'Калории'], ['protein', 'Белки, г'], ['fat', 'Жиры, г'], ['carbs', 'Углеводы, г']] as const
  function edit(meal?: Meal) {
    open({ title: meal ? 'Изменить запись' : 'Добавить приём пищи', body: (close) => <Form close={close} submit={(data) => {
      const entry: Meal = {
        id: meal?.id ?? newId(), title: readText(data, 'title'), date: selected, kind: readText(data, 'kind') as Meal['kind'],
        calories: readNumber(data, 'calories'), protein: readNumber(data, 'protein'), fat: readNumber(data, 'fat'), carbs: readNumber(data, 'carbs'),
      }
      update((value) => ({ ...value, meals: replaceById(value.meals, entry) }))
    }}>
      <TextField name="title" label="Блюдо" required defaultValue={meal?.title} placeholder="Например, овсянка с ягодами" />
      <SelectField name="kind" label="Приём пищи" options={mealTypes} value={meal?.kind} />
      <div className="two-columns">{metrics.map(([key, label]) => <TextField name={key} label={label} key={key} type="number" min="0" max="50000" step="0.1" defaultValue={meal?.[key] ?? ''} />)}</div>
    </Form> })
  }
  return <>
    <ScreenTitle title="Питание" description="Дневник приёмов пищи"><DateControl value={selected} setValue={setSelected} /><Button onClick={() => edit()}><Plus data-icon="inline-start" />Добавить запись</Button></ScreenTitle>
    <div className="stat-grid">{metrics.map(([key, label]) => {
      const values = log.flatMap((item) => item[key] === null ? [] : [item[key]])
      return <Panel key={key} title={label}><p className="big-value">{values.length ? numberLabel(values.reduce((sum, value) => sum + value, 0)) : '—'}</p></Panel>
    })}</div>
    <Panel title={<><Utensils />Приёмы пищи</>}>
      {log.length ? <div className="entry-list">{log.map((item) => <div key={item.id} className="list-row">
        <div><Badge variant="secondary">{item.kind}</Badge><h3>{uiText(item.title)}</h3>{item.calories !== null && <small>{uiText(`${numberLabel(item.calories)} ккал`)}</small>}</div>
        <div className="slider-arrows"><Button variant="ghost" size="icon" aria-label="Изменить запись" onClick={() => edit(item)}><Pencil /></Button>
          <Button variant="ghost" size="icon" aria-label="Удалить запись о питании" onClick={() => confirmRemoval(open, 'Удалить запись?', () => update((value) => ({ ...value, meals: value.meals.filter((entry) => entry.id !== item.id) })))}><Trash2 /></Button></div>
      </div>)}</div> : <EmptyState compact title="За этот день записей нет" action="Добавить приём пищи" onAction={() => edit()} />}
    </Panel>
  </>
}
