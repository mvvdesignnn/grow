import { Bookmark, Check, ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { uiText } from '@/lib/typography'
import { confirmRemoval, EmptyState, Form, Panel, readText, ScreenTitle, SelectField, TextField } from './common'
import { dateLabel, newId, replaceById, type BoardCard, type Entry, type Goal } from './model'
import type { PageProps } from './today'

export function Goals({ state, update, open }: PageProps) {
  const save = (goal: Goal) => update((value) => ({ ...value, goals: replaceById(value.goals, goal) }))
  function edit(goal?: Goal) {
    open({ title: goal ? 'Изменить цель' : 'Новая цель', body: (close) => <Form close={close} submit={(data) => save({
      id: goal?.id ?? newId(), title: readText(data, 'title'), detail: readText(data, 'detail'),
      due: readText(data, 'due') || null, done: goal?.done ?? false, steps: goal?.steps ?? [],
    })}>
      <TextField name="title" label="Цель" required defaultValue={goal?.title} placeholder="Обновить портфолио" />
      <TextField name="detail" label="Как выглядит результат?" multiline defaultValue={goal?.detail} />
      <TextField name="due" label="Срок" type="date" defaultValue={goal?.due ?? ''} />
    </Form> })
  }
  function editStep(goal: Goal, step?: Goal['steps'][number]) {
    open({ title: step ? 'Изменить шаг' : 'Добавить шаг', description: goal.title, body: (close) => <Form close={close} submit={(data) => {
      const current = { id: step?.id ?? newId(), title: readText(data, 'title'), done: step?.done ?? false }
      save({ ...goal, steps: step ? replaceById(goal.steps, current) : [...goal.steps, current] })
    }} extra={step && <Button variant="ghost" type="button" onClick={() => confirmRemoval(open, 'Удалить шаг?', () => save({ ...goal, steps: goal.steps.filter(({ id }) => id !== step.id) }))}>Удалить шаг</Button>}>
      <TextField name="title" label="Следующее действие" required defaultValue={step?.title} />
    </Form> })
  }
  return <>
    <ScreenTitle title="Цели" description="Планы и следующие шаги"><Button onClick={() => edit()}><Plus data-icon="inline-start" />Цель</Button></ScreenTitle>
    {!state.goals.length ? <EmptyState title="Добавь первую цель" description="Разбей её на шаги и отмечай выполненное" action="Новая цель" onAction={() => edit()} /> :
      <div className="two-columns">{state.goals.map((goal) => {
        const done = goal.steps.filter((step) => step.done).length
        const progress = goal.done ? 100 : goal.steps.length ? Math.round(done / goal.steps.length * 100) : 0
        return <Panel key={goal.id} title={goal.title} description={goal.due ? `До ${dateLabel(goal.due)}` : undefined}
          action={<div className="slider-arrows"><Button variant="ghost" size="icon" aria-label="Изменить цель" onClick={() => edit(goal)}><Pencil /></Button><Button variant="ghost" size="icon" aria-label="Удалить цель" onClick={() => confirmRemoval(open, 'Удалить цель и её шаги?', () => update((value) => ({ ...value, goals: value.goals.filter((item) => item.id !== goal.id) })))}><Trash2 /></Button></div>}>
          {goal.detail && <p className="entry-notes">{uiText(goal.detail)}</p>}
          <div className="goal-progress"><div role="progressbar" aria-label="Прогресс цели" aria-valuenow={progress}><i style={{ transform: `scaleX(${progress / 100})` }} /></div><strong>{progress}%</strong></div>
          <ul className="plain-list task-list">{goal.steps.map((step) => <li key={step.id}>
            <button type="button" aria-pressed={step.done} className="habit-preview-row" onClick={() => save({ ...goal, steps: replaceById(goal.steps, { ...step, done: !step.done }) })}><span className={`habit-check ${step.done ? 'full' : ''}`}><Check /></span><span>{uiText(step.title)}</span></button>
            <Button variant="ghost" size="icon" aria-label={`Изменить шаг: ${step.title}`} onClick={() => editStep(goal, step)}><Pencil /></Button>
          </li>)}</ul>
          <div className="panel-actions"><Button variant="outline" onClick={() => editStep(goal)}><Plus data-icon="inline-start" />Шаг</Button><Button variant={goal.done ? 'secondary' : 'ghost'} aria-pressed={goal.done} onClick={() => save({ ...goal, done: !goal.done })}>{goal.done ? 'Цель выполнена' : 'Завершить цель'}</Button></div>
        </Panel>
      })}</div>}
  </>
}

export function Journal({ state, update, open, today }: PageProps) {
  function edit(entry?: Entry) {
    open({ title: entry ? 'Изменить запись' : 'Новая запись', body: (close) => <Form close={close} submit={(data) => {
      const item: Entry = { id: entry?.id ?? newId(), title: readText(data, 'title'), date: readText(data, 'date'), text: readText(data, 'text') }
      update((value) => ({ ...value, journal: replaceById(value.journal, item) }))
    }}>
      <div className="two-columns"><TextField name="title" label="Название" required defaultValue={entry?.title} /><TextField name="date" label="Дата" required type="date" max={today} defaultValue={entry?.date ?? today} /></div>
      <TextField name="text" label="Запись" multiline required defaultValue={entry?.text} placeholder="Что хочется запомнить об этом дне?" />
    </Form> })
  }
  return <>
    <ScreenTitle title="Дневник" description="Личные заметки"><Button onClick={() => edit()}><Plus data-icon="inline-start" />Запись</Button></ScreenTitle>
    {!state.journal.length ? <EmptyState title="Здесь будут твои записи" description="Запиши мысль, наблюдение или итог дня" action="Новая запись" onAction={() => edit()} /> :
      <div className="entry-list">{[...state.journal].sort((a, b) => b.date.localeCompare(a.date)).map((entry) => <Panel key={entry.id} title={<><Bookmark />{uiText(entry.title)}</>} description={dateLabel(entry.date)}
        action={<div className="slider-arrows"><Button variant="ghost" size="icon" aria-label="Изменить заметку" onClick={() => edit(entry)}><Pencil /></Button><Button variant="ghost" size="icon" aria-label="Удалить заметку" onClick={() => confirmRemoval(open, 'Удалить заметку?', () => update((value) => ({ ...value, journal: value.journal.filter((item) => item.id !== entry.id) })))}><Trash2 /></Button></div>}>
        <p className="entry-notes">{uiText(entry.text)}</p>
      </Panel>)}</div>}
  </>
}

async function localImage(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20_000_000) {
    throw new Error('Выбери изображение JPG, PNG или WebP до 20 МБ')
  }
  const image = await createImageBitmap(file).catch(() => { throw new Error('Не удалось открыть выбранное изображение') })
  const scale = Math.min(1, 960 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const context = canvas.getContext('2d')
  if (!context) { image.close(); throw new Error('Не удалось обработать изображение') }
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  return canvas.toDataURL('image/webp', 0.83)
}

const toneNames: Record<BoardCard['tone'], string> = {
  neutral: 'Нейтральный',
  blue: 'Синий',
  violet: 'Фиолетовый',
  orange: 'Оранжевый',
  magenta: 'Маджента',
  ink: 'Графитовый',
}
export function Board({ state, update, open }: PageProps) {
  function edit(card?: BoardCard) {
    open({ title: card ? 'Изменить карточку' : 'Добавить на доску', body: (close) => <Form close={close} submit={async (data) => {
      const file = data.get('image')
      const image = file instanceof File && file.size ? await localImage(file) : data.get('clear') ? null : card?.image ?? null
      const tone = (Object.keys(toneNames) as BoardCard['tone'][]).find((key) => toneNames[key] === data.get('tone')) ?? 'neutral'
      const item: BoardCard = { id: card?.id ?? newId(), title: readText(data, 'title'), text: readText(data, 'text'), tone, image }
      update((value) => ({ ...value, board: replaceById(value.board, item) }))
    }}>
      <TextField name="title" label="Название" required defaultValue={card?.title} />
      <TextField name="text" label="Описание" multiline defaultValue={card?.text} />
      <SelectField name="tone" label="Цвет карточки" options={Object.values(toneNames)} value={toneNames[card?.tone ?? 'neutral']} />
      <TextField name="image" label={card?.image ? 'Заменить изображение' : 'Изображение'} type="file" accept="image/jpeg,image/png,image/webp" />
      {card?.image && <label className="checkbox-line"><input name="clear" type="checkbox" />Убрать текущее изображение</label>}
    </Form> })
  }
  return <>
    <ScreenTitle title="Доска" description="Образы и ориентиры"><Button onClick={() => edit()}><Plus data-icon="inline-start" />Карточка</Button></ScreenTitle>
    {!state.board.length ? <EmptyState title="Собери доску ориентиров" description="Добавляй изображения и фразы, к которым хочется возвращаться" action="Добавить карточку" onAction={() => edit()} /> :
      <div className="board-grid">{state.board.map((item) => <Card className="panel board-card" key={item.id}
        data-color={item.tone === 'neutral' ? undefined : item.tone}>
        {item.image && <img src={item.image} alt="" className="board-image" />}
        <div className="board-copy">
          <CardHeader><div><Badge variant="outline"><ImagePlus data-icon="inline-start" />Ориентир</Badge><CardTitle>{uiText(item.title)}</CardTitle></div><div className="slider-arrows">
            <Button variant="ghost" size="icon" aria-label="Изменить карточку" onClick={() => edit(item)}><Pencil /></Button><Button variant="ghost" size="icon" aria-label="Удалить карточку" onClick={() => confirmRemoval(open, 'Удалить карточку?', () => update((value) => ({ ...value, board: value.board.filter((entry) => entry.id !== item.id) })))}><Trash2 /></Button>
          </div></CardHeader>
          {item.text && <CardContent><p className="entry-notes">{uiText(item.text)}</p></CardContent>}
        </div>
      </Card>)}</div>}
  </>
}
