import type { ErrorReportsChange } from './core.types'

export const describeErrorReportsChange = (change: ErrorReportsChange) =>
    'error' in change
        ? { failed: true, message: change.error }
        : {
              failed: false,
              message: `Error reports turn ${change.on ? 'on' : 'off'} the next time IconState opens`,
          }
