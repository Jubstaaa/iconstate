import { describe, expect, it } from 'vitest'

import { describeErrorReportsChange } from './error-reports'

describe('telling the person what the error reports toggle did', () => {
    it('says the choice applies at the next launch', () => {
        expect(describeErrorReportsChange({ on: true })).toEqual({
            failed: false,
            message: 'Error reports turn on the next time IconState opens',
        })
        expect(describeErrorReportsChange({ on: false }).message).toBe(
            'Error reports turn off the next time IconState opens'
        )
    })

    it('passes a save failure through', () => {
        expect(
            describeErrorReportsChange({
                error: 'could not write the settings',
            })
        ).toEqual({ failed: true, message: 'could not write the settings' })
    })
})
