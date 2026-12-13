import { useCallback, useEffect, useState } from 'react'

import type { Action } from '../features/editor/editor.types'
import type { AppIcon, IconState } from '../lib/core.types'
import type { Limits } from '../lib/core.types'
import type { UserRules } from '../lib/rules'
import type { Guard } from './use-busy-guard'

import {
    getErrorMessage,
    lookupGenres,
    saveRules,
    userRules,
} from '../lib/core'
import { isFolder } from '../lib/core.types'
import { assignmentsFromGenres } from '../lib/genres'
import { appsOf, keyOf } from '../lib/icon-state'
import { notifyFailed } from '../lib/notify'
import { buildPlan, deriveRules } from '../lib/plan'
import { FOLDER_ORDER, RULES } from '../lib/rules'

interface PlannerOptions {
    baseline: IconState | null
    dispatch: (action: Action) => void
    edited: IconState
    guard: Guard
    limits: Limits
    setStatus: (status: string) => void
}

export function usePlanner({
    baseline,
    dispatch,
    edited,
    guard,
    limits,
    setStatus,
}: PlannerOptions) {
    const [mine, setMine] = useState<null | UserRules>(null)

    useEffect(() => {
        userRules()
            .then(setMine)
            .catch((cause: unknown) => {
                notifyFailed(
                    `Your saved rules could not be read: ${getErrorMessage(cause)}`
                )
            })
    }, [])

    const propose = useCallback(
        (lookUp: boolean) => {
            guard(async () => {
                if (!baseline) {
                    return
                }

                const apps = appsOf(baseline)

                const dock = (baseline[0] ?? [])
                    .filter(item => !isFolder(item))
                    .map(item => keyOf(item as AppIcon))

                const table = { ...RULES, ...mine?.rules }
                const order = mine?.folderOrder.length
                    ? mine.folderOrder
                    : FOLDER_ORDER
                const proposed = buildPlan(apps, limits, {
                    dock,
                    order,
                    rules: table,
                })

                const wanted = proposed.unassigned.map(keyOf)

                if (!lookUp || !wanted.length) {
                    dispatch({ state: proposed.state, type: 'load' })

                    if (wanted.length) {
                        setStatus(
                            `${wanted.length} apps had no rule and went to Unsorted`
                        )
                    }

                    return
                }

                const found = assignmentsFromGenres(await lookupGenres(wanted))
                const settled = buildPlan(apps, limits, {
                    dock,
                    order,
                    rules: { ...table, ...found },
                })

                dispatch({ state: settled.state, type: 'load' })

                const left = settled.unassigned.length

                setStatus(
                    left
                        ? `${left} apps are still unsorted — the store did not know them`
                        : `the App Store sorted ${Object.keys(found).length} apps`
                )
            })
        },
        [baseline, dispatch, guard, limits, mine, setStatus]
    )

    const saveMine = useCallback(() => {
        guard(async () => {
            const table = deriveRules(edited)

            await saveRules(table)
            setMine(table)
            setStatus(
                `${Object.keys(table.rules).length} apps remembered across ${table.folderOrder.length} folders`
            )
        })
    }, [edited, guard, setStatus])

    return { propose, saveMine }
}
