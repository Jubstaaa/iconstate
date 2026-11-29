import { AnimatePresence } from 'motion/react'

import type { Action, FolderSlot, Limits, Slot } from './editor.types'
import type { Hint } from './home-editor.types'

import DockRow from './dock-row'
import FolderSheet from './folder-sheet'
import HomePage from './home-page'
import PhoneFrame from './phone-frame'

interface EditorPageProps {
    aspect: number
    dispatch: (action: Action) => void
    dock: Slot[]
    hint: Hint | null
    index: number
    limits: Limits
    offline: string
    onCloseFolder: () => void
    onMeasure?: ((size: { height: number; width: number }) => void) | undefined
    onOpenFolder: (id: string) => void
    onOpenMenu: (event: React.MouseEvent, id?: string, page?: number) => void
    onSelect: (id: string, additive: boolean) => void
    openFolder: FolderSlot | null
    selection: Set<string>
    slots: Slot[]
}

export default function EditorPage({
    aspect,
    dispatch,
    dock,
    hint,
    index,
    limits,
    offline,
    onCloseFolder,
    onMeasure,
    onOpenFolder,
    onOpenMenu,
    onSelect,
    openFolder,
    selection,
    slots,
}: EditorPageProps) {
    return (
        <PhoneFrame
            aspect={aspect}
            label={
                slots.length
                    ? `Page ${index + 1}`
                    : `Page ${index + 1} · empty, not written`
            }
            onMeasure={onMeasure}>
            <div
                className="min-h-0 flex-1 pt-[7%]"
                onContextMenu={event => {
                    onOpenMenu(event, undefined, index)
                }}>
                <HomePage
                    hint={hint}
                    limits={limits}
                    onContextMenu={(event, slotId) => {
                        onOpenMenu(event, slotId, index)
                    }}
                    onOpen={onOpenFolder}
                    onSelect={onSelect}
                    page={index}
                    selection={selection}
                    slots={slots}
                />
            </div>
            <div
                onContextMenu={event => {
                    onOpenMenu(event, undefined, index)
                }}>
                <DockRow
                    hint={hint}
                    limits={limits}
                    onContextMenu={(event, slotId) => {
                        onOpenMenu(event, slotId, index)
                    }}
                    onSelect={onSelect}
                    page={index}
                    selection={selection}
                    slots={dock}
                />
            </div>

            {offline && index === 0 ? (
                <div className="absolute inset-0 z-30 grid place-items-center bg-black/45 px-10 backdrop-blur-md">
                    <p className="text-center text-[13px] leading-relaxed whitespace-pre-line text-white/85">
                        {offline}
                    </p>
                </div>
            ) : null}

            <AnimatePresence>
                {openFolder ? (
                    <FolderSheet
                        folder={openFolder}
                        hint={hint}
                        limits={limits}
                        onClose={onCloseFolder}
                        onContextMenu={(event, slotId) => {
                            onOpenMenu(event, slotId, index)
                        }}
                        onDissolve={() => {
                            dispatch({ id: openFolder.id, type: 'dissolve' })
                            onCloseFolder()
                        }}
                        onRename={name => {
                            dispatch({
                                id: openFolder.id,
                                name,
                                type: 'rename',
                            })
                        }}
                        onSelect={onSelect}
                        selection={selection}
                    />
                ) : null}
            </AnimatePresence>
        </PhoneFrame>
    )
}
