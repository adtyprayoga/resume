import { expect, it, vi } from 'vitest'
import type { Component } from 'svelte'
import { loadOnce } from './lazy'

const component = (() => {}) as unknown as Component<Record<string, never>>

it('imports once and shares the result', async () => {
  const load = vi.fn(async () => ({ default: component }))
  const once = loadOnce(load)
  const [first, second] = await Promise.all([once(), once()])
  expect(load).toHaveBeenCalledTimes(1)
  expect(first).toBe(second)
  await once()
  expect(load).toHaveBeenCalledTimes(1)
})

it('retries after a failed import', async () => {
  const load = vi.fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ default: component })
  const once = loadOnce(load)
  await expect(once()).rejects.toThrow('offline')
  await expect(once()).resolves.toEqual({ default: component })
  expect(load).toHaveBeenCalledTimes(2)
})
