import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { todayIso } from '../lib/dates'
import { journalEntry, testAccounts } from '../test/fixtures'
import { logIn, mockApi, renderApp, type ApiReply } from '../test/utils'

/** Opens the form, with a fake backend. postReply decides what POST /journal-entries answers. */
function openForm(postReply?: ApiReply) {
  logIn()
  const posted = journalEntry(42, todayIso(), 'Cash sale, receipt 101', [[4, '1234.50', 0], [7, 0, '1234.50']])
  const api = mockApi(({ method, path }) => {
    if (path === '/accounts') return { body: testAccounts() }
    if (method === 'POST' && path === '/journal-entries') return postReply ?? { status: 201, body: posted }
    if (path === '/journal-entries/42') return { body: posted }
    if (path.startsWith('/journal-entries?')) return { body: [posted] }
  })
  return { ...api, ...renderApp('/journal/new') }
}

describe('new journal entry', () => {
  it('posts a balanced entry with exact string amounts', async () => {
    const { user, calls } = openForm()

    await user.type(await screen.findByLabelText('Description'), 'Cash sale, receipt 101')
    await user.type(screen.getByLabelText('Line 1 account'), 'tbc')
    await user.keyboard('{Enter}')
    await user.type(screen.getByLabelText('Line 1 debit'), '1 234,5') // Georgian decimal comma
    await user.type(screen.getByLabelText('Line 2 account'), '6110')
    await user.keyboard('{Enter}')

    expect(screen.getByLabelText('Line 1 debit')).toHaveValue('1234.50') // tidied when leaving the field
    expect(screen.getByText('Debits are higher by 1,234.50')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Fill in the difference' }))
    expect(screen.getByLabelText('Line 2 credit')).toHaveValue('1234.50')
    expect(screen.getByText('Balanced: 1,234.50 on each side')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Post entry' }))

    expect(await screen.findByRole('heading', { name: 'Entry #42' })).toBeInTheDocument()
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({
      entryDate: todayIso(),
      description: 'Cash sale, receipt 101',
      lines: [
        { accountId: 4, debit: '1234.50' },
        { accountId: 7, credit: '1234.50' },
      ],
    })
  })

  it('offers only accounts that can take postings', async () => {
    const { user } = openForm()

    await user.type(await screen.findByLabelText('Line 1 account'), '12')
    const options = screen.getAllByRole('option').map((option) => option.textContent)
    expect(options).toHaveLength(1) // 1200 and 1210 have sub-accounts
    expect(options[0]).toContain('1210 0001')
  })

  it('explains what is missing instead of posting', async () => {
    const { user, calls } = openForm()

    await user.click(await screen.findByRole('button', { name: 'Post entry' }))

    expect(screen.getByText('Say what happened, for example “Cash sale”.')).toBeInTheDocument()
    expect(screen.getByText('An entry needs at least two lines.')).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'POST')).toBe(false)
    await waitFor(() => expect(screen.getByLabelText('Description')).toHaveFocus())
  })

  it('shows the server’s field errors next to the right line', async () => {
    const { user } = openForm({
      status: 400,
      body: {
        status: 400,
        detail: 'One or more fields are invalid.',
        errors: { 'lines[1].credit': 'numeric value out of bounds (<13 digits>.<2 digits> expected)' },
      },
    })

    await user.type(await screen.findByLabelText('Description'), 'Too big')
    await user.type(screen.getByLabelText('Line 1 account'), '7420')
    await user.keyboard('{Enter}')
    await user.type(screen.getByLabelText('Line 1 debit'), '5')
    await user.type(screen.getByLabelText('Line 2 account'), '1210 0001')
    await user.keyboard('{Enter}')
    await user.type(screen.getByLabelText('Line 2 credit'), '5')
    await user.click(screen.getByRole('button', { name: 'Post entry' }))

    expect(await screen.findByText('The entry was not posted')).toBeInTheDocument()
    expect(screen.getByText('One or more fields are invalid.')).toBeInTheDocument()
    expect(screen.getByText('credit: numeric value out of bounds (<13 digits>.<2 digits> expected)')).toBeInTheDocument()
  })
})
