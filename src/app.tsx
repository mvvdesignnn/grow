import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent } from 'react'
import { flushSync } from 'react-dom'
import {
  ArrowUpRight, BarChart3, BookOpen, CalendarDays, CircleAlert, CircleDot,
  Download, Dumbbell, Grid2X2, House, Image, Menu, Moon, Settings2, Sun, Target, Upload, Utensils, Wallet,
} from 'lucide-react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { uiText } from '@/lib/typography'
import { DateControl, Modal, Panel, ScreenTitle, SuccessStatus, type EditDialog, type OpenDialog } from './common'
import { cycleDay, dayKey, demoState, moduleKeys, type ModuleKey, type State, type Theme, type Update } from './model'
import { exportWorkspace, parseWorkspace, saveWorkspace } from './storage'
import { editCycle, Today, type Page, type PageProps } from './today'
import { Trackers } from './trackers'
import { Food, Training } from './logs'
import { Money } from './money-page'
import { Board, Goals, Journal } from './projects'
import { Insights, Reviews } from './reports'

gsap.registerPlugin(ScrollTrigger)

const nav = {
  today: { label: 'Сегодня', icon: House },
  trackers: { label: 'Трекеры', icon: Grid2X2 },
  training: { label: 'Тренировки', icon: Dumbbell },
  food: { label: 'Питание', icon: Utensils },
  money: { label: 'Деньги', icon: Wallet },
  goals: { label: 'Цели', icon: Target },
  journal: { label: 'Дневник', icon: BookOpen },
  board: { label: 'Доска', icon: Image },
  reviews: { label: 'Итоги', icon: CalendarDays },
  insights: { label: 'Аналитика', icon: BarChart3 },
  settings: { label: 'Настройки', icon: Settings2 },
}
const groups = [
  { title: 'План', pages: ['today', 'goals', 'journal', 'board'] },
  { title: 'Отслеживание', pages: ['trackers', 'training', 'food', 'money'] },
  { title: 'Прогресс', pages: ['reviews', 'insights'] },
] as const
const pages = { trackers: Trackers, training: Training, food: Food, money: Money, goals: Goals, journal: Journal, board: Board, reviews: Reviews, insights: Insights }

function useToday() {
  const [today, setToday] = useState(dayKey)
  useEffect(() => {
    const refresh = () => setToday(dayKey())
    const timer = window.setInterval(refresh, 15000)
    window.addEventListener('focus', refresh)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [])
  return today
}

function useReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)'
  const [reduced, setReduced] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const media = matchMedia(query)
    const sync = () => setReduced(media.matches)
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  return reduced
}

export function App({ initial }: { initial: { state: State; error: boolean } }) {
  const [real, setReal] = useState(initial.state)
  const realRef = useRef(initial.state)
  const [demo, setDemo] = useState<State | null>(null)
  const [storageError, setStorageError] = useState(initial.error ? 'read' : '')
  const corrupted = useRef(initial.error)
  const [page, setPage] = useState<Page>('today')
  const [date, setDate] = useState<string | null>(null)
  const [dialog, setDialog] = useState<EditDialog | null>(null)
  const [menu, setMenu] = useState(false)
  const opener = useRef<HTMLElement | null>(null)
  const view = useRef<HTMLElement | null>(null)
  const today = useToday()
  const reduced = useReducedMotion()
  const lenis = useRef<Lenis | null>(null)
  const saveSequence = useRef(0)
  const state = demo ? { ...demo, theme: real.theme } : real
  const selected = date && date <= today ? date : today

  const commit = (next: State, restoring = false) => {
    realRef.current = next
    setReal(next)
    if (corrupted.current && !restoring) return
    if (restoring) corrupted.current = false
    const sequence = ++saveSequence.current
    const report = (saved: boolean) => {
      if (sequence === saveSequence.current) setStorageError(saved ? '' : 'write')
    }
    const result = saveWorkspace(next)
    if (typeof result === 'boolean') report(result)
    else void result.then(report)
  }
  const update: Update = (edit) => {
    if (demo) setDemo((current) => current && edit(current))
    else commit(edit(realRef.current))
  }
  const themeTransition = useRef<ViewTransition | null>(null)
  const setTheme = (theme: Theme) => {
    if (realRef.current.theme === theme) return
    const change = () => commit({ ...realRef.current, theme })
    if (reduced || !document.startViewTransition) { change(); return }
    themeTransition.current?.skipTransition()
    themeTransition.current = document.startViewTransition(() => flushSync(change))
  }

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', real.theme === 'dark')
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', real.theme === 'dark' ? '#000000' : '#F2F0ED')
  }, [real.theme])

  useEffect(() => {
    if (reduced || matchMedia('(pointer: coarse)').matches) return
    const scroll = new Lenis({ lerp: 0.135, smoothWheel: true, anchors: false })
    lenis.current = scroll
    const tick = (time: number) => scroll.raf(time * 1000)
    scroll.on('scroll', ScrollTrigger.update)
    gsap.ticker.add(tick)
    return () => { gsap.ticker.remove(tick); scroll.destroy(); lenis.current = null }
  }, [reduced])

  useLayoutEffect(() => {
    lenis.current?.scrollTo(0, { immediate: true, force: true })
    window.scrollTo(0, 0)
    if (reduced || !view.current) return
    const motion = gsap.context(() => {
      for (const section of gsap.utils.toArray<HTMLElement>('[data-scroll-enter]')) {
        if (section.getBoundingClientRect().top < innerHeight) continue
        gsap.from(section, {
          y: 6, opacity: 0.78, duration: 0.32, ease: 'power3.out',
          scrollTrigger: { trigger: section, start: 'top 98%', once: true },
        })
      }
    }, view.current)
    return () => motion.revert()
  }, [page, reduced, !!demo])

  const open: OpenDialog = (next) => {
    if (!dialog) opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setDialog(next)
  }
  const close = () => {
    setDialog(null)
    requestAnimationFrame(() => { if (opener.current?.isConnected) opener.current.focus({ preventScroll: true }) })
  }
  function go(next: Page) {
    setMenu(false)
    setPage(next)
  }
  function preview() {
    setDemo(demoState(today))
    setDate(null)
    go('today')
  }
  function leavePreview() {
    setDemo(null)
    setDate(null)
    go('today')
  }
  const props: PageProps = { state, update, open, today }
  const Content = page !== 'today' && page !== 'settings' ? pages[page] : null
  const themeName = real.theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'
  function navButton(key: Page) {
    const { icon: Icon, label } = nav[key]
    return <button type="button" className="nav-item" key={key} aria-current={page === key ? 'page' : undefined} onClick={() => go(key)}><Icon /><span>{uiText(label)}</span></button>
  }
  return <div className="app-shell">
    <a className="skip-link" href="#workspace-main">{uiText('К содержимому')}</a>
    <aside className={`sidebar ${menu ? 'menu-open' : ''}`} aria-label="Боковая панель">
      <button type="button" className="wordmark" aria-label="Grow, сегодня" onClick={() => go('today')}><span className="mark"><ArrowUpRight /></span><span>Grow</span></button>
      <nav aria-label="Разделы приложения" className="nav-groups" data-lenis-prevent>
        {groups.map(({ title, pages: links }) => {
          const visible = links.filter((key) => key === 'today' || !state.hidden.includes(key))
          return visible.length > 0 && <div key={title} className="nav-group"><p>{title}</p>{visible.map(navButton)}</div>
        })}
      </nav>
      <div className="sidebar-bottom">
        {navButton('settings')}
        <div className="local-status"><CircleDot /> <span>{uiText(demo ? 'Демонстрация' : 'На этом устройстве')}</span></div>
      </div>
    </aside>
    <button className="menu-backdrop" type="button" aria-label="Закрыть меню" aria-hidden={!menu} tabIndex={menu ? 0 : -1} data-open={menu || undefined} onClick={() => setMenu(false)} />
    <div className="workspace">
      <header className="topbar">
        <div className="topbar-path"><Button className="mobile-menu" size="icon" variant="ghost" aria-label="Меню" aria-expanded={menu} onClick={() => setMenu(!menu)}><Menu /></Button>
          <span>Моё пространство</span><span aria-hidden="true">/</span><strong>{nav[page].label}</strong>
        </div>
        <div className="topbar-tools">{demo && <Button variant="outline" size="sm" onClick={leavePreview}>Закрыть пример</Button>}
          {page === 'today' && <DateControl value={selected} setValue={(key) => setDate(key === today ? null : key)} />}
          <Button size="icon" variant="ghost" aria-label={themeName} title={themeName} onClick={() => setTheme(real.theme === 'dark' ? 'light' : 'dark')}>{real.theme === 'dark' ? <Sun /> : <Moon />}</Button>
        </div>
      </header>
      <main className="workspace-main" id="workspace-main" tabIndex={-1} ref={view}>
        {storageError && <Alert variant="destructive" className="storage-alert"><CircleAlert /><AlertTitle>{uiText(storageError === 'read' ? 'Не удалось прочитать локальный файл' : 'Изменения пока не записаны')}</AlertTitle>
          <AlertDescription>{uiText(storageError === 'read' ? 'Исходный файл сохранён. Данные можно восстановить из резервной копии в настройках' : 'Можно скачать резервную копию из настроек или повторить сохранение')}
            {storageError === 'write' && <Button variant="outline" size="sm" onClick={() => commit(realRef.current, corrupted.current)}>Повторить</Button>}</AlertDescription>
        </Alert>}
        {demo && <div className="demo-strip"><Badge variant="secondary">Пример</Badge><span>{uiText('Можно попробовать функции на демонстрационных данных')}</span><button type="button" className="text-action" onClick={leavePreview}>{uiText('К моим данным')} <ArrowUpRight /></button></div>}
        {page === 'today' && <Today {...props} selected={selected} go={go} reduced={reduced} />}
        {Content && <Content {...props} />}
        {page === 'settings' && <Preferences {...props} demo={!!demo} setTheme={setTheme} preview={preview} leavePreview={leavePreview} restore={(next) => { commit(next, true); setDemo(null); setDate(null); go('today') }} />}
      </main>
    </div>
    <Modal dialog={dialog} close={close} />
  </div>
}

function Preferences({ state, update, open, today, demo, setTheme, preview, leavePreview, restore }: PageProps & {
  demo: boolean; setTheme: (theme: Theme) => void; preview: () => void; leavePreview: () => void; restore: (state: State) => void
}) {
  const fileInput = useRef<HTMLInputElement | null>(null)
  const [importError, setImportError] = useState('')
  const [backupStatus, setBackupStatus] = useState('')
  const [exporting, setExporting] = useState(false)
  async function exportData() {
    setBackupStatus('')
    setExporting(true)
    try {
      const result = await exportWorkspace(state)
      if (result === 'saved') setBackupStatus('Резервная копия сохранена')
      if (result === 'error') setBackupStatus('Не удалось сохранить резервную копию')
    } catch { setBackupStatus('Не удалось сохранить резервную копию') }
    finally { setExporting(false) }
  }
  async function importData(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setImportError('')
    try {
      if (file.size > 32 * 1024 * 1024) throw new Error('size')
      const next = parseWorkspace(await file.text())
      open({ title: 'Восстановить резервную копию?', description: 'Текущие записи будут заменены данными из этого файла', body: (close) => <div className="panel-actions">
        <Button variant="outline" onClick={close}>Отмена</Button><Button onClick={() => { restore(next); close() }}>Восстановить</Button>
      </div> })
    } catch { setImportError('Выбери корректную резервную копию Grow размером до 32 МБ') }
  }
  return <>
    <ScreenTitle title="Настройки" description="Рабочее пространство" />
    <div className="two-columns">
      <Panel title="Оформление" description="Тема применяется ко всем разделам приложения">
        <Tabs value={state.theme} onValueChange={(value) => setTheme(value as Theme)}>
          <TabsList><TabsTrigger value="light"><Sun />Светлая</TabsTrigger><TabsTrigger value="dark"><Moon />Тёмная</TabsTrigger></TabsList>
        </Tabs>
      </Panel>
      <Panel title="90-дневный цикл" description={state.cycleTitle || 'Выбери цель и дату начала'}>
        <p className="settings-cycle">{uiText(state.start ? `День ${cycleDay(state, today)} из 90` : 'Цикл ещё не начат')}</p>
        <div className="panel-actions"><Button variant="outline" onClick={() => editCycle(state, update, open, today)}>{state.start ? 'Изменить цикл' : 'Начать цикл'}</Button>
          {state.start && <Button variant="ghost" onClick={() => editCycle(state, update, open, today, true)}>Новый цикл</Button>}</div>
      </Panel>
    </div>
    <Panel title="Разделы" description="Скрытые разделы можно вернуть в меню в любой момент">
      <div className="settings-modules">{moduleKeys.map((key) => {
        const { label, icon: Icon } = nav[key]
        return <div className="setting-item" key={key}><Icon /><label htmlFor={`view-${key}`}>{uiText(label)}</label>
          <Switch id={`view-${key}`} checked={!state.hidden.includes(key)} onCheckedChange={(enabled) => update((value) => ({ ...value, hidden: enabled ? value.hidden.filter((item) => item !== key) : [...value.hidden, key as ModuleKey] }))} /></div>
      })}</div>
    </Panel>
    <Panel title="Локальные данные" description="Резервная копия сохраняется в файл JSON">
      <div className="panel-actions">
        <Button variant="outline" disabled={demo || exporting} onClick={exportData}><Download data-icon="inline-start" />Сохранить копию</Button>
        <Button variant="outline" disabled={demo} onClick={() => fileInput.current?.click()}><Upload data-icon="inline-start" />{uiText('Восстановить из файла')}</Button>
        <Button variant="ghost" onClick={demo ? leavePreview : preview}>{uiText(demo ? 'Вернуться к моим данным' : 'Открыть пример')}</Button>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={importData} />
      </div>
      {importError && <p className="error-text" role="alert">{uiText(importError)}</p>}
      {backupStatus && (backupStatus.startsWith('Не')
        ? <p className="error-text" role="status">{uiText(backupStatus)}</p>
        : <SuccessStatus>{backupStatus}</SuccessStatus>)}
      {import.meta.env.MODE === 'pwa' && <OfflineReadiness />}
    </Panel>
  </>
}

function OfflineReadiness() {
  const [ready, setReady] = useState(() => !!navigator.serviceWorker?.controller)
  useEffect(() => {
    const serviceWorker = navigator.serviceWorker
    if (!serviceWorker) return
    const sync = () => setReady(!!serviceWorker.controller)
    serviceWorker.addEventListener('controllerchange', sync)
    sync()
    return () => serviceWorker.removeEventListener('controllerchange', sync)
  }, [])
  return <p className="offline-status" role="status">{uiText(ready
    ? 'Grow готов к работе без интернета'
    : 'Для первого запуска офлайн дай Grow загрузиться с интернетом')}</p>
}
