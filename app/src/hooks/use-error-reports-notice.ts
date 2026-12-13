import { useEffect } from 'react'
import { toast } from 'sonner'

import { onErrorReportsChange } from '../lib/core'
import { describeErrorReportsChange } from '../lib/error-reports'

export function useErrorReportsNotice() {
    useEffect(() => {
        const unlisten = onErrorReportsChange(change => {
            const { failed, message } = describeErrorReportsChange(change)

            if (failed) {
                toast.error(message)
            } else {
                toast(message)
            }
        })

        return () => {
            void unlisten.then(stop => {
                stop()
            })
        }
    }, [])
}
