import { DndContext } from '@dnd-kit/core'
import { AnimatePresence } from 'motion/react'
import { useCallback, useMemo, useState } from 'react'

import type { HomeEditorProps } from './home-editor.types'

import ContextMenu from './context-menu'
import DragGhost from './drag-ghost'
import EditorPage from './editor-page'
import { IconsProvider } from './icons.context'
import { geometryFor, ScreenProvider } from './screen.context'
import { useEditorDrag } from './use-editor-drag'
import { useEditorKeys } from './use-editor-keys'
import { useEditorMenu } from './use-editor-menu'
import { useOpenFolder } from './use-open-folder'
import { usePageScroller } from './use-page-scroller'
import { useSelectionActions } from './use-selection-actions'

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
    const [size, setSize] = useState({ height: 0, width: 0 })
    const geometry = useMemo(
        () => geometryFor(size.width, size.height, limits),
        [size, limits]
    )
    const { layout } = state
    const scroller = usePageScroller(layout.pages.length)
    const { openFolder, openFolderPage, setOpenFolderId } =
        useOpenFolder(layout)

    const { collisionDetection, dragging, handlers, hint, sensors } =
        useEditorDrag({
            dispatch,
            layout,
            onSelectionChange,
            openFolder,
            selection,
        })

    const { handleGroup, handleSelect } = useSelectionActions({
        dispatch,
        onSelectionChange,
        selection,
    })

    const handleClear = useCallback(() => {
        setOpenFolderId(null)
        onSelectionChange(new Set())
    }, [onSelectionChange, setOpenFolderId])

    const { closeMenu, menu, openMenu } = useEditorMenu({
        commands,
        dispatch,
        layout,
        limits,
        onGroup: handleGroup,
        onOpenFolder: setOpenFolderId,
        selection,
    })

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
                            <EditorPage
                                aspect={aspect}
                                dispatch={dispatch}
                                dock={layout.dock}
                                hint={hint}
                                index={index}
                                key={index}
                                limits={limits}
                                offline={offline}
                                onCloseFolder={() => {
                                    setOpenFolderId(null)
                                }}
                                onMeasure={index === 0 ? setSize : undefined}
                                onOpenFolder={setOpenFolderId}
                                onOpenMenu={openMenu}
                                onSelect={handleSelect}
                                openFolder={
                                    openFolderPage === index ? openFolder : null
                                }
                                selection={selection}
                                slots={slots}
                            />
                        ))}
                    </div>

                    <DragGhost limits={limits} slot={dragging} />

                    <AnimatePresence>
                        {menu ? (
                            <ContextMenu menu={menu} onClose={closeMenu} />
                        ) : null}
                    </AnimatePresence>
                </DndContext>
            </ScreenProvider>
        </IconsProvider>
    )
}
