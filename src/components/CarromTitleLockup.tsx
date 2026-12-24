interface CarromTitleLockupProps {
  compact?: boolean;
}

export function CarromTitleLockup({ compact = false }: CarromTitleLockupProps) {
  return (
    <div className={compact ? 'flex items-center gap-3' : 'flex flex-col items-start gap-3'}>
      <svg
        width={compact ? 38 : 64}
        height={compact ? 38 : 64}
        viewBox="0 0 80 80"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle cx="40" cy="40" r="36" stroke="#C99A45" strokeWidth="2.5" />
        <circle cx="40" cy="40" r="30" stroke="#B83227" strokeWidth="1.5" />
        {/* 8-point traditional Carrom rosette */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, idx) => (
          <g key={deg} transform={`rotate(${deg} 40 40)`}>
            <path
              d="M40 12 L44.2 31 L40 35 L35.8 31 Z"
              fill={idx % 2 === 0 ? '#B83227' : '#F4E9D8'}
            />
          </g>
        ))}
        <circle cx="40" cy="40" r="7.5" fill="#B83227" stroke="#F2CE82" strokeWidth="2" />
      </svg>

      <div className="min-w-0">
        <h1
          className={`font-display font-bold tracking-wide text-[#FAF0DC] leading-tight whitespace-nowrap ${
            compact ? 'text-2xl' : 'text-5xl lg:text-6xl'
          }`}
        >
          કેરમ રમત
        </h1>
        {!compact && (
          <p className="mt-1.5 text-sm text-[#D8C7AE]/85 tracking-wide">
            ક્લાસિક લાકડાનું બોર્ડ · સાચું ફિઝિક્સ · ગુજરાતી અનુભવ
          </p>
        )}
      </div>
    </div>
  );
}
