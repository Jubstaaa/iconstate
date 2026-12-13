import { useState } from 'react'
import { Toaster } from 'sonner'

import type { EditorCommands } from './features/editor/home-editor.types'

import DiffReview from './features/diff-review/diff-review'
import HomeEditor from './features/editor/home-editor'
import { useBusyGuard } from './hooks/use-busy-guard'
import { useDevices } from './hooks/use-devices'
import { useErrorReportsNotice } from './hooks/use-error-reports-notice'
import { useLayout } from './hooks/use-layout'
import { usePlanner } from './hooks/use-planner'
import { useProgressFeed } from './hooks/use-progress-feed'
import { useUpdateCheck } from './hooks/use-update-check'

export default function App() {
    const { busy, guard, working } = useBusyGuard()
    const { setStatus, status } = useProgressFeed(working)
    const [selection, setSelection] = useState<Set<string>>(new Set())
    const serial = useDevices()
    const layout = useLayout(guard, serial)
    const planner = usePlanner({
        baseline: layout.baseline,
        dispatch: layout.dispatch,
        edited: layout.edited,
        guard,
        limits: layout.limits,
        setStatus,
    })

    useUpdateCheck()
    useErrorReportsNotice()

    const commands: EditorCommands = {
        busy,
        canUndoWrite: Boolean(serial),
        dirty: layout.dirty,
        onDiscard: layout.discard,
        onPropose: planner.propose,
        onReload: layout.reload,
        onReview: layout.review,
        onSaveRules: planner.saveMine,
        onUndoWrite: layout.undoWrite,
    }

    let offline = ''

    if (!layout.baseline) {
        offline = busy
            ? status || 'Reading your iPhone…'
            : 'No iPhone connected.\nPlug one in over USB and tap Trust on the phone.'
    }

    return (
        <>
            <HomeEditor
                aspect={layout.aspect}
                commands={commands}
                dispatch={layout.dispatch}
                icons={layout.icons}
                limits={layout.limits}
                offline={offline}
                selection={selection}
                state={layout.state}
                onSelectionChange={setSelection}
            />

            <Toaster
                gap={8}
                offset={118}
                position="bottom-center"
                theme="dark"
                toastOptions={{
                    style: {
                        backdropFilter: 'blur(24px)',
                        background: 'rgba(28,31,38,0.92)',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '999px',
                        color: '#e9edf3',
                        fontSize: '12px',
                    },
                }}
            />

            {layout.change ? (
                <DiffReview
                    busy={busy}
                    change={layout.change}
                    onApply={layout.apply}
                    onCancel={layout.closeReview}
                />
            ) : null}
        </>
    )
}
