import { describe, expect, it } from 'vitest'

import type { FolderIcon, IconState } from '../../lib/core.types'
import type { Action, EditorState, Slot } from './editor.types'

import { app, LIMITS, load } from '../../../test/fixtures'
import { appsOf, keyOf } from '../../lib/icon-state'
import {
    hasEdits,
    initialEditorState,
    makeEditorReducer,
    toIconState,
    toLayout,
} from './editor.reducer'

const FIXTURES = [
    'unsorted-eight-pages.json',
    'sorted-one-page-a.json',
    'sorted-one-page-b.json',
    'sorted-two-pages.json',
]

describe('telling an edit from the layout the phone sent', () => {
    it.each(FIXTURES)('sees no edit in %s straight after loading it', name => {
        const baseline = load(name)
        expect(
            hasEdits(baseline, toIconState(toLayout(baseline), LIMITS))
        ).toBe(false)
    })

    it('sees a reordered page as an edit', () => {
        const baseline = load('sorted-two-pages.json')
        const layout = toLayout(baseline)
        layout.pages[0] = [...(layout.pages[0] ?? [])].reverse()

        expect(hasEdits(baseline, toIconState(layout, LIMITS))).toBe(true)
    })
})

const reduce = makeEditorReducer(LIMITS)

const run = (state: IconState, ...actions: Action[]): EditorState =>
    actions.reduce(reduce, reduce(initialEditorState, { state, type: 'load' }))

const ids = (slots: Slot[] | undefined) => (slots ?? []).map(slot => slot.id)

const folderIn = (state: EditorState, page = 0) =>
    state.layout.pages[page]?.find(slot => slot.kind === 'folder')

const a = app('com.a', 'A')
const b = app('com.b', 'B')
const c = app('com.c', 'C')
const d = app('com.d', 'D')

describe('editing the layout', () => {
    it('moves an app to another page, next to the slot it was dropped by', () => {
        const state = run([[], [a, b], [c]], {
            ids: ['com.a'],
            target: {
                anchorId: 'com.c',
                position: 'after',
                zone: { kind: 'page', page: 1 },
            },
            type: 'move',
        })

        expect(ids(state.layout.pages[0])).toEqual(['com.b'])
        expect(ids(state.layout.pages[1])).toEqual(['com.c', 'com.a'])
    })

    it('makes a folder named after the app another one was dropped onto', () => {
        const state = run([[], [a, b, c]], {
            ids: ['com.c'],
            ontoId: 'com.a',
            type: 'combine',
        })

        const folder = folderIn(state)
        expect(folder?.kind === 'folder' && folder.name).toBe('A')
        expect(folder?.kind === 'folder' && ids(folder.apps)).toEqual([
            'com.a',
            'com.c',
        ])
        expect(state.layout.pages[0]?.map(slot => slot.kind)).toEqual([
            'folder',
            'app',
        ])
    })

    it('files an app dropped onto a folder into it', () => {
        const games: FolderIcon = {
            displayName: 'Games',
            iconLists: [[a]],
            listType: 'folder',
        }
        const loaded = run([[], [games, b]])
        const folderId = folderIn(loaded)?.id ?? ''

        const state = reduce(loaded, {
            ids: ['com.b'],
            ontoId: folderId,
            type: 'combine',
        })

        const folder = folderIn(state)
        expect(folder?.kind === 'folder' && ids(folder.apps)).toEqual([
            'com.a',
            'com.b',
        ])
        expect(state.layout.pages[0]).toHaveLength(1)
    })

    it('refuses a drop that would overfill the dock', () => {
        const dock = Array.from({ length: LIMITS.dock }, (_, index) =>
            app(`com.dock${index}`, `D${index}`)
        )
        const loaded = run([dock, [a]])

        const state = reduce(loaded, {
            ids: ['com.a'],
            target: { zone: { kind: 'dock' } },
            type: 'move',
        })

        expect(state).toBe(loaded)
    })

    it('rolls a full page over onto the next one', () => {
        const page = Array.from({ length: LIMITS.page }, (_, index) =>
            app(`com.p${index}`, `P${index}`)
        )
        const state = run([[], page, [a]], {
            ids: ['com.a'],
            target: { zone: { kind: 'page', page: 0 } },
            type: 'move',
        })

        expect(state.layout.pages[0]).toHaveLength(LIMITS.page)
        expect(ids(state.layout.pages[1])).toEqual(['com.a'])
    })

    it('empties a folder back onto its page, where it stood', () => {
        const games: FolderIcon = {
            displayName: 'Games',
            iconLists: [[a, b]],
            listType: 'folder',
        }
        const loaded = run([[], [c, games, d]])

        const state = reduce(loaded, {
            id: folderIn(loaded)?.id ?? '',
            type: 'dissolve',
        })

        expect(ids(state.layout.pages[0])).toEqual([
            'com.c',
            'com.a',
            'com.b',
            'com.d',
        ])
    })

    it('drops a folder once its last app is dragged out', () => {
        const games: FolderIcon = {
            displayName: 'Games',
            iconLists: [[a]],
            listType: 'folder',
        }
        const state = run([[], [games, b]], {
            ids: ['com.a'],
            target: { zone: { kind: 'page', page: 0 } },
            type: 'move',
        })

        expect(ids(state.layout.pages[0])).toEqual(['com.b', 'com.a'])
    })

    it('removes only an empty page', () => {
        const loaded = run([[], [a]], { type: 'add-page' })

        expect(reduce(loaded, { page: 0, type: 'remove-page' })).toBe(loaded)
        expect(
            reduce(loaded, { page: 1, type: 'remove-page' }).layout.pages
        ).toHaveLength(1)
    })

    it('undoes and redoes an edit', () => {
        const moved = run([[], [a, b]], {
            ids: ['com.a'],
            target: { zone: { kind: 'page', page: 0 } },
            type: 'move',
        })
        const undone = reduce(moved, { type: 'undo' })
        const redone = reduce(undone, { type: 'redo' })

        expect(ids(undone.layout.pages[0])).toEqual(['com.a', 'com.b'])
        expect(ids(redone.layout.pages[0])).toEqual(['com.b', 'com.a'])
    })

    it('never loses or doubles an app while editing a real home screen', () => {
        const baseline = load('sorted-two-pages.json')
        const loaded = run(baseline)
        const [first, second] = loaded.layout.pages[0] ?? []

        const edits: Action[] = [
            {
                ids: [second?.id ?? ''],
                ontoId: first?.id ?? '',
                type: 'combine',
            },
            { type: 'add-page' },
            {
                ids: [first?.id ?? ''],
                target: { zone: { kind: 'page', page: 1 } },
                type: 'move',
            },
        ]
        const state = edits.reduce(reduce, loaded)

        const before = appsOf(baseline).map(keyOf).sort()
        const after = appsOf(toIconState(state.layout, LIMITS))
            .map(keyOf)
            .sort()
        expect(after).toEqual(before)
    })
})
