import { useCallback } from 'react'

import type { Action } from './editor.types'

interface SelectionActionsInput {
    dispatch: (action: Action) => void
    onSelectionChange: (selection: Set<string>) => void
    selection: Set<string>
}

export function useSelectionActions({
    dispatch,
    onSelectionChange,
    selection,
}: SelectionActionsInput) {
    const handleSelect = useCallback(
        (id: string, additive: boolean) => {
            if (!additive) {
                onSelectionChange(
                    selection.has(id) && selection.size === 1
                        ? new Set()
                        : new Set([id])
                )

                return
            }

            const next = new Set(selection)

            if (next.has(id)) {
                next.delete(id)
            } else {
                next.add(id)
            }

            onSelectionChange(next)
        },
        [onSelectionChange, selection]
    )

    const handleGroup = useCallback(() => {
        if (selection.size < 2) {
            return
        }

        dispatch({ ids: [...selection], name: 'New Folder', type: 'group' })
        onSelectionChange(new Set())
    }, [dispatch, onSelectionChange, selection])

    return { handleGroup, handleSelect }
}
