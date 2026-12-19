import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { Account } from '../api/types'
import { useLanguage } from '../i18n/language-context'
import { searchAccounts } from '../lib/accounts'

type Props = {
  /** The accounts to choose from (the journal form passes only leaf accounts). */
  accounts: readonly Account[]
  value: number | null
  onChange: (accountId: number | null) => void
  id?: string
  placeholder?: string
  invalid?: boolean
  'aria-label'?: string
  'aria-describedby'?: string
}

/**
 * A searchable account dropdown (an ARIA "combobox"). Type a code or a name in either
 * language, move with the arrow keys, Enter or Tab to choose, Escape to close.
 */
export function AccountPicker({
  accounts,
  value,
  onChange,
  id,
  placeholder = 'Code or name…',
  invalid = false,
  ...aria
}: Props) {
  const { name, otherName } = useLanguage()
  const generatedId = useId()
  const inputId = id ?? generatedId
  const listId = `${inputId}-list`

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)

  const selected = useMemo(() => accounts.find((account) => account.id === value) ?? null, [accounts, value])
  const matches = useMemo(() => searchAccounts(accounts, query), [accounts, query])
  const label = (account: Account) => `${account.code} · ${name(account.nameEn, account.nameKa)}`

  // Keep the highlighted option visible while moving with the arrow keys.
  useEffect(() => {
    if (!open) return
    const option = listRef.current?.children[active] as HTMLElement | undefined
    option?.scrollIntoView?.({ block: 'nearest' })
  }, [active, open])

  function choose(account: Account) {
    onChange(account.id)
    setOpen(false)
    setQuery('')
  }

  function openList() {
    setOpen(true)
    setQuery('')
    setActive(Math.max(0, accounts.findIndex((account) => account.id === value)))
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        if (!open) openList()
        else setActive((i) => Math.min(i + 1, matches.length - 1))
        break
      case 'ArrowUp':
        event.preventDefault()
        setActive((i) => Math.max(i - 1, 0))
        break
      case 'Enter':
        if (open && matches[active]) {
          event.preventDefault() // don't submit the form
          choose(matches[active])
        }
        break
      case 'Tab':
        if (open && query && matches[active]) choose(matches[active])
        else setOpen(false)
        break
      case 'Escape':
        if (open) {
          event.preventDefault()
          setOpen(false)
          setQuery('')
        }
        break
    }
  }

  const activeOption = open ? matches[active] : undefined

  return (
    <div className="combobox">
      <input
        id={inputId}
        type="text"
        role="combobox"
        className={invalid ? 'input invalid' : 'input'}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeOption ? `${listId}-${activeOption.id}` : undefined}
        aria-invalid={invalid || undefined}
        autoComplete="off"
        spellCheck={false}
        value={open ? query : selected ? label(selected) : ''}
        placeholder={open && selected ? label(selected) : placeholder}
        title={selected ? `${selected.code} · ${selected.nameEn} · ${selected.nameKa}` : undefined}
        onFocus={openList}
        onClick={() => {
          if (!open) openList()
        }}
        onBlur={() => {
          setOpen(false)
          setQuery('')
        }}
        onChange={(event) => {
          setQuery(event.target.value)
          setActive(0)
          setOpen(true)
        }}
        onKeyDown={onKeyDown}
        {...aria}
      />
      {open && (
        <ul id={listId} role="listbox" className="combobox-list" ref={listRef}>
          {matches.length === 0 && <li className="combobox-empty">No matching account</li>}
          {matches.map((account, index) => (
            <li
              key={account.id}
              id={`${listId}-${account.id}`}
              role="option"
              aria-selected={index === active}
              className={index === active ? 'combobox-option active' : 'combobox-option'}
              onMouseDown={(event) => event.preventDefault()} // keep focus in the input
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(account)}
            >
              <span className="code">{account.code}</span>
              <span className="combobox-names">
                <span>{name(account.nameEn, account.nameKa)}</span>
                <small>{otherName(account.nameEn, account.nameKa)}</small>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
