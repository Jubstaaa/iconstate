import {
    currentMonitor,
    getCurrentWindow,
    LogicalSize,
} from '@tauri-apps/api/window'

export const fitWindow = async (overflow: number) => {
    const window_ = getCurrentWindow()
    const factor = await window_.scaleFactor()
    const outer = (await window_.outerSize()).toLogical(factor)
    const monitor = await currentMonitor()
    const room = monitor
        ? monitor.size.toLogical(factor).width - 40
        : outer.width + overflow

    const width = Math.round(
        Math.max(360, Math.min(outer.width + overflow, room))
    )

    if (width === Math.round(outer.width)) {
        return
    }

    await window_.setSize(new LogicalSize(width, Math.round(outer.height)))
}
