export interface AppIcon {
    bundleIdentifier?: string
    bundleVersion?: string
    displayIdentifier: string
    displayName?: string
    iconModDate?: string
}

export interface CoreFailure {
    events: ProgressEvent[]
    message: string
}

export interface Device {
    connection: string
    device_id: number
    serial: string
}

export interface FolderIcon {
    displayName: string
    iconLists: AppIcon[][]
    listType: 'folder'
}

export type IconState = IconStateItem[][]

export type IconStateItem = AppIcon | FolderIcon

export interface Limits {
    columns: number
    dock: number
    edgeShare: number
    folderColumns: number
    folderPage: number
    folderRows: number

    gapShare: number

    iconShare: number
    page: number
    pages: number
    rows: number
}

export interface ProgressEvent {
    [key: string]: unknown
    event: string
}

export const isFolder = (item: IconStateItem): item is FolderIcon =>
    'iconLists' in item

export interface DiffSummary {
    addedApps: { displayName: string; key: string }[]
    addedFolders: string[]
    empty: boolean
    moves: Move[]
    removedApps: { displayName: string; key: string }[]
    removedFolders: string[]
    touched: number
}

export type ErrorReportsChange = { error: string } | { on: boolean }

export type IconManifest = Record<string, string>

export interface Move {
    after: string
    before: string
    displayName: string
    key: string
}
