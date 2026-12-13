import type { Limits } from '@/lib/core.types'

import { nameOf } from '@/lib/icon-state'

import type { MenuItem } from './context-menu.types'
import type { Action, Layout, Slot } from './editor.types'
import type { EditorCommands } from './home-editor.types'

import { isFolderSlot } from './editor.types'

const SEPARATOR: MenuItem = { disabled: true, label: '—', onPick: () => {} }

interface MenuInput {
    commands: EditorCommands
    dispatch: (action: Action) => void
    id: string | undefined
    layout: Layout
    limits: Limits
    onGroup: () => void
    onOpenFolder: (id: string) => void
    page: number | undefined
    selection: Set<string>
}

const pointedSlot = (layout: Layout, id: string | undefined) =>
    id
        ? [...layout.dock, ...layout.pages.flat()].find(item => item.id === id)
        : undefined

const chosenIds = (selection: Set<string>, id: string | undefined) => {
    if (id && selection.has(id)) {
        return [...selection]
    }

    return id ? [id] : [...selection]
}

const slotItems = (
    slot: Slot | undefined,
    chosen: string[],
    input: MenuInput
): MenuItem[] => {
    const { dispatch, onGroup, onOpenFolder } = input
    const items: MenuItem[] = []

    if (chosen.length > 1) {
        items.push({
            label: `New folder from ${chosen.length} apps`,
            onPick: onGroup,
            shortcut: '⌘G',
        })
    }

    if (slot && isFolderSlot(slot)) {
        items.push(
            {
                label: 'Open folder',
                onPick: () => {
                    onOpenFolder(slot.id)
                },
            },
            {
                label: 'Empty onto this page',
                onPick: () => {
                    dispatch({ id: slot.id, type: 'dissolve' })
                },
            }
        )
    }

    if (slot && !isFolderSlot(slot) && chosen.length === 1) {
        items.push({
            label: 'Put in a new folder',
            onPick: () => {
                dispatch({ ids: chosen, name: nameOf(slot.app), type: 'group' })
            },
        })
    }

    return items.length ? [...items, SEPARATOR] : items
}

const pageItems = ({
    commands,
    dispatch,
    layout,
    limits,
    page,
}: MenuInput): MenuItem[] => {
    const pageCount = layout.pages.length
    const which = page ?? pageCount - 1

    return [
        {
            disabled: pageCount >= limits.pages,
            label: 'Add a page',
            onPick: () => {
                dispatch({ type: 'add-page' })
            },
        },
        {
            disabled: pageCount < 2 || (layout.pages[which]?.length ?? 0) > 0,
            label: 'Remove this page',
            onPick: () => {
                dispatch({ page: which, type: 'remove-page' })
            },
        },
        {
            label: 'Undo',
            onPick: () => {
                dispatch({ type: 'undo' })
            },
            shortcut: '⌘Z',
        },
        {
            label: 'Redo',
            onPick: () => {
                dispatch({ type: 'redo' })
            },
            shortcut: '⇧⌘Z',
        },
        {
            disabled: !commands.dirty,
            label: 'Discard edits',
            onPick: commands.onDiscard,
        },
        SEPARATOR,
    ]
}

const deviceItems = ({ commands }: MenuInput): MenuItem[] => [
    {
        label: 'Sort into folders',
        onPick: () => {
            commands.onPropose(false)
        },
    },
    {
        label: 'Sort, looking up unknown apps',
        onPick: () => {
            commands.onPropose(true)
        },
    },
    { label: 'Make this layout my rules', onPick: commands.onSaveRules },
    SEPARATOR,
    { label: 'Read from iPhone again', onPick: commands.onReload },
    SEPARATOR,
    {
        disabled: !commands.dirty,
        label: 'Review changes…',
        onPick: commands.onReview,
    },
    {
        danger: true,
        disabled: !commands.canUndoWrite,
        label: 'Undo last write to iPhone',
        onPick: commands.onUndoWrite,
    },
]

export const buildMenuItems = (input: MenuInput): MenuItem[] => {
    const slot = pointedSlot(input.layout, input.id)
    const chosen = chosenIds(input.selection, input.id)

    return [
        ...slotItems(slot, chosen, input),
        ...pageItems(input),
        ...deviceItems(input),
    ]
}
