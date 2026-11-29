import { useCallback, useState } from 'react'

import type { ContextMenuState } from './context-menu.types'
import type { Action, Layout, Limits } from './editor.types'
import type { EditorCommands } from './home-editor.types'

import { buildMenuItems } from './menu-items'

interface EditorMenuInput {
    commands: EditorCommands
    dispatch: (action: Action) => void
    layout: Layout
    limits: Limits
    onGroup: () => void
    onOpenFolder: (id: string) => void
    selection: Set<string>
}

export function useEditorMenu({
    commands,
    dispatch,
    layout,
    limits,
    onGroup,
    onOpenFolder,
    selection,
}: EditorMenuInput) {
    const [menu, setMenu] = useState<ContextMenuState | null>(null)

    const openMenu = useCallback(
        (event: React.MouseEvent, id?: string, page?: number) => {
            event.preventDefault()
            event.stopPropagation()

            setMenu({
                items: buildMenuItems({
                    commands,
                    dispatch,
                    id,
                    layout,
                    limits,
                    onGroup,
                    onOpenFolder,
                    page,
                    selection,
                }),
                x: event.clientX,
                y: event.clientY,
            })
        },
        [commands, dispatch, onGroup, onOpenFolder, layout, limits, selection]
    )

    const closeMenu = useCallback(() => {
        setMenu(null)
    }, [])

    return { closeMenu, menu, openMenu }
}
