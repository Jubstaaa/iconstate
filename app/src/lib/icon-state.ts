import type {
    AppIcon,
    FolderIcon,
    IconState,
    IconStateItem,
} from './core.types'

import { isFolder } from './core.types'

export const keyOf = (app: AppIcon): string =>
    app.bundleIdentifier ?? app.displayIdentifier

export const nameOf = (app: AppIcon): string => app.displayName ?? keyOf(app)

const appsIn = (item: IconStateItem): AppIcon[] =>
    isFolder(item) ? item.iconLists.flat() : [item]

const itemsOf = (state: IconState): IconStateItem[] => state.flat()

export const appsOf = (state: IconState): AppIcon[] =>
    itemsOf(state).flatMap(appsIn)

export const foldersOf = (state: IconState): FolderIcon[] =>
    itemsOf(state).filter(isFolder)

export const chunk = <T>(items: T[], size: number): T[][] => {
    const out: T[][] = []

    for (let start = 0; start < items.length; start += size) {
        out.push(items.slice(start, start + size))
    }

    return out.length ? out : [[]]
}
