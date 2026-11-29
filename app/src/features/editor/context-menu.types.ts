export interface ContextMenuProps {
    menu: ContextMenuState
    onClose: () => void
}

export interface ContextMenuState {
    items: MenuItem[]
    x: number
    y: number
}

export interface MenuItem {
    danger?: boolean
    disabled?: boolean
    label: string
    onPick: () => void
    shortcut?: string
}
