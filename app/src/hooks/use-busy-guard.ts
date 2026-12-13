import { useCallback, useRef, useState } from 'react'

import { getErrorMessage } from '../lib/core'
import { notifyFailed, notifyIdle } from '../lib/notify'

export type Guard = (work: () => Promise<void>) => void

export function useBusyGuard() {
    const [busy, setBusy] = useState(false)
    const working = useRef(false)

    const guard = useCallback<Guard>(work => {
        if (working.current) {
            return
        }

        setBusy(true)
        working.current = true
        work()
            .then(() => {
                notifyIdle()
            })
            .catch((cause: unknown) => {
                notifyFailed(getErrorMessage(cause))
            })
            .finally(() => {
                working.current = false
                setBusy(false)
            })
    }, [])

    return { busy, guard, working }
}
