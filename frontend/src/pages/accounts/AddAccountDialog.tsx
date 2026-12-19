import { useState, type FormEvent } from 'react'
import { ApiError, errorMessage } from '../../api/client'
import { createAccount } from '../../api/endpoints'
import type { Account } from '../../api/types'
import { TypeBadge } from '../../components/Badges'
import { Dialog } from '../../components/Dialog'
import { Alert, Spinner } from '../../components/Feedback'
import { Field } from '../../components/Field'
import { useLanguage } from '../../i18n/language-context'
import { nextChildCode } from '../../lib/accounts'

type Props = {
  /** The account to add under, or null when the dialog is closed. */
  parent: Account | null
  accounts: readonly Account[]
  onClose: () => void
  onCreated: (account: Account) => void
}

export function AddAccountDialog({ parent, accounts, onClose, onCreated }: Props) {
  return (
    <Dialog open={parent !== null} onClose={onClose} title="New sub-account">
      {/* The form only exists while the dialog is open, so it starts empty every time. */}
      {parent && <AddAccountForm parent={parent} accounts={accounts} onClose={onClose} onCreated={onCreated} />}
    </Dialog>
  )
}

const MAX_NAME = 255

function AddAccountForm({ parent, accounts, onClose, onCreated }: Props & { parent: Account }) {
  const { name } = useLanguage()
  const [nameEn, setNameEn] = useState('')
  const [nameKa, setNameKa] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const check = (value: string) =>
    !value.trim() ? 'Required.' : value.trim().length > MAX_NAME ? `At most ${MAX_NAME} characters.` : null
  const enError = fieldErrors.nameEn ?? (submitted ? check(nameEn) : null)
  const kaError = fieldErrors.nameKa ?? (submitted ? check(nameKa) : null)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    setServerError(null)
    setFieldErrors({})
    if (check(nameEn) || check(nameKa)) return
    setBusy(true)
    try {
      const created = await createAccount({ parentId: parent.id, nameEn: nameEn.trim(), nameKa: nameKa.trim() })
      onCreated(created)
    } catch (err) {
      setBusy(false)
      if (err instanceof ApiError) setFieldErrors(err.fieldErrors)
      setServerError(errorMessage(err))
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <dl className="add-account-summary">
        <div>
          <dt>Parent</dt>
          <dd>
            <span className="code">{parent.code}</span> {name(parent.nameEn, parent.nameKa)}
          </dd>
        </div>
        <div>
          <dt>New code</dt>
          <dd>
            <span className="code">{nextChildCode(parent, accounts)}</span>
          </dd>
        </div>
        <div>
          <dt>Type</dt>
          <dd>
            <TypeBadge type={parent.type} /> <span className="muted small">inherited from the parent</span>
          </dd>
        </div>
      </dl>
      {serverError && <Alert kind="error">{serverError}</Alert>}
      <Field label="Name in English" error={enError} hint="For example: TBC Bank GEL">
        <input className="input" data-autofocus value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
      </Field>
      <Field label="Name in Georgian" error={kaError} hint="მაგალითად: თიბისი ბანკი ლარი">
        <input className="input" lang="ka" value={nameKa} onChange={(e) => setNameKa(e.target.value)} />
      </Field>
      <div className="dialog-footer">
        <button type="button" className="btn" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy && <Spinner small />}
          Create account
        </button>
      </div>
    </form>
  )
}
