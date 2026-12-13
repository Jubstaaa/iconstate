import type {
    CollisionDetection,
    DragEndEvent,
    DragMoveEvent,
    DragStartEvent,
} from '@dnd-kit/core'

import {
    PointerSensor,
    pointerWithin,
    useSensor,
    useSensors,
} from '@dnd-kit/core'
import { useCallback, useState } from 'react'

import type { Action, FolderSlot, Layout, Slot, Target } from './editor.types'
import type { Hint } from './home-editor.types'

import {
    bareId,
    type DropTarget,
    isWideTarget,
    parseDropTarget,
    sideOf,
} from './drop-target'
import { isFolderSlot } from './editor.types'

export const zoneFor = (layout: Layout, id: string): Target['zone'] => {
    if (layout.dock.some(slot => slot.id === id)) {
        return { kind: 'dock' }
    }

    const at = layout.pages.findIndex(slots =>
        slots.some(slot => slot.id === id)
    )

    if (at >= 0) {
        return { kind: 'page', page: at }
    }

    const holder = layout.pages
        .flat()
        .filter(isFolderSlot)
        .find(folder => folder.apps.some(app => app.id === id))

    return holder
        ? { id: holder.id, kind: 'folder' }
        : { kind: 'page', page: 0 }
}

export const findSlot = (layout: Layout, id: string): null | Slot => {
    const loose = [...layout.dock, ...layout.pages.flat()].find(
        slot => slot.id === id
    )
    const inFolder = layout.pages
        .flat()
        .filter(isFolderSlot)
        .flatMap(folder => folder.apps)
        .find(app => app.id === id)

    return loose ?? inFolder ?? null
}

export const zoneOfTarget = (
    target: Exclude<DropTarget, { kind: 'onto' }>
): Target['zone'] => {
    if (target.kind === 'cell') {
        return { kind: 'page', page: target.page }
    }

    if (target.kind === 'dock') {
        return { kind: 'dock' }
    }

    return { id: target.id, kind: 'folder' }
}

interface DragOptions {
    dispatch: (action: Action) => void
    layout: Layout
    onSelectionChange: (selection: Set<string>) => void
    openFolder: FolderSlot | null
    selection: Set<string>
}

export function useEditorDrag({
    dispatch,
    layout,
    onSelectionChange,
    openFolder,
    selection,
}: DragOptions) {
    const [dragging, setDragging] = useState<null | Slot>(null)
    const [hint, setHint] = useState<Hint | null>(null)

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: { delay: 170, tolerance: 8 },
        })
    )

    const collisionDetection = useCallback<CollisionDetection>(
        args => {
            const hits = pointerWithin(args)

            const narrow = (found: typeof hits) => {
                const tight = found.filter(hit => !isWideTarget(String(hit.id)))

                return tight.length ? tight : found
            }

            if (!openFolder) {
                return narrow(hits)
            }

            const held = new Set(openFolder.apps.map(app => `onto:${app.id}`))
            const inside = hits.filter(hit => {
                const id = String(hit.id)

                return (
                    held.has(id) || id.startsWith(`infolder:${openFolder.id}:`)
                )
            })

            return inside.length ? narrow(inside) : []
        },
        [openFolder]
    )

    const onDragStart = useCallback(
        ({ active }: DragStartEvent) => {
            setDragging(findSlot(layout, bareId(String(active.id))))
        },
        [layout]
    )

    const onDragMove = useCallback(({ active, over }: DragMoveEvent) => {
        const target = over ? parseDropTarget(String(over.id)) : null

        if (!over || target?.kind !== 'onto') {
            setHint(null)

            return
        }

        setHint({
            id: target.id,
            side: sideOf(active.rect.current.translated, over.rect),
        })
    }, [])

    const onDragEnd = useCallback(
        ({ active, over }: DragEndEvent) => {
            setDragging(null)
            setHint(null)

            if (!over) {
                return
            }

            const target = parseDropTarget(String(over.id))

            if (!target) {
                return
            }

            const dragged = bareId(String(active.id))
            const ids = selection.has(dragged) ? [...selection] : [dragged]

            if (target.kind === 'onto') {
                const ontoId = bareId(target.id)

                if (ontoId === dragged) {
                    return
                }

                const side = sideOf(active.rect.current.translated, over.rect)

                if (side === 'onto') {
                    dispatch({ ids, ontoId, type: 'combine' })
                } else {
                    dispatch({
                        ids,
                        target: {
                            anchorId: ontoId,
                            position: side,
                            zone: zoneFor(layout, ontoId),
                        },
                        type: 'move',
                    })
                }
            } else {
                dispatch({
                    ids,
                    target: { zone: zoneOfTarget(target) },
                    type: 'move',
                })
            }

            onSelectionChange(new Set())
        },
        [dispatch, layout, onSelectionChange, selection]
    )

    const onDragCancel = useCallback(() => {
        setDragging(null)
        setHint(null)
    }, [])

    return {
        collisionDetection,
        dragging,
        handlers: { onDragCancel, onDragEnd, onDragMove, onDragStart },
        hint,
        sensors,
    }
}
