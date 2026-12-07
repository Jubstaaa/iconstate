import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuShortcut,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import type { ContextMenuProps } from './context-menu.types'

export default function ContextMenu({ menu, onClose }: ContextMenuProps) {
    return (
        <DropdownMenu
            onOpenChange={open => {
                if (!open) onClose()
            }}
            open>
            <DropdownMenuTrigger asChild>
                <span
                    aria-hidden
                    className="fixed size-0"
                    style={{ left: menu.x, top: menu.y }}
                />
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="start"
                className="w-auto min-w-52 rounded-xl border border-white/10 bg-[#1c1f26]/95 p-1 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.8)] ring-0 backdrop-blur-xl"
                collisionPadding={8}
                onCloseAutoFocus={event => {
                    event.preventDefault()
                }}
                sideOffset={0}>
                {menu.items.map((item, index) =>
                    item.label === '—' ? (
                        <DropdownMenuSeparator
                            className="my-1 bg-white/10"
                            key={`sep-${index}`}
                        />
                    ) : (
                        <DropdownMenuItem
                            className="justify-between gap-6 rounded-lg px-2.5 py-1.5 text-[13px] text-chalk focus:bg-white/10 data-[variant=destructive]:text-alarm data-[variant=destructive]:focus:bg-alarm/15 data-disabled:text-dim/50 data-disabled:opacity-100"
                            disabled={item.disabled}
                            key={item.label}
                            onSelect={item.onPick}
                            variant={item.danger ? 'destructive' : 'default'}>
                            {item.label}
                            {item.shortcut ? (
                                <DropdownMenuShortcut className="text-[11px] tracking-normal text-dim">
                                    {item.shortcut}
                                </DropdownMenuShortcut>
                            ) : null}
                        </DropdownMenuItem>
                    )
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    )
}
