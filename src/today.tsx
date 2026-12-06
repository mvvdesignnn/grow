import { useEffect, useRef, useState } from 'react'
import { Aperture, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronRight, Circle, Flag, Moon, Pencil, Plus, Target, TrendingUp, Zap } from 'lucide-react'
import type { Swiper as SwiperInstance } from 'swiper'
import { A11y } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/react'
import 'swiper/css'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { uiText } from '@/lib/typography'
import { EmptyState, Form, Panel, readNumber, readText, ScreenTitle, TextField, type OpenDialog } from './common'
import { average, capitalize, cycleDay, dateLabel, day, daysFrom, difference, fmt, habitStats, numberLabel, setDay, setHabitStatus, shift, weekStart, type Day, type State, type Status, type Update } from './model'

export const phases = ['Основа', 'Набор темпа', 'Закрепление']
export type Page = 'today' | 'settings' | 'trackers' | 'training' | 'food' | 'money' | 'goals' | 'journal' | 'board' | 'reviews' | 'insights'
export type PageProps = { state: State; update: Update; open: OpenDialog; today: string }

export function editCycle(state: State, update: Update, open: OpenDialog, today: string, renew = false) {
  open({
    title: state.start && !renew ? 'Настроить цикл' : 'Начать цикл',
    description: '90 дней с одной целью. Сохраняй записи по ходу цикла и возвращайся к ним в итогах',
    body: (close) => <Form close={close} label={state.start && !renew ? 'Сохранить' : 'Начать цикл'} submit={(data) => {
      const start = readText(data, 'start')
      if (!start || start > today) throw new Error('Дата начала должна быть сегодня или раньше')
      update((value) => ({ ...value, start, cycleTitle: readText(data, 'title') }))
    }}>
      <TextField name="title" label="Цель цикла" required defaultValue={renew ? '' : state.cycleTitle} placeholder="На что хочешь направить ближайшие 90 дней?" />
      <TextField name="start" label="Дата начала" type="date" required max={today} defaultValue={renew ? today : state.start ?? today} />
    </Form>,
  })
}

export function editMeasures(open: OpenDialog, update: Update, key: string, current: Day) {
  open({ title: 'Сон и вес', description: capitalize(dateLabel(key)), body: (close) => <Form close={close} submit={(data) => {
    update((value) => setDay(value, key, (item) => ({ ...item, sleep: readNumber(data, 'sleep'), weight: readNumber(data, 'weight') })))
  }}>
    <TextField name="sleep" label="Сон, часов" type="number" min="0" max="24" step="0.1" defaultValue={current.sleep ?? ''} />
    <TextField name="weight" label="Вес, кг" type="number" min="1" max="999" step="0.1" defaultValue={current.weight ?? ''} />
  </Form> })
}

function EditTask({ current, update, close, selected }: { current: Day; update: Update; close: () => void; selected: string }) {
  return <Form close={close} submit={(data) => {
    const main = readText(data, 'main')
    update((state) => setDay(state, selected, (item) => ({ ...item, main, minimum: readText(data, 'minimum'), done: main === current.main ? item.done : null })))
  }}>
    <TextField name="main" label="Что важнее всего сделать?" placeholder="Например, закончить первый экран проекта" required defaultValue={current.main} />
    <TextField name="minimum" label="Минимум на сложный день" placeholder="Например, сделать один набросок" defaultValue={current.minimum} />
  </Form>
}

export function Today({ state, update, open, today, selected, go, reduced }: PageProps & { selected: string; go: (page: Page) => void; reduced: boolean }) {
  const current = day(state, selected)
  const count = cycleDay(state, selected)
  const phase = count ? Math.floor((count - 1) / 30) : 0
  const completed = !!state.start && difference(selected, state.start) >= 90
  const focusKey = weekStart(selected)
  const focus = state.focus[focusKey]
  const callEditTask = () => open({ title: 'Главное дело', description: capitalize(dateLabel(selected)), body: (close) => <EditTask current={current} update={update} close={close} selected={selected} /> })
  const editFocus = () => open({ title: 'Фокус недели', body: (close) => <Form close={close} submit={(data) => {
    update((value) => ({ ...value, focus: { ...value.focus, [focusKey]: readText(data, 'focus') } }))
  }}><TextField name="focus" label="На чём сосредоточиться?" placeholder="Например, заканчивать работу до 19:00" defaultValue={focus} /></Form> })
  const markTask = () => {
    if (!current.main) return callEditTask()
    const mark: Status = current.easy && current.minimum ? 'minimum' : 'full'
    update((value) => setDay(value, selected, (item) => ({ ...item, done: item.done ? null : mark })))
  }
  const habits = state.habits.filter((item) => item.created <= selected && (!item.archived || selected < item.archived || current.habits[item.id]))
  const habitDone = habits.filter((item) => current.habits[item.id]).length
  return <>
    <ScreenTitle title={selected === today ? 'Сегодня' : 'День'} description={capitalize(fmt(selected, { weekday: 'long', day: 'numeric', month: 'long' }))}>
      <Button onClick={callEditTask}><Plus data-icon="inline-start" />{current.main ? 'Изменить главное' : 'Запланировать главное'}</Button>
    </ScreenTitle>

    <section className="cycle-hero" data-color="blue" aria-label="Прогресс цикла">
      <div className="hero-top"><span><Aperture />Мой цикл</span><button type="button" onClick={() => editCycle(state, update, open, today)} aria-label="Настроить цикл"><ArrowUpRight /></button></div>
      <div className="hero-mid">
        <div><p>{uiText(completed ? 'Цикл завершён' : count ? phases[phase] : 'Цикл ещё не начат')}</p><h2>{uiText(state.cycleTitle || '90 дней для роста')}</h2></div>
        <div className="hero-count"><strong>{String(count).padStart(2, '0')}</strong><span> / 90</span></div>
      </div>
      <div className="hero-bottom">
        <div className="phase-track">{phases.map((name, index) => <div key={name}>
          <div className="phase-line"><span style={{ transform: `scaleX(${Math.min(1, Math.max(0, (count - index * 30) / 30))})` }} /></div>
          <span className={index === phase ? 'phase-current' : undefined}>{name}</span>
        </div>)}</div>
        {(!state.start || completed) && <Button variant="secondary" className="cycle-start" onClick={() => editCycle(state, update, open, today, completed)}>{completed ? 'Новый цикл' : 'Начать цикл'} <ArrowRight data-icon="inline-end" /></Button>}
      </div>
    </section>

    <div className="today-grid">
      <Panel title={<><Target />Главное дело</>} action={current.main && <Button variant="ghost" size="icon" aria-label="Изменить главное дело" onClick={callEditTask}><Pencil /></Button>} className="main-task">
        {current.main ? <button className="main-action" type="button" aria-pressed={!!current.done} onClick={markTask}>
          <span className="main-check"><Circle className="task-circle" /><Check className="task-tick" /></span>
          <span><strong>{uiText(current.easy && current.minimum ? current.minimum : current.main)}</strong><small>{uiText(current.done === 'minimum' ? 'Минимум выполнен' : current.done === 'full' ? 'Выполнено' : current.easy && current.minimum ? 'Минимум на сегодня' : 'Приоритет дня')}</small></span>
        </button> : <div className="main-action task-empty">
          <span className="main-check"><Circle /></span><span><strong>Что важнее всего сегодня?</strong><small>{uiText('Выбери одно дело, которое продвинет тебя к цели')}</small></span>
        </div>}
        <div className="easy-row"><span className="easy-icon"><Zap /></span><div><label htmlFor="easy-mode">Режим минимума</label><small>{uiText(current.easy ? 'Для привычек и дела с минимумом' : 'На день, когда сил меньше обычного')}</small></div>
          <Switch id="easy-mode" checked={current.easy} onCheckedChange={(easy) => update((value) => setDay(value, selected, (item) => ({ ...item, easy })))} />
        </div>
      </Panel>

      <Panel title={<><Check />Привычки</>} action={<Badge variant="secondary">{habitDone} / {habits.length}</Badge>} className="today-habits">
        {habits.length ? <div className="habit-preview">{habits.slice(0, 4).map((habit) => {
          const status = current.habits[habit.id]
          const mark: Status = current.easy && habit.minimum ? 'minimum' : 'full'
          return <button type="button" key={habit.id} className="habit-preview-row" aria-pressed={!!status} onClick={() => update((value) => setDay(value, selected, (item) => setHabitStatus(item, habit.id, status ? null : mark)))}>
            <span className={`habit-check ${status ?? ''}`}><Check /></span><span>{uiText(current.easy && habit.minimum ? habit.minimum : habit.title)}</span>
            {status === 'minimum' && <small>Минимум</small>}
          </button>
        })}</div> : <EmptyState title="Добавь первую привычку" description="Для сложных дней можно задать свой минимум" compact />}
        <button className="text-action" type="button" onClick={() => go('trackers')}>{uiText(habits.length ? 'Открыть трекеры' : 'Перейти к привычкам')} <ChevronRight /></button>
      </Panel>

      <Panel title={<><Flag />Фокус недели</>} className="focus-panel" action={<Button variant="ghost" size="icon" aria-label="Изменить фокус недели" onClick={editFocus}><Pencil /></Button>}>
        <p>{uiText(focus || 'На чём хочешь сосредоточиться?')}</p><small>{uiText(`${dateLabel(focusKey)} — ${dateLabel(shift(focusKey, 6))}`)}</small>
        {!focus && <button className="text-action" type="button" onClick={editFocus}>Задать фокус <ArrowDownRight /></button>}
      </Panel>

      <Panel title={<><Moon />{uiText('Сон и вес')}</>} className="measures-panel" action={<Button variant="ghost" size="icon" aria-label="Записать сон и вес" onClick={() => editMeasures(open, update, selected, current)}><Plus /></Button>}>
        <div className="measure-pair"><div><strong>{current.sleep === null ? '—' : numberLabel(current.sleep)}</strong><small>Часов сна</small></div><div><strong>{current.weight === null ? '—' : numberLabel(current.weight)}</strong><small>Вес, кг</small></div></div>
      </Panel>
    </div>

    <Snapshot state={state} selected={selected} go={go} reduced={reduced} />
  </>
}

function Snapshot({ state, selected, go, reduced }: { state: State; selected: string; go: (page: Page) => void; reduced: boolean }) {
  const slider = useRef<SwiperInstance | null>(null)
  const [edges, setEdges] = useState([true, true])
  const sync = (instance: SwiperInstance) => setEdges([instance.isBeginning, instance.isEnd])
  const keys = daysFrom(shift(selected, -6), 7)
  const stats = habitStats(state, keys)
  const sleep = average(keys.map((key) => day(state, key).sleep))
  const done = keys.filter((key) => day(state, key).done).length
  const cards = [
    { title: 'Главное дело', value: `${done} / 7`, detail: 'дней с выполненным делом', page: 'reviews' as const },
    { title: 'Привычки', value: stats.percent === null ? '—' : `${stats.percent}%`, detail: 'отметок за неделю', page: 'trackers' as const },
    { title: 'Сон', value: sleep === null ? '—' : `${numberLabel(sleep)} ч`, detail: 'в среднем за неделю', page: 'trackers' as const },
    { title: 'Тренировки', value: state.workouts.filter((item) => keys.includes(item.date)).length, detail: 'записей за неделю', page: 'training' as const },
  ]
  useEffect(() => { if (slider.current && reduced) slider.current.setTransition(0) }, [reduced])
  return <section className="snapshot" data-scroll-enter>
    <header className="section-title"><h2><TrendingUp />{uiText('Последние 7 дней')}</h2><div className="slider-arrows">
      <Button variant="outline" size="icon" aria-label="Предыдущие показатели" disabled={edges[0]} onClick={() => slider.current?.slidePrev()}><ArrowLeft /></Button>
      <Button variant="outline" size="icon" aria-label="Следующие показатели" disabled={edges[1]} onClick={() => slider.current?.slideNext()}><ArrowRight /></Button>
    </div></header>
    <Swiper modules={[A11y]} a11y={{ enabled: true }} speed={reduced ? 0 : 360} slidesPerView={1.18} spaceBetween={12}
      breakpointsBase="container" breakpoints={{ 530: { slidesPerView: 2.2 }, 860: { slidesPerView: 3.15 } }}
      onSwiper={(instance) => { slider.current = instance; sync(instance) }} onSlideChange={sync} onResize={(instance) => requestAnimationFrame(() => { if (!instance.destroyed) sync(instance) })}>
      {cards.map((item) => <SwiperSlide key={item.title}><Card className="panel metric-card">
        <CardHeader><CardTitle>{item.title}</CardTitle><Button size="icon" variant="ghost" aria-label={`Открыть: ${item.title}`} onClick={() => go(item.page)}><ArrowUpRight /></Button></CardHeader>
        <CardContent><strong>{uiText(String(item.value))}</strong><small>{uiText(item.detail)}</small></CardContent>
      </Card></SwiperSlide>)}
    </Swiper>
  </section>
}

