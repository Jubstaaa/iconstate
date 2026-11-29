import { describe, expect, it } from 'vitest'

import { load } from '../../../test/fixtures'
import { toLayout } from './editor.reducer'
import { findSlot, zoneFor, zoneOfTarget } from './use-editor-drag'

const layout = toLayout(load('sorted-two-pages.json'))

describe('which zone an id lives in', () => {
    it('finds the dock', () => {
        const id = layout.dock[0]?.id ?? ''
        expect(zoneFor(layout, id)).toEqual({ kind: 'dock' })
    })

    it('finds the page a loose slot sits on', () => {
        const id = layout.pages[0]?.[0]?.id ?? ''
        expect(zoneFor(layout, id)).toEqual({ kind: 'page', page: 0 })
    })

    it('finds the folder an app is inside', () => {
        const holder = layout.pages
            .flat()
            .find(slot => slot.kind === 'folder' && slot.apps.length > 0)
        const inner = holder?.kind === 'folder' ? holder.apps[0]?.id : undefined

        expect(zoneFor(layout, inner ?? '')).toEqual({
            id: holder?.id,
            kind: 'folder',
        })
    })

    it('falls back to the first page for an id it does not know', () => {
        expect(zoneFor(layout, 'nothing')).toEqual({ kind: 'page', page: 0 })
    })
})

describe('finding the slot an id belongs to', () => {
    it('finds a loose slot and a dock slot', () => {
        const loose = layout.pages[0]?.[0]
        const docked = layout.dock[0]
        expect(findSlot(layout, loose?.id ?? '')).toBe(loose)
        expect(findSlot(layout, docked?.id ?? '')).toBe(docked)
    })

    it('finds an app inside a folder', () => {
        const holder = layout.pages
            .flat()
            .find(slot => slot.kind === 'folder' && slot.apps.length > 0)
        const inner = holder?.kind === 'folder' ? holder.apps[0] : undefined
        expect(findSlot(layout, inner?.id ?? '')).toBe(inner)
    })

    it('returns null for an unknown id', () => {
        expect(findSlot(layout, 'nothing')).toBeNull()
    })
})

describe('which zone a drop target stands for', () => {
    it('maps cells, the dock and folder panels', () => {
        expect(zoneOfTarget({ kind: 'cell', page: 2 })).toEqual({
            kind: 'page',
            page: 2,
        })
        expect(zoneOfTarget({ kind: 'dock' })).toEqual({ kind: 'dock' })
        expect(zoneOfTarget({ id: 'f1', kind: 'infolder' })).toEqual({
            id: 'f1',
            kind: 'folder',
        })
    })
})
