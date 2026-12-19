import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Account, CreateAccountRequest } from '../api/types'
import { testAccounts } from '../test/fixtures'
import { logIn, mockApi, renderApp } from '../test/utils'

const emptyTrialBalance = { asOf: '2026-12-19', rows: [], totalDebit: 0, totalCredit: 0, balanced: true }

describe('chart of accounts', () => {
  it('finds accounts by their Georgian name', async () => {
    logIn()
    mockApi(({ path }) => {
      if (path === '/accounts') return { body: testAccounts() }
      if (path.startsWith('/reports/trial-balance')) return { body: emptyTrialBalance }
    })
    const { user } = renderApp('/accounts')

    await user.type(await screen.findByRole('searchbox'), 'თიბისი')

    expect(screen.getByText('TBC Bank GEL')).toBeInTheDocument()
    expect(screen.queryByText('Sales Revenue')).not.toBeInTheDocument()
  })

  it('adds a sub-account with the next free code', async () => {
    logIn()
    const accounts = testAccounts()
    const { calls } = mockApi(({ method, path, body }) => {
      if (method === 'GET' && path === '/accounts') return { body: accounts }
      if (path.startsWith('/reports/trial-balance')) return { body: emptyTrialBalance }
      if (method === 'POST' && path === '/accounts') {
        const created: Account = {
          ...(body as CreateAccountRequest),
          id: 99,
          code: '1210 0002',
          type: 'ASSET',
          system: false,
        }
        accounts.push(created)
        return { status: 201, body: created }
      }
    })
    const { user } = renderApp('/accounts')

    await user.type(await screen.findByRole('searchbox'), '1210')
    await user.click(screen.getByRole('button', { name: 'Add a sub-account under 1210' }))

    const dialog = screen.getByRole('dialog', { name: 'New sub-account' })
    expect(within(dialog).getByText('1210 0002')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Name in English')).toHaveFocus()
    await user.type(within(dialog).getByLabelText('Name in English'), 'Bank of Georgia GEL')
    await user.type(within(dialog).getByLabelText('Name in Georgian'), 'საქართველოს ბანკი ლარი')
    await user.click(within(dialog).getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Created 1210 0002 Bank of Georgia GEL')).toBeInTheDocument()
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({
      parentId: 3,
      nameEn: 'Bank of Georgia GEL',
      nameKa: 'საქართველოს ბანკი ლარი',
    })
  })

  it('explains why a top-level group takes no sub-accounts', async () => {
    logIn()
    mockApi(({ path }) => {
      if (path === '/accounts') return { body: testAccounts() }
      if (path.startsWith('/reports/trial-balance')) return { body: emptyTrialBalance }
    })
    const { user } = renderApp('/accounts')

    await user.click(await screen.findByRole('button', { name: 'Add a sub-account under 1000' }))

    expect(screen.getByText(/Top-level groups take no sub-accounts/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
