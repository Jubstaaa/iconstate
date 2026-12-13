import { useCallback, useEffect, useMemo, useReducer, useState } from 'react'

import type { DiffSummary, IconManifest, IconState } from '../lib/core.types'
import type { Metrics } from '../lib/limits'
import type { Guard } from './use-busy-guard'

import {
    hasEdits,
    initialEditorState,
    makeEditorReducer,
    toIconState,
} from '../features/editor/editor.reducer'
import {
    applyLayout,
    fetchIcons,
    fetchMetrics,
    readIconState,
    restoreBackup,
} from '../lib/core'
import { diffStates } from '../lib/diff'
import { appsOf, keyOf } from '../lib/icon-state'
import { deviceAspect, limitsFrom } from '../lib/limits'

export function useLayout(guard: Guard, serial: string | undefined) {
    const [baseline, setBaseline] = useState<IconState | null>(null)
    const [metrics, setMetrics] = useState<Metrics | null>(null)
    const [icons, setIcons] = useState<IconManifest>({})
    const [change, setChange] = useState<DiffSummary | null>(null)
    const limits = useMemo(() => limitsFrom(metrics), [metrics])

    const [state, dispatch] = useReducer(
        useMemo(() => makeEditorReducer(limits), [limits]),
        initialEditorState
    )

    const aspect = useMemo(() => deviceAspect(metrics), [metrics])
    const edited = useMemo(
        () => toIconState(state.layout, limits),
        [state.layout, limits]
    )
    const dirty = useMemo(
        () => (baseline ? hasEdits(baseline, edited) : false),
        [baseline, edited]
    )

    const read = useCallback(async (target?: string) => {
        const [layout, grid] = await Promise.all([
            readIconState(target),
            fetchMetrics(target),
        ])

        setBaseline(layout)
        setMetrics(grid)
        dispatch({ state: layout, type: 'load' })
        setIcons(await fetchIcons(appsOf(layout).map(keyOf), target))
    }, [])

    const reload = useCallback(() => {
        guard(() => read(serial))
    }, [guard, read, serial])

    const undoWrite = useCallback(() => {
        guard(async () => {
            await restoreBackup(serial)
            await read(serial)
        })
    }, [guard, read, serial])

    const apply = useCallback(() => {
        guard(async () => {
            await applyLayout(edited, serial)
            setChange(null)
            await read(serial)
        })
    }, [edited, guard, read, serial])

    const review = useCallback(() => {
        setChange(baseline ? diffStates(baseline, edited) : null)
    }, [baseline, edited])

    const discard = useCallback(() => {
        if (baseline) {
            dispatch({ state: baseline, type: 'load' })
        }
    }, [baseline])

    const closeReview = useCallback(() => {
        setChange(null)
    }, [])

    useEffect(() => {
        if (serial && !baseline) {
            guard(() => read(serial))
        }
    }, [baseline, guard, read, serial])

    return {
        apply,
        aspect,
        baseline,
        change,
        closeReview,
        dirty,
        discard,
        dispatch,
        edited,
        icons,
        limits,
        reload,
        review,
        state,
        undoWrite,
    }
}
