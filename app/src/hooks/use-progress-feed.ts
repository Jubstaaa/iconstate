import type { RefObject } from 'react'

import { getCurrentWindow } from '@tauri-apps/api/window'
import { useEffect, useState } from 'react'

import { onProgress } from '../lib/core'
import {
    notifyAdjusted,
    notifyDone,
    notifyFailed,
    notifyProgress,
} from '../lib/notify'
import { describeProgress } from '../lib/progress-text'

export function useProgressFeed(working: RefObject<boolean>) {
    const [status, setStatus] = useState('')
    const [device, setDevice] = useState('')
    const [system, setSystem] = useState('not connected')

    useEffect(() => {
        const unlisten = onProgress(event => {
            if (event.event === 'connected') {
                setDevice(String(event.name))
                setSystem(`iOS ${String(event.ios)}`)
            }

            const message = describeProgress(event)

            if (!message) {
                return
            }

            setStatus(message)

            if (!working.current) {
                return
            }

            if (event.event === 'error') {
                notifyFailed(message)
            } else if (event.event === 'written') {
                notifyDone('Written to the iPhone')
            } else if (event.event === 'adjusted') {
                notifyAdjusted(message)
            } else {
                notifyProgress(message)
            }
        })

        return () => {
            void unlisten.then(stop => {
                stop()
            })
        }
    }, [working])

    useEffect(() => {
        void getCurrentWindow().setTitle(
            device ? `${device} — ${system}` : 'IconState'
        )
    }, [device, system])

    return { setStatus, status }
}
