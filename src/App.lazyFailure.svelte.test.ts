import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import App from './App.svelte'
import { lazyDialogs } from '$components/lazyDialogs'
import { editing } from '$lib/state/editing.svelte'
import { prefs } from '$lib/state/preferences.svelte'

const MESSAGE = "That part of the app didn't load. Finish any open edit, then reload the page to get the latest version."
const toolbar = () => screen.getByRole('toolbar', { name: 'Resume actions' })

beforeEach(() => { localStorage.clear(); prefs.uiLocale = 'en'; editing.reset() })
afterEach(() => vi.restoreAllMocks())

it('closes a storybook that fails to load, explains why, and opens it on the next try', async () => {
  const load = vi.spyOn(lazyDialogs, 'storybook').mockRejectedValueOnce(new Error('chunk 404'))
  render(App)
  const user = userEvent.setup()
  await user.click(within(toolbar()).getByRole('button', { name: 'Tell my story' }))
  expect(await screen.findByText(MESSAGE)).toHaveAttribute('role', 'alert')
  const undo = within(toolbar()).getByRole('button', { name: 'Undo' })
  expect((undo.closest('.app-shell') as HTMLElement & { inert: boolean }).inert).toBe(false)
  expect(undo).toHaveFocus()
  expect(screen.queryByRole('dialog')).toBeNull()

  await user.click(within(toolbar()).getByRole('button', { name: 'Tell my story' }))
  expect(await screen.findByRole('dialog', { name: 'Your story' })).toBeInTheDocument()
  expect(screen.queryByText(MESSAGE)).toBeNull()
  expect(load).toHaveBeenCalledTimes(2)

  await user.keyboard('{Escape}')
  await user.click(within(toolbar()).getByRole('button', { name: 'Tell my story' }))
  expect(screen.getByRole('dialog', { name: 'Your story' })).toBeInTheDocument()
})

it('resumes the open draft when the import dialog fails to load, and opens it on the next try', async () => {
  vi.spyOn(lazyDialogs, 'importDialog').mockRejectedValueOnce(new Error('chunk 404'))
  render(App)
  const user = userEvent.setup()
  editing.enter()
  editing.begin({ kind: 'field', ref: { owner: 'profile', key: 'name' } })
  editing.setDraft('profile.name', 'Draft')
  await user.click(within(toolbar()).getByRole('button', { name: 'Upload' }))
  await user.click(screen.getByRole('menuitem', { name: 'Upload JSON' }))
  expect(await screen.findByText(MESSAGE)).toHaveAttribute('role', 'alert')
  expect(editing.suspended).toBe(false)
  expect(editing.active).not.toBeNull()
  expect(within(toolbar()).getByRole('button', { name: 'Upload' })).toHaveFocus()

  await user.click(within(toolbar()).getByRole('button', { name: 'Upload' }))
  await user.click(screen.getByRole('menuitem', { name: 'Upload JSON' }))
  expect(await screen.findByRole('dialog', { name: 'Import resume JSON' })).toBeInTheDocument()
  expect(screen.queryByText(MESSAGE)).toBeNull()
})
