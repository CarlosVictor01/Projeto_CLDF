export function LoginBadge() {
  return (
    <span className="block size-14 shrink-0 rounded-full shadow-sm">
      <svg
        viewBox="0 0 120 120"
        className="w-full h-full object-contain"
        role="img"
        aria-label="CLDF"
      >
        <circle cx="60" cy="60" r="60" fill="#f3edd3" />
        <path fill="#ffc400" d="M60 10Q54 34 32 51V60Q47 64 57 72V61Q49 55 42 53Q53 43 60 30Q67 43 78 53Q71 55 63 61V72Q73 64 88 60V51Q66 34 60 10Z" />
        <path fill="#008447" d="M32 58Q46 61 57 69V74Q45 65 32 63ZM88 58Q74 61 63 69V74Q75 65 88 63Z" />
        {/* Traços vetoriais mantêm as quatro letras independentes das fontes instaladas. */}
        <g fill="none" stroke="#343638" strokeWidth="5" strokeLinejoin="round">
          <path d="M39 82A9 9 0 1 0 39 96" />
          <path d="M46 78V98H58" />
          <path d="M64 80H70A9 9 0 0 1 70 98H64Z" />
          <path d="M99 80H86V100M86 89H97" />
        </g>
      </svg>
    </span>
  )
}
