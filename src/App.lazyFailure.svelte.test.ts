import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import App from './App.svelte'
import { lazyDialogs } from '$components/lazyDialogs'
import { editing } from '$lib/state/editing.svelte'
import { prefs } from '$lib/state/preferences.svelte'

const MESSAGE = "That part of the app didn't load. Finish any open edit, then reload the page to get the latest version."
const toolbar = () => screen.getByRole('toolbar', { name: 'Resume actions' })

/** Holds the Import chunk until the test settles it. */
const holdImport = () => {
  const real = lazyDialogs.importDialog
  const held = { release: async (): Promise<void> => {}, fail: (): void => {} }
  vi.spyOn(lazyDialogs, 'importDialog').mockImplementationOnce(
    () => new Promise((resolve, reject) => {
      held.release = async () => { resolve(await real()) }
      held.fail = () => reject(new Error('chunk 404'))
    }) as ReturnType<typeof real>,
  )
  return held
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

const openUploadMenu = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(within(toolbar()).getByRole('button', { name: 'Upload' }))
  await user.click(screen.getByRole('menuitem', { name: 'Upload JSON' }))
}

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
  // Only the cached view can render: the loader never settles again.
  load.mockReturnValue(new Promise(() => {}) as ReturnType<typeof lazyDialogs.storybook>)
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

it('opening the story while Import is still loading cancels that Import', async () => {
  const held = holdImport()
  render(App)
  const user = userEvent.setup()
  await openUploadMenu(user)
  await user.click(within(toolbar()).getByRole('button', { name: 'Tell my story' }))
  await screen.findByRole('dialog', { name: 'Your story' })
  expect(editing.suspended).toBe(false)

  await held.release()
  await settle()
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
  expect(screen.queryByRole('dialog', { name: 'Import resume JSON' })).toBeNull()

  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  await openUploadMenu(user)
  expect(await screen.findByRole('dialog', { name: 'Import resume JSON' })).toBeInTheDocument()
})

it('a late failure from a cancelled Import neither alerts nor steals focus', async () => {
  const held = holdImport()
  render(App)
  const user = userEvent.setup()
  await openUploadMenu(user)
  await user.click(within(toolbar()).getByRole('button', { name: 'Tell my story' }))
  const story = await screen.findByRole('dialog', { name: 'Your story' })

  held.fail()
  await settle()
  expect(screen.queryByText(MESSAGE)).toBeNull()
  expect(story.contains(document.activeElement)).toBe(true)
})
