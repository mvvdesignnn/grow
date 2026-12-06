import { useId, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Check, Plus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Field, FieldLabel, FieldGroup } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { uiText } from '@/lib/typography'
import { dayKey, shift, dateLabel } from './model'

export type EditDialog = { title: string; description?: string; body: (close: () => void) => ReactNode }
export type OpenDialog = (dialog: EditDialog) => void

export function SuccessStatus({ children }: { children: ReactNode }) {
  return <Badge variant="outline" className="success-status" role="status"><Check data-icon="inline-start" />{typeof children === 'string' ? uiText(children) : children}</Badge>
}

export function Modal({ dialog, close }: { dialog: EditDialog | null; close: () => void }) {
  const [last, setLast] = useState<EditDialog | null>(null)
  if (dialog && last !== dialog) setLast(dialog)
  const displayed = dialog ?? last
  if (!displayed) return null
  return <Dialog open={!!dialog} onOpenChange={(open) => { if (!open) close() }}>
    <DialogContent className="editor" data-lenis-prevent>
      <DialogHeader>
        <DialogTitle>{uiText(displayed.title)}</DialogTitle>
        <DialogDescription className={displayed.description ? undefined : 'sr-only'}>{uiText(displayed.description || 'Редактирование записи')}</DialogDescription>
      </DialogHeader>
      {displayed.body(close)}
    </DialogContent>
  </Dialog>
}

export function TextField({ label, multiline, placeholder, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; multiline?: boolean }) {
  const id = useId()
  const hint = placeholder === undefined ? undefined : uiText(placeholder)
  return <Field className="app-field">
    <FieldLabel htmlFor={id}>{uiText(label)}</FieldLabel>
    {multiline
      ? <Textarea id={id} name={props.name} defaultValue={String(props.defaultValue ?? '')} placeholder={hint} required={props.required} maxLength={props.maxLength ?? 10000} />
      : <Input id={id} maxLength={250} placeholder={hint} {...props} />}
  </Field>
}

export function SelectField({ name, label, options, value, onValueChange }: {
  name: string; label: string; options: string[]; value?: string; onValueChange?: (value: string) => void
}) {
  const id = useId()
  return <Field className="app-field"><FieldLabel id={`${id}-label`} htmlFor={id}>{uiText(label)}</FieldLabel>
    <Select name={name} defaultValue={value ?? options[0]} onValueChange={(selected) => {
      if (selected !== null) onValueChange?.(selected)
    }}>
      <SelectTrigger id={id} aria-labelledby={`${id}-label`}><SelectValue /></SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start" sideOffset={6} data-lenis-prevent>
        <SelectGroup>{options.map((option) => <SelectItem key={option} value={option}>{uiText(option)}</SelectItem>)}</SelectGroup>
      </SelectContent>
    </Select>
  </Field>
}

export function Form({ children, submit, close, label = 'Сохранить', extra }: {
  children: ReactNode; submit: (data: FormData) => boolean | void | Promise<boolean | void>; close?: () => void; label?: string; extra?: ReactNode
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    if (Array.from(data.values()).some((value) => typeof value === 'string' && value !== '' && !value.trim())) {
      setError('Используй хотя бы один символ кроме пробела')
      return
    }
    setBusy(true)
    try {
      const saved = await submit(data)
      if (saved !== false) close?.()
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Не удалось сохранить запись')
    } finally { setBusy(false) }
  }
  return <form onSubmit={handleSubmit} className="editor-form">
    <FieldGroup>{children}</FieldGroup>
    {error && <p className="error-text" role="alert">{uiText(error)}</p>}
    <DialogFooter className="form-actions">
      {extra}
      {close && <Button variant="outline" type="button" onClick={close}>Отмена</Button>}
      <Button type="submit" disabled={busy}>{uiText(label)}</Button>
    </DialogFooter>
  </form>
}

export const readText = (data: FormData, name: string) => String(data.get(name) ?? '').trim()
export const readNumber = (data: FormData, name: string) => readText(data, name) === '' ? null : Number(readText(data, name))

export function ScreenTitle({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <header className="screen-title">
    <div>{description && <p className="screen-kicker">{uiText(description)}</p>}<h1>{uiText(title)}</h1></div>
    {children && <div className="screen-actions">{children}</div>}
  </header>
}

export function Panel({ title, description, action, children, className = '' }: { title: ReactNode; description?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return <Card className={`panel ${className}`}>
    <CardHeader className="panel-heading">
      <div><CardTitle>{typeof title === 'string' ? uiText(title) : title}</CardTitle>{description && <CardDescription>{typeof description === 'string' ? uiText(description) : description}</CardDescription>}</div>
      {action}
    </CardHeader>
    <CardContent>{children}</CardContent>
  </Card>
}

export function EmptyState({ title, description, action, onAction, compact = false }: { title: string; description?: string; action?: string; onAction?: () => void; compact?: boolean }) {
  return <Empty className={compact ? 'compact-empty' : 'module-empty'}>
    <EmptyHeader><EmptyTitle>{uiText(title)}</EmptyTitle>{description && <EmptyDescription>{uiText(description)}</EmptyDescription>}</EmptyHeader>
    {action && <EmptyContent><Button variant="outline" onClick={onAction}><Plus data-icon="inline-start" />{uiText(action)}</Button></EmptyContent>}
  </Empty>
}

export function DateControl({ value, setValue }: { value: string; setValue: (key: string) => void }) {
  const today = dayKey()
  return <div className="date-control">
    <Button size="icon" aria-label="Предыдущий день" variant="ghost" onClick={() => setValue(shift(value, -1))}><ArrowLeft /></Button>
    <label className="date-picker">
      <span>{uiText(dateLabel(value))}</span>
      <input type="date" aria-label="Выбрать дату" value={value} max={today} onChange={(event) => {
        if (event.target.value && event.target.value <= today) setValue(event.target.value)
      }} />
    </label>
    <Button size="icon" aria-label="Следующий день" variant="ghost" disabled={value >= today} onClick={() => setValue(shift(value, 1))}><ArrowRight /></Button>
  </div>
}

export function confirmRemoval(open: OpenDialog, title: string, remove: () => void, description = 'Это действие нельзя отменить') {
  open({ title, description, body: (close) => <DialogFooter>
    <Button variant="outline" onClick={close}>Отмена</Button>
    <Button variant="destructive" onClick={() => { remove(); close() }}>Удалить</Button>
  </DialogFooter> })
}
