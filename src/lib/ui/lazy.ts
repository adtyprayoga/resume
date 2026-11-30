import type { Component } from 'svelte'

/** Wraps a dynamic import so the chunk is fetched and evaluated once. */
export function loadOnce<Props extends Record<string, any>>(load: () => Promise<{ default: Component<Props> }>) {
  let pending: Promise<{ default: Component<Props> }> | undefined
  return () => {
    pending ??= load().catch((error: unknown) => {
      pending = undefined
      throw error
    })
    return pending
  }
}
