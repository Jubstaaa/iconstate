import { useMemo, useState } from 'react'

import type { FolderSlot, Layout } from './editor.types'

import { isFolderSlot } from './editor.types'

export function useOpenFolder(layout: Layout) {
    const [openFolderId, setOpenFolderId] = useState<null | string>(null)

    const openFolderPage = useMemo(
        () =>
            layout.pages.findIndex(slots =>
                slots.some(slot => slot.id === openFolderId)
            ),
        [layout, openFolderId]
    )

    const openFolder = useMemo<FolderSlot | null>(() => {
        if (!openFolderId) {
            return null
        }

        const found = layout.pages.flat().find(slot => slot.id === openFolderId)

        return found && isFolderSlot(found) ? found : null
    }, [layout, openFolderId])

    return { openFolder, openFolderPage, setOpenFolderId }
}
