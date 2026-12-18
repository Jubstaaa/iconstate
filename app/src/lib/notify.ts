import { toast } from 'sonner'

const WORK = 'iconstate-work'

export const notifyProgress = (message: string) =>
    toast.loading(message, { duration: Infinity, id: WORK })

export const notifyDone = (message: string) =>
    toast.success(message, { duration: 2200, id: WORK })

export const notifyAdjusted = (message: string) =>
    toast.warning(message, { duration: 6000 })

export const notifyFailed = (message: string) =>
    toast.error(message, { duration: 6000, id: WORK })

export const notifyIdle = () => toast.dismiss(WORK)
