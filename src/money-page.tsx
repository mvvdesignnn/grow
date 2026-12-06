import { useState } from 'react'
import { ArrowDownLeft, ArrowLeft, ArrowRight, ArrowUpRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { uiText } from '@/lib/typography'
import { confirmRemoval, EmptyState, Form, Panel, readText, ScreenTitle, SelectField, TextField } from './common'
import { dateLabel, monthLabel, monthStart, newId, replaceById, shiftMonth, type MoneyEntry, type MoneyKind, type MoneyLimit } from './model'
import { categoryKey, categoryName, moneyChange, moneyLabel, monthMoney, readKopecks } from './money'
import type { PageProps } from './today'

const kinds = { income: 'Доход', expense: 'Расход' } as const
const defaults: Record<MoneyKind, string[]> = {
  income: ['Зарплата', 'Подработка', 'Подарки', 'Другое'],
  expense: ['Продукты', 'Кафе и доставка', 'Транспорт', 'Дом', 'Здоровье', 'Спорт', 'Связь и подписки', 'Развлечения', 'Другое'],
}
const customCategory = 'Своя категория'
const chooseCategory = 'Выбрать категорию'

function categoryOptions(options: string[]) {
  return Array.from(new Map(options.map((option) => [categoryKey(option), option])).values())
    .filter((name) => name !== customCategory && name !== chooseCategory)
}

function CategoryField({ options, initial, onSelect }: { options: string[]; initial?: string; onSelect?: (category: string) => void }) {
  const selected = initial ? (options.includes(initial) ? initial : customCategory) : chooseCategory
  const [category, setCategory] = useState(selected)
  return <>
    <SelectField name="category" label="Категория" options={[chooseCategory, ...options, customCategory]} value={category} onValueChange={(value) => {
      setCategory(value)
      onSelect?.(value === customCategory || value === chooseCategory ? '' : value)
    }} />
    {category === customCategory && <TextField name="custom-category" label="Название категории" maxLength={80}
      required defaultValue={selected === customCategory ? initial : ''} />}
  </>
}

function readCategory(data: FormData) {
  const choice = readText(data, 'category')
  const value = categoryName(choice === customCategory ? readText(data, 'custom-category') : choice)
  if (!value || choice === chooseCategory) throw new Error('Выбери категорию')
  return value
}

function AmountField({ initial }: { initial?: number }) {
  return <TextField name="amount" label="Сумма, ₽" required inputMode="decimal" maxLength={20} autoComplete="off"
    defaultValue={initial === undefined ? '' : (initial / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} />
}

function TransactionForm({ entry, entries, date, today, save, close }: {
  entry?: MoneyEntry; entries: MoneyEntry[]; date: string; today: string; save: (item: MoneyEntry) => void; close: () => void
}) {
  const [kind, setKind] = useState<MoneyKind>(entry?.kind ?? 'expense')
  const categories = categoryOptions([...defaults[kind], ...entries.filter((item) => item.kind === kind).map((item) => item.category)])
  return <Form close={close} submit={(data) => {
    const when = readText(data, 'date')
    if (!when || when > today) throw new Error('Укажи сегодняшнюю дату или более раннюю')
    save({
      id: entry?.id ?? newId(), date: when, kind,
      category: readCategory(data), amount: readKopecks(readText(data, 'amount')), note: readText(data, 'note'),
    })
  }}>
    <SelectField name="kind" label="Тип операции" options={[kinds.expense, kinds.income]} value={kinds[kind]}
      onValueChange={(value) => setKind(value === kinds.income ? 'income' : 'expense')} />
    <div className="two-columns">
      <AmountField initial={entry?.amount} />
      <TextField name="date" label="Дата" type="date" required max={today} defaultValue={entry?.date ?? date} />
    </div>
    <CategoryField key={kind} options={categories} initial={entry?.kind === kind ? entry.category : undefined} />
    <TextField name="note" label="Комментарий" defaultValue={entry?.note} />
  </Form>
}

function LimitForm({ categories, limits, initial, save, close }: {
  categories: string[]; limits: MoneyLimit[]; initial?: string; save: (category: string, amount: number | null) => void; close: () => void
}) {
  const [category, setCategory] = useState(initial ?? '')
  const current = limits.find((limit) => categoryKey(limit.category) === categoryKey(category))
  return <Form close={close} submit={(data) => save(readCategory(data), readKopecks(readText(data, 'amount')))}
    extra={current && <Button variant="ghost" type="button" onClick={() => { save(current.category, null); close() }}>Убрать лимит</Button>}>
    <CategoryField options={categories} initial={initial} onSelect={setCategory} />
    <AmountField key={category} initial={current?.amount} />
  </Form>
}

function Change({ amount, previous }: { amount: number; previous: number }) {
  const percent = moneyChange(amount, previous)
  if (percent === null) return null
  const signed = percent < 0 ? `−${-percent}` : percent > 0 ? `+${percent}` : '0'
  return <small className="money-change">{uiText(`${signed}% к прошлому месяцу`)}</small>
}

export function Money({ state, update, open, today }: PageProps) {
  const [selected, setSelected] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | MoneyKind>('all')
  const currentMonth = monthStart(today)
  const month = selected ?? currentMonth
  const data = monthMoney(state.money, state.moneyLimits, month, today)
  const top = data.expenses ? data.categories[0] : undefined
  const transactions = data.transactions.filter((item) => filter === 'all' || item.kind === filter)

  function editEntry(entry?: MoneyEntry) {
    open({
      title: entry ? 'Изменить операцию' : 'Записать операцию',
      body: (close) => <TransactionForm key={entry?.id ?? 'new'} entry={entry} entries={state.money} date={month === currentMonth ? today : month}
        today={today} close={close} save={(item) => {
          update((current) => ({ ...current, money: replaceById(current.money, item) }))
          setSelected(monthStart(item.date))
          setFilter('all')
        }} />,
    })
  }

  function editLimits(initial?: string) {
    const limits = state.moneyLimits.filter((limit) => limit.month === month)
    const categories = categoryOptions([...defaults.expense,
      ...state.money.filter((item) => item.kind === 'expense').map((item) => item.category),
      ...limits.map((limit) => limit.category)])
    open({
      title: 'Лимиты по категориям',
      description: monthLabel(month),
      body: (close) => <LimitForm key={initial ?? 'limits'} categories={categories} limits={limits} initial={initial} close={close} save={(category, amount) => {
        update((current) => {
          const otherLimits = current.moneyLimits.filter((item) => item.month !== month || categoryKey(item.category) !== categoryKey(category))
          return { ...current, moneyLimits: amount === null ? otherLimits : [...otherLimits, { month, category, amount }] }
        })
      }} />,
    })
  }

  const operations = transactions.length ? <ul className="money-lines">
    {transactions.map((entry) => <li className="money-line money-entry" key={entry.id}>
      <span className="money-entry-icon" aria-hidden="true">{entry.kind === 'income' ? <ArrowDownLeft /> : <ArrowUpRight />}</span>
      <div className="money-entry-copy">
        <span>{uiText(entry.category)}</span>
        <small>{uiText(entry.note ? `${dateLabel(entry.date)} · ${entry.note}` : dateLabel(entry.date))}</small>
      </div>
      <span className="money-line-amount">{entry.kind === 'income' ? '+' : '−'}{moneyLabel(entry.amount)}</span>
      <div className="money-entry-actions">
        <Button variant="ghost" size="icon" onClick={() => editEntry(entry)} aria-label={uiText(`Изменить операцию: ${entry.category}`)}><Pencil /></Button>
        <Button variant="ghost" size="icon" onClick={() => confirmRemoval(open, 'Удалить операцию?',
          () => update((current) => ({ ...current, money: current.money.filter((item) => item.id !== entry.id) })))}
          aria-label={uiText(`Удалить операцию: ${entry.category}`)}><Trash2 /></Button>
      </div>
    </li>)}
  </ul> : <EmptyState title={filter === 'income' ? 'Пока нет доходов' : filter === 'expense' ? 'Пока нет расходов' : 'Пока нет операций'}
    description={data.transactions.length ? undefined : 'Запиши доход или расход, чтобы увидеть его здесь'} compact />

  return <>
    <ScreenTitle title="Деньги">
      <Button onClick={() => editEntry()}><Plus data-icon="inline-start" />Записать</Button>
    </ScreenTitle>
    <Panel title={<span aria-live="polite">{uiText(monthLabel(month))}</span>} className="money-summary"
      action={<div className="panel-actions money-month-control">
        <Button size="icon" variant="ghost" aria-label="Предыдущий месяц" disabled={month <= '0001-01-01'} onClick={() => setSelected(shiftMonth(month, -1))}><ArrowLeft /></Button>
        <Button size="icon" variant="ghost" aria-label="Следующий месяц" disabled={month >= currentMonth} onClick={() => setSelected(shiftMonth(month, 1))}><ArrowRight /></Button>
      </div>}>
      <dl className="money-totals">
        <div><dt>Доходы</dt><dd>{moneyLabel(data.income)}</dd></div>
        <div><dt>Расходы</dt><dd>{moneyLabel(data.expenses)}
          <Change amount={data.expenses} previous={data.previousExpenses} /></dd></div>
        <div><dt>Остаток</dt><dd>{moneyLabel(data.income - data.expenses)}</dd></div>
      </dl>
      <dl className="money-forecast">
        {month === currentMonth && <div><dt>Прогноз до конца месяца</dt><dd>{data.expenses ? uiText(`≈ ${moneyLabel(data.forecast)}`) : '—'}</dd></div>}
        <div><dt>Расходы в день</dt><dd>{data.expenses ? moneyLabel(data.daily) : '—'}</dd></div>
        <div><dt>Больше всего</dt><dd>{top ? uiText(`${top.name} · ${Math.round(top.spent / data.expenses * 100)}%`) : '—'}</dd></div>
      </dl>
    </Panel>
    <div className="money-details">
      <Panel title="Расходы по категориям" action={<Button variant="outline" onClick={() => editLimits()}>Лимиты</Button>}>
        {data.categories.length ? <ul className="money-lines">
          {data.categories.map(({ name, spent, limit, previous }) => <li key={categoryKey(name)} className="money-category">
            <div className="money-line">
              <span>{uiText(name)}</span>
              {limit === null ? <span className="money-line-amount">{moneyLabel(spent)}</span> :
                <Button variant="ghost" size="sm" className="money-limit-value" aria-label={uiText(`Изменить лимит: ${name}`)} onClick={() => editLimits(name)}>
                  <span>{moneyLabel(spent)}</span><small>{uiText(`из ${moneyLabel(limit)}`)}</small>
                </Button>}
            </div>
            <Change amount={spent} previous={previous} />
            {limit !== null && <>
              <Progress className="money-limit" data-exceeded={spent > limit || undefined} value={Math.min(spent, limit)} max={limit}
                aria-label={uiText(`Лимит: ${name}`)} aria-valuetext={uiText(`${moneyLabel(spent)} из ${moneyLabel(limit)}`)} />
              {spent > limit && <small className="money-limit-warning">Превышение на {moneyLabel(spent - limit)}</small>}
            </>}
          </li>)}
        </ul> : <EmptyState title="Пока нет расходов" description="Здесь появятся суммы по категориям" compact />}
      </Panel>
      <Panel title="Операции" className="money-operations">
        {data.transactions.length ? <Tabs value={filter} onValueChange={setFilter}>
          <TabsList><TabsTrigger value="all">Все</TabsTrigger><TabsTrigger value="income">Доходы</TabsTrigger><TabsTrigger value="expense">Расходы</TabsTrigger></TabsList>
          <TabsContent value={filter}>{operations}</TabsContent>
        </Tabs> : operations}
      </Panel>
    </div>
  </>
}
