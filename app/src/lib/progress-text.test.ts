import { describe, expect, it } from 'vitest'

import { describeProgress } from './progress-text'

describe('narrating what the core reports', () => {
    it('names the device and the counts it is given', () => {
        expect(
            describeProgress({ event: 'connected', name: 'My iPhone' })
        ).toBe('Connected to My iPhone')
        expect(describeProgress({ done: 3, event: 'icon', total: 40 })).toBe(
            'Fetching app icons — 3 of 40'
        )
        expect(describeProgress({ count: 7, event: 'unassigned' })).toBe(
            '7 apps had no rule and went to Unsorted'
        )
    })

    it('distinguishes a different layout from an exact write', () => {
        expect(describeProgress({ event: 'adjusted' })).toBe(
            'The iPhone kept all requested apps but returned a different layout'
        )
        expect(describeProgress({ event: 'written' })).toBe(
            'Written to your iPhone'
        )
    })

    it('passes an error message through', () => {
        expect(describeProgress({ event: 'error', message: 'no phone' })).toBe(
            'no phone'
        )
    })

    it('says nothing for an event it does not know', () => {
        expect(describeProgress({ event: 'something-new' })).toBe('')
        expect(describeProgress({ event: 'constructor' })).toBe('')
    })
})
