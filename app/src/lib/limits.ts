import type { Limits } from './core.types'

const EDGE_SHARE = 31 / 393

export const DEFAULT_LIMITS: Limits = {
    columns: 4,
    dock: 4,
    edgeShare: EDGE_SHARE,
    folderColumns: 3,
    folderPage: 9,
    folderRows: 3,
    gapShare: (1 - 2 * EDGE_SHARE - 4 * (68 / 440)) / 3,
    iconShare: 68 / 440,
    page: 24,
    pages: 15,
    rows: 6,
}

export interface Metrics {
    homeScreenHeight?: number
    homeScreenIconColumns?: number
    homeScreenIconDockMaxCount?: number
    homeScreenIconFolderColumns?: number
    homeScreenIconFolderMaxPages?: number
    homeScreenIconFolderRows?: number
    homeScreenIconMaxPages?: number
    homeScreenIconRows?: number
    homeScreenIconWidth?: number
    homeScreenWidth?: number
}

export const limitsFrom = (metrics: Metrics | null): Limits => {
    if (!metrics) {
        return DEFAULT_LIMITS
    }

    const pick = (value: number | undefined, fallback: number) =>
        typeof value === 'number' && value > 0 ? Math.round(value) : fallback

    const rows = pick(metrics.homeScreenIconRows, DEFAULT_LIMITS.rows)
    const columns = pick(metrics.homeScreenIconColumns, DEFAULT_LIMITS.columns)
    const folderRows = pick(
        metrics.homeScreenIconFolderRows,
        DEFAULT_LIMITS.folderRows
    )
    const folderColumns = pick(
        metrics.homeScreenIconFolderColumns,
        DEFAULT_LIMITS.folderColumns
    )

    const screenWidth = metrics.homeScreenWidth ?? 440
    const iconWidth = pick(metrics.homeScreenIconWidth, 68)
    const iconShare = iconWidth / screenWidth
    const gapShare =
        columns > 1
            ? (1 - 2 * EDGE_SHARE - columns * iconShare) / (columns - 1)
            : 0

    return {
        columns,
        dock: pick(metrics.homeScreenIconDockMaxCount, DEFAULT_LIMITS.dock),
        edgeShare: EDGE_SHARE,
        folderColumns,
        folderPage: folderRows * folderColumns,
        folderRows,
        gapShare: Math.max(gapShare, 0.02),
        iconShare,
        page: rows * columns,
        pages: pick(metrics.homeScreenIconMaxPages, DEFAULT_LIMITS.pages),
        rows,
    }
}

export const deviceAspect = (metrics: Metrics | null): number => {
    const width = metrics?.homeScreenWidth ?? 440
    const height = metrics?.homeScreenHeight ?? 956

    return width / height
}
