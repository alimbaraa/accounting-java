import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { journalEntry } from '../test/fixtures'
import { logIn, mockApi, renderApp } from '../test/utils'

describe('journal entry page', () => {
  it('reverses an entry after asking first', async () => {
    logIn()
    const original = journalEntry(5, '2026-12-05', 'Office rent', [[9, '1200.00', 0], [4, 0, '1200.00']])
    const reversal = journalEntry(6, '2026-12-19', 'Reversal of entry #5: Office rent', [[9, 0, '1200.00'], [4, '1200.00', 0]], 5)
    const { calls } = mockApi(({ method, path }) => {
      if (path === '/journal-entries/5') return { body: original }
      if (path === '/journal-entries/6') return { body: reversal }
      if (method === 'POST' && path === '/journal-entries/5/reverse') return { status: 201, body: reversal }
      if (path.startsWith('/journal-entries?')) return { body: [original] }
    })
    const { user } = renderApp('/journal/5')

    await user.click(await screen.findByRole('button', { name: 'Reverse…' }))
    const dialog = screen.getByRole('dialog', { name: 'Reverse entry #5?' })
    expect(calls.some((call) => call.method === 'POST')).toBe(false) // nothing happens before the confirmation
    await user.click(within(dialog).getByRole('button', { name: 'Reverse entry' }))

    expect(await screen.findByRole('heading', { name: 'Entry #6' })).toBeInTheDocument()
    expect(screen.getByText('This entry reverses entry #5')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reverse…' })).not.toBeInTheDocument()
  })

  it('shows when an entry was already reversed', async () => {
    logIn()
    const original = journalEntry(5, '2026-12-05', 'Office rent', [[9, '1200.00', 0], [4, 0, '1200.00']])
    const reversal = journalEntry(6, '2026-12-19', 'Reversal of entry #5: Office rent', [[9, 0, '1200.00'], [4, '1200.00', 0]], 5)
    mockApi(({ path }) => {
      if (path === '/journal-entries/5') return { body: original }
      if (path.startsWith('/journal-entries?')) return { body: [reversal, original] }
    })
    renderApp('/journal/5')

    expect(await screen.findByText('Reversed by entry #6 on 19 Dec 2026')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reverse…' })).not.toBeInTheDocument()
  })

  it('says so when the entry does not exist', async () => {
    logIn()
    mockApi(({ path }) =>
      path === '/journal-entries/404' ? { status: 404, body: { detail: 'Journal entry not found: 404' } } : undefined,
    )
    renderApp('/journal/404')

    expect(await screen.findByText('Entry #404 doesn’t exist')).toBeInTheDocument()
  })
})
