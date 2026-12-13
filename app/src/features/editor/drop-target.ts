import type { FolderSlot, Position } from './editor.types'

export type DropTarget =
    | { id: string; kind: 'infolder' }
    | { id: string; kind: 'onto' }
    | { kind: 'cell'; page: number }
    | { kind: 'dock' }

export const dockId = (page: number, id: string): string => `d${page}/${id}`

export const isWideTarget = (id: string): boolean =>
    id.startsWith('page:') || id.startsWith('infolder:')

export const bareId = (id: string): string => id.replace(/^d\d+\//, '')

export const parseDropTarget = (id: string): DropTarget | null => {
    const [head, ...rest] = id.split(':')

    if (head === 'cell' || head === 'page') {
        return { kind: 'cell', page: Number(rest[0]) }
    }

    if (head === 'dock') {
        return { kind: 'dock' }
    }

    if (head === 'infolder') {
        return { id: rest.slice(0, -1).join(':'), kind: 'infolder' }
    }

    if (head === 'onto') {
        return { id: rest.join(':'), kind: 'onto' }
    }

    return null
}

export const panelTarget = (folder: FolderSlot): string =>
    `infolder:${folder.id}:${folder.apps.length}`

export interface Box {
    left: number
    width: number
}

export const sideOf = (dragged: Box | null, over: Box): 'onto' | Position => {
    if (!dragged) {
        return 'onto'
    }

    const ratio = (dragged.left + dragged.width / 2 - over.left) / over.width

    if (ratio < 0.32) {
        return 'before'
    }

    if (ratio > 0.68) {
        return 'after'
    }

    return 'onto'
}
