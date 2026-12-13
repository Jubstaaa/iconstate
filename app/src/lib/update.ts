import { relaunch } from '@tauri-apps/plugin-process'
import { check } from '@tauri-apps/plugin-updater'

export interface PendingUpdate {
    install: (onProgress: (fraction: number) => void) => Promise<void>
    version: string
}

export const checkForUpdate = async (): Promise<null | PendingUpdate> => {
    const found = await check()

    if (!found) {
        return null
    }

    return {
        install: async onProgress => {
            let total = 0
            let done = 0

            await found.downloadAndInstall(event => {
                if (event.event === 'Started') {
                    total = event.data.contentLength ?? 0
                }

                if (event.event === 'Progress') {
                    done += event.data.chunkLength

                    if (total) {
                        onProgress(Math.min(done / total, 1))
                    }
                }
            })

            await relaunch()
        },
        version: found.version,
    }
}
