import type { FolderSlot, Limits } from './editor.types'
import type { Hint } from './home-editor.types'

export interface FolderSheetProps {
    folder: FolderSlot
    hint?: Hint | null
    limits: Limits
    onClose: () => void
    onContextMenu: (event: React.MouseEvent, id?: string) => void
    onDissolve: () => void
    onRename: (name: string) => void
    onSelect: (id: string, additive: boolean) => void
    selection: Set<string>
}
