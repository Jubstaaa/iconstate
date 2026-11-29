interface PageDotsProps {
    active: number
    count: number
    onGo: (page: number) => void
}

export default function PageDots({ active, count, onGo }: PageDotsProps) {
    return (
        <div className="flex items-center justify-center gap-2">
            {Array.from({ length: count }, (_, page) => (
                <button
                    aria-label={`Page ${page + 1}`}
                    className={`size-[7px] rounded-full transition ${
                        page === active
                            ? 'bg-white'
                            : 'bg-white/35 hover:bg-white/60'
                    }`}
                    key={page}
                    onClick={() => {
                        onGo(page)
                    }}
                />
            ))}
        </div>
    )
}
