import { loadOnce } from '$lib/ui/lazy'

/**
 * The dialogs that leave the entry bundle. Call these at the moment of use
 * (`lazyDialogs.storybook()`), never destructured: tests replace the property.
 */
export const lazyDialogs = {
  storybook: loadOnce(() => import('./story/Storybook.svelte')),
  importDialog: loadOnce(() => import('./ImportDialog.svelte')),
}
