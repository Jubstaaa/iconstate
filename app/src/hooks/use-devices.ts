import { useEffect, useState } from 'react'

import type { Device } from '../lib/core.types'

import { listDevices } from '../lib/core'

const POLL_MS = 3000

export function useDevices(): string | undefined {
    const [devices, setDevices] = useState<Device[]>([])
    const serial = devices[0]?.serial

    useEffect(() => {
        if (serial) {
            return
        }

        let watching = true

        const look = async () => {
            try {
                const found = await listDevices()

                if (watching && found.length) {
                    setDevices(found)
                }
            } catch {
                return
            }
        }

        void look()
        const timer = window.setInterval(() => {
            void look()
        }, POLL_MS)

        return () => {
            watching = false
            window.clearInterval(timer)
        }
    }, [serial])

    return serial
}
