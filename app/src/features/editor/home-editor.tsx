import { DndContext, DragOverlay } from '@dnd-kit/core'
import { AnimatePresence } from 'motion/react'
import { useCallback, useMemo, useState } from 'react'

import type { ContextMenuState } from './context-menu.types'
import type { FolderSlot } from './editor.types'
import type { HomeEditorProps } from './home-editor.types'

import ContextMenu from './context-menu'
import DockRow from './dock-row'
import { isFolderSlot } from './editor.types'
import FolderSheet from './folder-sheet'
import HomePage from './home-page'
import { IconsProvider } from './icons.context'
import { buildMenuItems } from './menu-items'
import PhoneFrame from './phone-frame'
import { geometryFor, ScreenProvider } from './screen.context'
import SlotTile from './slot-tile'
import { useEditorDrag } from './use-editor-drag'
import { useEditorKeys } from './use-editor-keys'
import { usePageScroller } from './use-page-scroller'

export default function HomeEditor({
    aspect,
    commands,
    dispatch,
    icons,
    limits,
    offline,
    onSelectionChange,
    selection,
    state,
}: HomeEditorProps) {
    const [openFolderId, setOpenFolderId] = useState<null | string>(null)
    const [menu, setMenu] = useState<ContextMenuState | null>(null)
    const [size, setSize] = useState({ height: 0, width: 0 })
    const geometry = useMemo(
        () => geometryFor(size.width, size.height, limits),
        [size, limits]
    )
    const { layout } = state
    const pageCount = layout.pages.length
    const scroller = usePageScroller(pageCount)

    const openFolderPage = useMemo(
        () =>
            layout.pages.findIndex(slots =>
                slots.some(slot => slot.id === openFolderId)
            ),
        [layout, openFolderId]
    )

    const openFolder = useMemo<FolderSlot | null>(() => {
        if (!openFolderId) return null
        const found = layout.pages.flat().find(slot => slot.id === openFolderId)
        return found && isFolderSlot(found) ? found : null
    }, [layout, openFolderId])

    const { collisionDetection, dragging, handlers, hint, sensors } =
        useEditorDrag({
            dispatch,
            layout,
            onSelectionChange,
            openFolder,
            selection,
        })

    const handleSelect = useCallback(
        (id: string, additive: boolean) => {
            if (!additive) {
                onSelectionChange(
                    selection.has(id) && selection.size === 1
                        ? new Set()
                        : new Set([id])
                )
                return
            }
            const next = new Set(selection)
            if (next.has(id)) next.delete(id)
            else next.add(id)
            onSelectionChange(next)
        },
        [onSelectionChange, selection]
    )

    const handleGroup = useCallback(() => {
        if (selection.size < 2) return
        dispatch({ ids: [...selection], name: 'New Folder', type: 'group' })
        onSelectionChange(new Set())
    }, [dispatch, onSelectionChange, selection])

    const handleClear = useCallback(() => {
        setOpenFolderId(null)
        onSelectionChange(new Set())
    }, [onSelectionChange])

    const openMenu = useCallback(
        (event: React.MouseEvent, id?: string, page?: number) => {
            event.preventDefault()
            event.stopPropagation()

            setMenu({
                items: buildMenuItems({
                    commands,
                    dispatch,
                    id,
                    layout,
                    limits,
                    onGroup: handleGroup,
                    onOpenFolder: setOpenFolderId,
                    page,
                    selection,
                }),
                x: event.clientX,
                y: event.clientY,
            })
        },
        [commands, dispatch, handleGroup, layout, limits, selection]
    )

    useEditorKeys({ dispatch, onClear: handleClear, onGroup: handleGroup })

    return (
        <IconsProvider value={icons}>
            <ScreenProvider value={geometry}>
                <DndContext
                    collisionDetection={collisionDetection}
                    {...handlers}
                    sensors={sensors}>
                    <div
                        className="flex h-full min-h-0 [scrollbar-width:thin] gap-5 overflow-x-auto px-1"
                        ref={scroller}>
                        {layout.pages.map((slots, index) => (
                            <PhoneFrame
                                aspect={aspect}
                                key={index}
                                label={
                                    slots.length
                                        ? `Page ${index + 1}`
                                        : `Page ${index + 1} · empty, not written`
                                }
                                onMeasure={index === 0 ? setSize : undefined}>
                                <div
                                    className="min-h-0 flex-1 pt-[7%]"
                                    onContextMenu={event => {
                                        openMenu(event, undefined, index)
                                    }}>
                                    <HomePage
                                        hint={hint}
                                        limits={limits}
                                        onContextMenu={(event, slotId) => {
                                            openMenu(event, slotId, index)
                                        }}
                                        onOpen={setOpenFolderId}
                                        onSelect={handleSelect}
                                        page={index}
                                        selection={selection}
                                        slots={slots}
                                    />
                                </div>
                                <div
                                    onContextMenu={event => {
                                        openMenu(event, undefined, index)
                                    }}>
                                    <DockRow
                                        hint={hint}
                                        limits={limits}
                                        onContextMenu={(event, slotId) => {
                                            openMenu(event, slotId, index)
                                        }}
                                        onSelect={handleSelect}
                                        page={index}
                                        selection={selection}
                                        slots={layout.dock}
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
                                    {openFolder && openFolderPage === index ? (
                                        <FolderSheet
                                            folder={openFolder}
                                            hint={hint}
                                            limits={limits}
                                            onClose={() => {
                                                setOpenFolderId(null)
                                            }}
                                            onContextMenu={(event, slotId) => {
                                                openMenu(event, slotId, index)
                                            }}
                                            onDissolve={() => {
                                                dispatch({
                                                    id: openFolder.id,
                                                    type: 'dissolve',
                                                })
                                                setOpenFolderId(null)
                                            }}
                                            onRename={name => {
                                                dispatch({
                                                    id: openFolder.id,
                                                    name,
                                                    type: 'rename',
                                                })
                                            }}
                                            onSelect={handleSelect}
                                            selection={selection}
                                        />
                                    ) : null}
                                </AnimatePresence>
                            </PhoneFrame>
                        ))}
                    </div>

                    <DragOverlay
                        dropAnimation={{
                            duration: 200,
                            easing: 'cubic-bezier(0.32,0.72,0,1)',
                        }}>
                        {dragging ? (
                            <div className="w-[74px] rotate-[2deg] drop-shadow-[0_18px_28px_rgba(0,0,0,0.7)]">
                                <SlotTile
                                    dimmed={false}
                                    limits={limits}
                                    onSelect={() => {}}
                                    selected={false}
                                    slot={dragging}
                                />
                            </div>
                        ) : null}
                    </DragOverlay>

                    <AnimatePresence>
                        {menu ? (
                            <ContextMenu
                                menu={menu}
                                onClose={() => {
                                    setMenu(null)
                                }}
                            />
                        ) : null}
                    </AnimatePresence>
                </DndContext>
            </ScreenProvider>
        </IconsProvider>
    )
}
