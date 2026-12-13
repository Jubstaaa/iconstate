import { useEffect } from 'react'
import { toast } from 'sonner'

import { getErrorMessage } from '../lib/core'
import { checkForUpdate, type PendingUpdate } from '../lib/update'

const offerUpdate = (found: PendingUpdate) => {
    toast(`IconState ${found.version} is out`, {
        action: {
            label: 'Install',
            onClick: () => {
                const id = toast.loading('Downloading the update…')

                found
                    .install(fraction =>
                        toast.loading(
                            `Downloading the update — ${Math.round(fraction * 100)}%`,
                            { id }
                        )
                    )
                    .catch((cause: unknown) =>
                        toast.error(getErrorMessage(cause), { id })
                    )
            },
        },
        duration: Infinity,
    })
}

export function useUpdateCheck() {
    useEffect(() => {
        checkForUpdate()
            .then(found => {
                if (found) {
                    offerUpdate(found)
                }
            })
            .catch(() => undefined)
    }, [])
}
