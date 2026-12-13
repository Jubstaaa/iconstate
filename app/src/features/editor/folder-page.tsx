import type { AppSlot } from './editor.types'
import type { FolderSheetProps } from './folder-sheet.types'
import type { Hint } from './home-editor.types'

import EmptyCell from './empty-cell'
import SlotTile from './slot-tile'

type FolderPageProps = Pick<
    FolderSheetProps,
    'limits' | 'onContextMenu' | 'onSelect' | 'selection'
> & {
    apps: AppSlot[]
    folderId: string
    hint?: Hint | null | undefined
    index: number
}

export default function FolderPage({
    apps,
    folderId,
    hint,
    index,
    limits,
    onContextMenu,
    onSelect,
    selection,
}: FolderPageProps) {
    return (
        <div
            className="grid w-full shrink-0 snap-start place-items-center p-[6%]"
            style={{
                gridTemplateColumns: `repeat(${limits.folderColumns}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${limits.folderRows}, minmax(0, 1fr))`,
            }}>
            {apps.map(child => (
                <SlotTile
                    key={child.id}
                    dimmed={selection.size > 0 && !selection.has(child.id)}
                    hint={hint?.id === child.id ? hint.side : undefined}
                    limits={limits}
                    selected={selection.has(child.id)}
                    slot={child}
                    onContextMenu={onContextMenu}
                    onSelect={onSelect}
                />
            ))}
            {Array.from(
                { length: Math.max(0, limits.folderPage - apps.length) },
                (_, offset) => (
                    <EmptyCell
                        key={`folder-blank-${offset}`}
                        id={`infolder:${folderId}:${index * limits.folderPage + apps.length + offset}`}
                    />
                )
            )}
        </div>
    )
}
