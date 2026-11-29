import type { AppIcon, IconState } from '../../lib/core.types'

export type { Limits } from '../../lib/core.types'

export type Action =
    | { id: string; name: string; type: 'rename' }
    | { id: string; type: 'dissolve' }
    | { ids: string[]; name: string; type: 'group' }
    | { ids: string[]; ontoId: string; type: 'combine' }
    | { ids: string[]; target: Target; type: 'move' }
    | { page: number; type: 'remove-page' }
    | { state: IconState; type: 'load' }
    | { type: 'add-page' }
    | { type: 'redo' }
    | { type: 'undo' }

export interface AppSlot {
    app: AppIcon
    id: string
    kind: 'app'
}

export interface EditorState {
    future: Layout[]
    layout: Layout
    past: Layout[]
}

export interface FolderSlot {
    apps: AppSlot[]
    id: string
    kind: 'folder'
    name: string
}

export interface Layout {
    dock: Slot[]
    pages: Slot[][]
}

export type Position = 'after' | 'before'

export type Slot = AppSlot | FolderSlot

export interface Target {
    anchorId?: string | undefined
    position?: Position | undefined
    zone: Zone
}

export type Zone =
    | { id: string; kind: 'folder' }
    | { kind: 'dock' }
    | { kind: 'page'; page: number }

export const isFolderSlot = (slot: Slot): slot is FolderSlot =>
    slot.kind === 'folder'
