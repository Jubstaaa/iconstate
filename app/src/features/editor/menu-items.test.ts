import { describe, expect, it, vi } from 'vitest'

import type { Action } from './editor.types'
import type { EditorCommands } from './home-editor.types'

import { LIMITS, load } from '../../../test/fixtures'
import { toLayout } from './editor.reducer'
import { buildMenuItems } from './menu-items'

const layout = toLayout(load('sorted-two-pages.json'))
const folder = layout.pages.flat().find(slot => slot.kind === 'folder')
const looseApp = layout.pages.flat().find(slot => slot.kind === 'app')

const commands = (over: Partial<EditorCommands> = {}): EditorCommands => ({
    busy: false,
    canUndoWrite: true,
    dirty: false,
    onDiscard: vi.fn(),
    onPropose: vi.fn(),
    onReload: vi.fn(),
    onReview: vi.fn(),
    onSaveRules: vi.fn(),
    onUndoWrite: vi.fn(),
    ...over,
})

const labels = (id: string | undefined, selection = new Set<string>()) =>
    buildMenuItems({
        commands: commands(),
        dispatch: vi.fn(),
        id,
        layout,
        limits: LIMITS,
        onGroup: vi.fn(),
        onOpenFolder: vi.fn(),
        page: undefined,
        selection,
    }).map(item => item.label)

describe('the context menu', () => {
    it('offers page and device actions on empty space', () => {
        expect(labels(undefined)).toEqual([
            'Add a page',
            'Remove this page',
            'Undo',
            'Redo',
            'Discard edits',
            '—',
            'Sort into folders',
            'Sort, looking up unknown apps',
            'Make this layout my rules',
            '—',
            'Read from iPhone again',
            '—',
            'Review changes…',
            'Undo last write to iPhone',
        ])
    })

    it('offers to open or empty a folder', () => {
        expect(folder).toBeDefined()
        const first = labels(folder?.id)
        expect(first.slice(0, 3)).toEqual([
            'Open folder',
            'Empty onto this page',
            '—',
        ])
    })

    it('offers a new folder for a single app', () => {
        expect(labels(looseApp?.id)[0]).toBe('Put in a new folder')
    })

    it('offers to group a selection of several', () => {
        const ids = layout.pages
            .flat()
            .slice(0, 3)
            .map(slot => slot.id)

        expect(labels(ids[0], new Set(ids))[0]).toBe('New folder from 3 apps')
    })

    it('runs the action it was built with', () => {
        const dispatch = vi.fn<(action: Action) => void>()
        const items = buildMenuItems({
            commands: commands(),
            dispatch,
            id: undefined,
            layout,
            limits: LIMITS,
            onGroup: vi.fn(),
            onOpenFolder: vi.fn(),
            page: undefined,
            selection: new Set(),
        })

        items.find(item => item.label === 'Add a page')?.onPick()

        expect(dispatch).toHaveBeenCalledWith({ type: 'add-page' })
    })

    it('disables what cannot be done yet', () => {
        const items = buildMenuItems({
            commands: commands({ canUndoWrite: false, dirty: false }),
            dispatch: vi.fn(),
            id: undefined,
            layout,
            limits: { ...LIMITS, pages: layout.pages.length },
            onGroup: vi.fn(),
            onOpenFolder: vi.fn(),
            page: undefined,
            selection: new Set(),
        })
        const disabled = (label: string) =>
            items.find(item => item.label === label)?.disabled

        expect(disabled('Add a page')).toBe(true)
        expect(disabled('Review changes…')).toBe(true)
        expect(disabled('Undo last write to iPhone')).toBe(true)
    })
})
