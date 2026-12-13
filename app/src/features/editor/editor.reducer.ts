import { dequal } from 'dequal'

import type { AppIcon, IconState } from '@/lib/core.types'

import { isFolder } from '@/lib/core.types'
import { chunk, keyOf, nameOf } from '@/lib/icon-state'

import type {
    Action,
    AppSlot,
    EditorState,
    FolderSlot,
    Layout,
    Limits,
    Slot,
    Target,
    Zone,
} from './editor.types'

import { isFolderSlot } from './editor.types'

let counter = 0
const nextId = (prefix: string) => `${prefix}:${(counter += 1)}`

const appSlot = (app: AppIcon): AppSlot => ({
    app,
    id: keyOf(app),
    kind: 'app',
})

export const toLayout = (state: IconState): Layout => {
    const read = (items: IconState[number]): Slot[] =>
        items.map(item =>
            isFolder(item)
                ? {
                      apps: item.iconLists.flat().map(appSlot),
                      id: nextId('folder'),
                      kind: 'folder' as const,
                      name: item.displayName,
                  }
                : appSlot(item)
        )

    const [dock = [], ...pages] = state

    return { dock: read(dock), pages: pages.length ? pages.map(read) : [[]] }
}

export const toIconState = (layout: Layout, limits: Limits): IconState => {
    const write = (slots: Slot[]): IconState[number] =>
        slots.map(slot =>
            isFolderSlot(slot)
                ? {
                      displayName: slot.name,
                      iconLists: chunk(
                          slot.apps.map(child => child.app),
                          limits.folderPage
                      ),
                      listType: 'folder' as const,
                  }
                : slot.app
        )

    const pages = layout.pages.filter(page => page.length > 0)

    return [write(layout.dock), ...(pages.length ? pages : [[]]).map(write)]
}

const findSlot = (layout: Layout, id: string): Slot | undefined => {
    for (const slot of [...layout.dock, ...layout.pages.flat()]) {
        if (slot.id === id) {
            return slot
        }

        if (isFolderSlot(slot)) {
            const child = slot.apps.find(app => app.id === id)

            if (child) {
                return child
            }
        }
    }

    return undefined
}

const zoneOf = (
    layout: Layout,
    id: string
): undefined | { index: number; zone: Zone } => {
    const inDock = layout.dock.findIndex(slot => slot.id === id)

    if (inDock >= 0) {
        return { index: inDock, zone: { kind: 'dock' } }
    }

    for (const [page, slots] of layout.pages.entries()) {
        const at = slots.findIndex(slot => slot.id === id)

        if (at >= 0) {
            return { index: at, zone: { kind: 'page', page } }
        }

        for (const slot of slots) {
            if (!isFolderSlot(slot)) {
                continue
            }

            const child = slot.apps.findIndex(app => app.id === id)

            if (child >= 0) {
                return { index: child, zone: { id: slot.id, kind: 'folder' } }
            }
        }
    }

    return undefined
}

const withoutIds = (layout: Layout, ids: Set<string>): Layout => ({
    dock: layout.dock.filter(slot => !ids.has(slot.id)),
    pages: layout.pages.map(page =>
        page
            .filter(slot => !ids.has(slot.id))
            .map(slot =>
                isFolderSlot(slot)
                    ? {
                          ...slot,
                          apps: slot.apps.filter(app => !ids.has(app.id)),
                      }
                    : slot
            )
    ),
})

const place = <T extends { id: string }>(
    list: T[],
    slots: T[],
    target: Target
): T[] => {
    const anchor = target.anchorId
        ? list.findIndex(item => item.id === target.anchorId)
        : -1
    const at =
        anchor < 0
            ? list.length
            : target.position === 'after'
              ? anchor + 1
              : anchor

    return [...list.slice(0, at), ...slots, ...list.slice(at)]
}

const insert = (layout: Layout, target: Target, slots: Slot[]): Layout => {
    const { zone } = target

    if (zone.kind === 'dock') {
        return { ...layout, dock: place(layout.dock, slots, target) }
    }

    if (zone.kind === 'page') {
        return {
            ...layout,
            pages: layout.pages.map((page, at) =>
                at === zone.page ? place(page, slots, target) : page
            ),
        }
    }

    const apps = slots.filter((slot): slot is AppSlot => !isFolderSlot(slot))

    if (!apps.length) {
        return layout
    }

    return {
        ...layout,
        pages: layout.pages.map(page =>
            page.map(slot =>
                isFolderSlot(slot) && slot.id === zone.id
                    ? { ...slot, apps: place(slot.apps, apps, target) }
                    : slot
            )
        ),
    }
}

const prune = (layout: Layout): Layout => ({
    ...layout,
    pages: layout.pages.map(page =>
        page.filter(slot => !isFolderSlot(slot) || slot.apps.length > 0)
    ),
})

const move = (layout: Layout, ids: string[], target: Target): Layout => {
    const moving = ids
        .filter(id => id !== target.anchorId)
        .map(id => findSlot(layout, id))
        .filter((slot): slot is Slot => slot !== undefined)

    if (!moving.length) {
        return layout
    }

    if (target.zone.kind === 'folder' && moving.some(isFolderSlot)) {
        return layout
    }

    const emptied = withoutIds(layout, new Set(moving.map(slot => slot.id)))

    return prune(insert(emptied, target, moving))
}

const combine = (layout: Layout, ids: string[], ontoId: string): Layout => {
    const onto = findSlot(layout, ontoId)
    const where = zoneOf(layout, ontoId)

    if (!onto || !where || ids.includes(ontoId)) {
        return layout
    }

    const moving = ids
        .map(id => findSlot(layout, id))
        .filter((slot): slot is Slot => slot !== undefined)

    if (!moving.length) {
        return layout
    }

    if (moving.some(isFolderSlot)) {
        return move(layout, ids, {
            anchorId: ontoId,
            position: 'before',
            zone: where.zone,
        })
    }

    if (isFolderSlot(onto)) {
        return move(layout, ids, { zone: { id: onto.id, kind: 'folder' } })
    }

    if (where.zone.kind !== 'page') {
        return layout
    }

    const members = [onto, ...(moving as AppSlot[])]
    const folder: FolderSlot = {
        apps: members,
        id: nextId('folder'),
        kind: 'folder',
        name: members[0] ? nameOf(members[0].app) : 'Folder',
    }

    const emptied = withoutIds(layout, new Set([...ids, ontoId]))
    const after = layout.pages[where.zone.page]?.[where.index + 1]?.id

    return prune(
        insert(
            emptied,
            { anchorId: after, position: 'before', zone: where.zone },
            [folder]
        )
    )
}

const group = (layout: Layout, ids: string[], name: string): Layout => {
    const moving = ids
        .map(id => findSlot(layout, id))
        .filter((slot): slot is Slot => slot !== undefined)

    if (!moving.length) {
        return layout
    }

    const members = moving.flatMap(slot =>
        isFolderSlot(slot) ? slot.apps : [slot]
    )
    const first = moving[0]

    if (!first) {
        return layout
    }

    const where = zoneOf(layout, first.id)
    const page = where?.zone.kind === 'page' ? where.zone.page : 0
    const anchorId =
        where?.zone.kind === 'page'
            ? layout.pages[page]?.[where.index + 1]?.id
            : undefined

    const folder: FolderSlot = {
        apps: members,
        id: nextId('folder'),
        kind: 'folder',
        name,
    }
    const emptied = withoutIds(layout, new Set(ids))

    return prune(
        insert(
            emptied,
            { anchorId, position: 'before', zone: { kind: 'page', page } },
            [folder]
        )
    )
}

const dissolve = (layout: Layout, id: string): Layout => {
    const where = zoneOf(layout, id)
    const folder = findSlot(layout, id)

    if (
        !where ||
        !folder ||
        !isFolderSlot(folder) ||
        where.zone.kind !== 'page'
    ) {
        return layout
    }

    const after = layout.pages[where.zone.page]?.[where.index + 1]?.id
    const emptied = withoutIds(layout, new Set([id]))

    return prune(
        insert(
            emptied,
            { anchorId: after, position: 'before', zone: where.zone },
            folder.apps
        )
    )
}

const spill = (layout: Layout, limits: Limits): Layout => {
    if (layout.pages.every(page => page.length <= limits.page)) {
        return layout
    }

    const pages: Slot[][] = []
    let carry: Slot[] = []

    for (const page of layout.pages) {
        const full = [...carry, ...page]

        pages.push(full.slice(0, limits.page))
        carry = full.slice(limits.page)
    }

    while (carry.length) {
        pages.push(carry.slice(0, limits.page))
        carry = carry.slice(limits.page)
    }

    return { ...layout, pages }
}

const remember = (state: EditorState, layout: Layout): EditorState =>
    layout === state.layout
        ? state
        : { future: [], layout, past: [...state.past, state.layout].slice(-50) }

export const initialEditorState: EditorState = {
    future: [],
    layout: { dock: [], pages: [[]] },
    past: [],
}

const redo = (state: EditorState): EditorState => {
    const [next, ...rest] = state.future

    if (!next) {
        return state
    }

    return {
        future: rest,
        layout: next,
        past: [...state.past, state.layout],
    }
}

const undo = (state: EditorState): EditorState => {
    const previous = state.past[state.past.length - 1]

    if (!previous) {
        return state
    }

    return {
        future: [state.layout, ...state.future],
        layout: previous,
        past: state.past.slice(0, -1),
    }
}

const removePage = (state: EditorState, page: number): EditorState => {
    if (state.layout.pages.length < 2 || state.layout.pages[page]?.length) {
        return state
    }

    return remember(state, {
        ...state.layout,
        pages: state.layout.pages.filter((_, at) => at !== page),
    })
}

const renameFolder = (
    state: EditorState,
    id: string,
    name: string
): EditorState =>
    remember(state, {
        ...state.layout,
        pages: state.layout.pages.map(page =>
            page.map(slot =>
                isFolderSlot(slot) && slot.id === id ? { ...slot, name } : slot
            )
        ),
    })

export const makeEditorReducer =
    (limits: Limits) =>
    (state: EditorState, action: Action): EditorState => {
        const commit = (layout: Layout): EditorState =>
            layout.dock.length > limits.dock
                ? state
                : remember(state, spill(layout, limits))

        switch (action.type) {
            case 'add-page':
                return remember(state, {
                    ...state.layout,
                    pages: [...state.layout.pages, []],
                })
            case 'combine':
                return commit(combine(state.layout, action.ids, action.ontoId))
            case 'dissolve':
                return commit(dissolve(state.layout, action.id))
            case 'group':
                return commit(group(state.layout, action.ids, action.name))
            case 'load':
                return { future: [], layout: toLayout(action.state), past: [] }
            case 'move':
                return commit(move(state.layout, action.ids, action.target))
            case 'redo':
                return redo(state)
            case 'remove-page':
                return removePage(state, action.page)
            case 'rename':
                return renameFolder(state, action.id, action.name)
            case 'undo':
                return undo(state)
        }
    }

export const hasEdits = (baseline: IconState, edited: IconState): boolean =>
    !dequal(baseline, edited)
