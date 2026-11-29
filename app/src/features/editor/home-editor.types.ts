import type { IconManifest } from '../../lib/core.types'
import type { Action, EditorState, Limits, Position } from './editor.types'

export interface EditorCommands {
    busy: boolean
    canUndoWrite: boolean
    dirty: boolean
    onDiscard: () => void
    onPropose: (lookUp: boolean) => void
    onReload: () => void
    onReview: () => void
    onSaveRules: () => void
    onUndoWrite: () => void
}

export interface Hint {
    id: string
    side: 'onto' | Position
}

export interface HomeEditorProps {
    aspect: number
    commands: EditorCommands
    dispatch: (action: Action) => void
    icons: IconManifest
    limits: Limits
    offline: string
    onSelectionChange: (selection: Set<string>) => void
    selection: Set<string>
    state: EditorState
}
