import { createContext, useContext } from 'react'

import type { Limits } from './editor.types'

export interface ScreenGeometry {
    dockHeight: number
    dockInsetX: number
    dockInsetY: number
    dockRadius: number
    edge: number

    gap: number
    height: number

    icon: number
    labelGap: number
    rowStep: number
    statusBar: number
    topInset: number
    width: number
}

const FALLBACK: ScreenGeometry = {
    dockHeight: 0,
    dockInsetX: 0,
    dockInsetY: 0,
    dockRadius: 0,
    edge: 0,
    gap: 0,
    height: 0,
    icon: 0,
    labelGap: 0,
    rowStep: 0,
    statusBar: 0,
    topInset: 0,
    width: 0,
}

const ScreenContext = createContext<ScreenGeometry>(FALLBACK)

export const ScreenProvider = ScreenContext.Provider

export const useScreen = (): ScreenGeometry => useContext(ScreenContext)

const ROW_STEP = 98 / 393
const STATUS_BAR = 54 / 852
const TOP_INSET = 36 / 852
const DOCK_HEIGHT = 122 / 852
const DOCK_RADIUS = 41 / 393
const DOCK_INSET_X = 11 / 393
const DOCK_INSET_Y = 12 / 852
const LABEL_GAP = 6 / 393

export const geometryFor = (
    width: number,
    height: number,
    limits: Limits
): ScreenGeometry => ({
    dockHeight: height * DOCK_HEIGHT,
    dockInsetX: width * DOCK_INSET_X,
    dockInsetY: height * DOCK_INSET_Y,
    dockRadius: width * DOCK_RADIUS,
    edge: width * limits.edgeShare,
    gap: width * limits.gapShare,
    height,
    icon: width * limits.iconShare,
    labelGap: width * LABEL_GAP,
    rowStep: width * ROW_STEP,
    statusBar: height * STATUS_BAR,
    topInset: height * TOP_INSET,
    width,
})
