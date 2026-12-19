import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ApiError, errorMessage } from '../api/client'
import { createJournalEntry, paths } from '../api/endpoints'
import type { Account, JournalEntry } from '../api/types'
import { AccountPicker } from '../components/AccountPicker'
import { Amount } from '../components/Amount'
import { BalanceStatus } from '../components/Badges'
import { Alert, ErrorAlert, LoadingBlock, Spinner } from '../components/Feedback'
import { Field } from '../components/Field'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { useToast } from '../components/toast-context'
import { todayIso } from '../lib/dates'
import {
  MAX_DESCRIPTION,
  balanceDraft,
  checkDraft,
  draftFromEntry,
  emptyDraft,
  isBlankLine,
  mapServerErrors,
  newLine,
  toRequest,
  type EntryDraft,
  type LineDraft,
  type ServerErrors,
} from '../lib/journalForm'
import { formatTetri, parseAmountInput, tetriToDecimalString } from '../lib/money'
import { parentIds } from '../lib/tree'
import { useApi } from '../lib/useApi'
import { useDocumentTitle } from '../lib/useDocumentTitle'

const NO_SERVER_ERRORS: ServerErrors = { fields: {}, lines: new Map() }
const NO_ACCOUNTS: Account[] = []

export default function NewJournalEntryPage() {
  useDocumentTitle('New journal entry')
  const navigate = useNavigate()
  const toast = useToast()
  const copyFrom = (useLocation().state as { copyFrom?: JournalEntry } | null)?.copyFrom
  const [today] = useState(todayIso)
  const [draft, setDraft] = useState<EntryDraft>(() => (copyFrom ? draftFromEntry(copyFrom, today) : emptyDraft(today)))
  const [submitted, setSubmitted] = useState(false) // show mistakes only after the first try
  const [busy, setBusy] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [serverErrors, setServerErrors] = useState<ServerErrors>(NO_SERVER_ERRORS)
  const formRef = useRef<HTMLFormElement>(null)

  const accounts = useApi<Account[]>(paths.accounts())
  const all = accounts.data ?? NO_ACCOUNTS
  // Only leaf accounts can be posted to (the backend refuses parents).
  const leafAccounts = useMemo(() => {
    const parents = parentIds(all)
    return all.filter((account) => !parents.has(account.id))
  }, [all])
  const postable = useMemo(() => new Set(leafAccounts.map((account) => account.id)), [leafAccounts])

  const check = useMemo(() => checkDraft(draft, postable, today), [draft, postable, today])
  const dirty = draft.description.trim() !== '' || draft.lines.some((line) => !isBlankLine(line))

  // Ask before closing the tab or reloading with unsaved work.
  useEffect(() => {
    if (!dirty || busy) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, busy])

  function updateLine(key: number, patch: Partial<LineDraft>) {
    setDraft((d) => ({ ...d, lines: d.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)) }))
    setServerErrors((errors) => {
      if (!errors.lines.has(key)) return errors
      const lines = new Map(errors.lines)
      lines.delete(key)
      return { ...errors, lines }
    })
  }

  // A line has a debit OR a credit: typing on one side clears the other.
  function setAmount(key: number, side: 'debit' | 'credit', value: string) {
    const other = side === 'debit' ? 'credit' : 'debit'
    updateLine(key, value.trim() ? { [side]: value, [other]: '' } : { [side]: value })
  }

  // "150,5" becomes "150.50" when you leave the field.
  function tidyAmount(line: LineDraft, side: 'debit' | 'credit') {
    const tetri = parseAmountInput(line[side])
    if (tetri === null || line[side].trim() === '') return
    updateLine(line.key, { [side]: tetri === 0n ? '' : tetriToDecimalString(tetri) })
  }

  function addLine() {
    const line = newLine()
    setDraft((d) => ({ ...d, lines: [...d.lines, line] }))
    requestAnimationFrame(() => document.getElementById(`line-${line.key}-account`)?.focus())
  }

  function removeLine(key: number) {
    setDraft((d) => (d.lines.length <= 2 ? d : { ...d, lines: d.lines.filter((line) => line.key !== key) }))
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setSubmitted(true)
    setServerError(null)
    setServerErrors(NO_SERVER_ERRORS)
    if (!check.valid) {
      revealProblem()
      return
    }

    const { request, lineKeys } = toRequest(draft)
    setBusy(true)
    try {
      const created = await createJournalEntry(request)
      toast.show(`Entry #${created.id} posted`)
      navigate(`/journal/${created.id}`)
    } catch (err) {
      setBusy(false)
      setServerError(errorMessage(err))
      if (err instanceof ApiError) setServerErrors(mapServerErrors(err.fieldErrors, lineKeys))
      revealProblem()
    }
  }

  // Once the messages are on screen, put the cursor in the first field to fix
  // (or at least scroll the message into view when no single field is to blame).
  function revealProblem() {
    requestAnimationFrame(() => {
      const form = formRef.current
      if (!form) return
      const field = form.querySelector<HTMLElement>('[aria-invalid="true"]')
      if (field) field.focus()
      else form.querySelector('.alert, .field-error')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })
  }

  // Ctrl+Enter (Cmd+Enter on a Mac) posts from anywhere in the form.
  function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      formRef.current?.requestSubmit()
    }
  }

  if (accounts.error && !accounts.data) return <ErrorAlert error={accounts.error} onRetry={accounts.reload} />
  if (!accounts.data) return <LoadingBlock />

  const show = (message: string | undefined | null) => (submitted ? message : null)
  const difference = check.difference < 0n ? -check.difference : check.difference

  return (
    <>
      <PageHeader
        back={{ to: '/journal', label: 'Journal' }}
        title="New journal entry"
        subtitle={
          copyFrom
            ? `Copied from entry #${copyFrom.id}. Check the date and the amounts, then post.`
            : 'Debits must equal credits. Posted entries can’t be edited, only reversed.'
        }
      />

      <form ref={formRef} className="card entry-form" onSubmit={onSubmit} onKeyDown={onKeyDown} noValidate>
        {serverError && (
          <Alert kind="error" title="The entry was not posted">
            <p>{serverError}</p>
          </Alert>
        )}

        <div className="form-row">
          <Field label="Date" error={serverErrors.fields.entryDate ?? show(check.errors.entryDate)} className="date-field">
            <input
              type="date"
              className="input"
              max={today}
              value={draft.entryDate}
              onChange={(e) => setDraft((d) => ({ ...d, entryDate: e.target.value }))}
            />
          </Field>
          <Field
            label="Description"
            className="grow"
            hint={`${draft.description.trim().length} / ${MAX_DESCRIPTION}`}
            error={serverErrors.fields.description ?? show(check.errors.description)}
          >
            <input
              type="text"
              className="input"
              placeholder="What happened? For example: Cash sale, invoice 42"
              value={draft.description}
              onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
              autoFocus={!copyFrom}
            />
          </Field>
        </div>

        <div className="lines-editor" role="group" aria-label="Lines">
          <div className="line-grid lines-head" aria-hidden="true">
            <span className="num">#</span>
            <span>Account</span>
            <span className="num">Debit</span>
            <span className="num">Credit</span>
            <span />
          </div>

          {draft.lines.map((line, index) => {
            const lineCheck = check.lines[index]
            const error = serverErrors.lines.get(line.key) ?? show(lineCheck.error)
            const errorId = `line-${line.key}-error`
            const number = index + 1
            return (
              <div key={line.key} className={error ? 'line-grid line-row has-error' : 'line-grid line-row'}>
                <span className="num line-no">{number}</span>
                <AccountPicker
                  id={`line-${line.key}-account`}
                  accounts={leafAccounts}
                  value={line.accountId}
                  onChange={(accountId) => updateLine(line.key, { accountId })}
                  invalid={submitted && !lineCheck.blank && line.accountId === null}
                  aria-label={`Line ${number} account`}
                  aria-describedby={error ? errorId : undefined}
                />
                {(['debit', 'credit'] as const).map((side) => (
                  <label key={side} className={`amount-cell ${side}`}>
                    {/* shown only on phones, where the column headings are hidden */}
                    <span className="amount-label" aria-hidden="true">
                      {side === 'debit' ? 'Debit' : 'Credit'}
                    </span>
                    <input
                      className={lineCheck[side] === null ? 'input num invalid' : 'input num'}
                      inputMode="decimal"
                      placeholder="0.00"
                      aria-label={`Line ${number} ${side}`}
                      aria-invalid={lineCheck[side] === null || undefined}
                      value={line[side]}
                      onChange={(e) => setAmount(line.key, side, e.target.value)}
                      onBlur={() => tidyAmount(line, side)}
                    />
                  </label>
                ))}
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Remove line ${number}`}
                  title="Remove line"
                  onClick={() => removeLine(line.key)}
                  disabled={draft.lines.length <= 2}
                >
                  <Icon name="trash" />
                </button>
                {error && (
                  <p className="line-error" id={errorId}>
                    {error}
                  </p>
                )}
              </div>
            )
          })}

          <div className="line-grid lines-total">
            <span />
            <button type="button" className="btn btn-sm add-line" onClick={addLine}>
              <Icon name="plus" /> Add line
            </button>
            <span className="num total-amount debit">
              <span className="sr-only">Total debit </span>
              <Amount value={check.totalDebit} />
            </span>
            <span className="num total-amount credit">
              <span className="sr-only">Total credit </span>
              <Amount value={check.totalCredit} />
            </span>
            <span />
          </div>
        </div>

        <div className="balance-bar" aria-live="polite">
          {check.balanced ? (
            <BalanceStatus balanced okLabel={`Balanced: ${formatTetri(check.totalDebit)} on each side`} />
          ) : check.difference !== 0n ? (
            <>
              <span className="status status-critical">
                <Icon name="alert" size={14} /> {check.difference > 0n ? 'Debits' : 'Credits'} are higher by{' '}
                {formatTetri(difference)}
              </span>
              <button type="button" className="btn btn-sm" onClick={() => setDraft(balanceDraft)}>
                <Icon name="scale" /> Fill in the difference
              </button>
            </>
          ) : (
            <span className="muted">Enter the amounts. The totals update as you type.</span>
          )}
        </div>
        {(serverErrors.fields.lines ?? show(check.errors.lines)) && check.difference === 0n && (
          <p className="field-error">{serverErrors.fields.lines ?? check.errors.lines}</p>
        )}

        <div className="form-actions">
          <span className="muted small hide-sm">
            <kbd>Ctrl</kbd> + <kbd>Enter</kbd> posts the entry
          </span>
          <Link to="/journal" className="btn">
            Cancel
          </Link>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy && <Spinner small />}
            Post entry
          </button>
        </div>
      </form>
    </>
  )
}
