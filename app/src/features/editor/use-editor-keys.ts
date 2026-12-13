import { useEffect } from 'react'

import type { Action } from './editor.types'

interface KeyOptions {
    dispatch: (action: Action) => void
    onClear: () => void
    onGroup: () => void
}

export function useEditorKeys({ dispatch, onClear, onGroup }: KeyOptions) {
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.target instanceof HTMLInputElement) {
                return
            }

            if (event.key === 'Escape') {
                onClear()
            }

            if (event.key === 'g' && (event.metaKey || event.ctrlKey)) {
                event.preventDefault()
                onGroup()
            }

            if (event.key === 'z' && (event.metaKey || event.ctrlKey)) {
                event.preventDefault()
                dispatch({ type: event.shiftKey ? 'redo' : 'undo' })
            }
        }

        window.addEventListener('keydown', onKey)

        return () => {
            window.removeEventListener('keydown', onKey)
        }
    }, [dispatch, onClear, onGroup])
}
