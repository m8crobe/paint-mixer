import type { Tool } from './Surface'

export function ToolIcon({
  tool,
  color,
  nozzle = false,
}: {
  tool: Tool
  color: string | null
  nozzle?: boolean
}) {
  const ink = color ?? '#ac86bc'
  return (
    <svg
      aria-hidden="true"
      data-tool={tool}
      viewBox="0 0 32 32"
      stroke="currentColor"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {tool === 'mix' && (
        <>
          <path d="M14 13 6 17 2.8 27q-.6 2.8 2.2 2.2L15 26l4-8Z" fill="#d5e0ea" />
          <path d="m16.5 15.5 4-4" />
          <path d="m18 10 6.8-7a3.1 3.1 0 0 1 4.3 4.4L22 14Z" fill="#dda8bb" />
          <path d="m7 25 6-6" stroke="white" />
        </>
      )}
      {tool === 'dropper' && (
        <>
          {nozzle ? (
            <path d="M13 8l1-6h4l1 6" fill={ink} />
          ) : (
            <path d="M12 7V3q0-1 1-1h6q1 0 1 1v4" fill="#dfe0eb" />
          )}
          <path d="m12 7-3 3-2 19h18l-2-19-3-3Z" fill="#fffaf4" />
          <path d="M9.9 10.5h12.2l.3 2.4H9.6ZM8.8 20h14.4l.6 5H8.2Z" stroke="none" fill={ink} />
          <path d="M13 16.5h6" stroke="#76687f" />
          <path d="M6.5 29.5h19M8 26.5h16" />
        </>
      )}
      {tool === 'paint' && (
        <>
          <path d="M5 10v16c0 4.5 22 4.5 22 0V10" fill="#fffaf4" />
          <path d="M6 15q10 3 20 0v9q-10 3-20 0Z" fill={ink} stroke="none" />
          <ellipse cx="16" cy="10" rx="11.5" ry="3.5" fill="#dfe0eb" />
          <ellipse cx="16" cy="10.7" rx="8.4" ry="1.8" fill={ink} stroke="none" />
          <path d="M8 13C8-1 24-1 24 13" />
        </>
      )}
      {tool === 'pick' && (
        <>
          <path d="m16 11-11 11-2 7 7-2 11-11" fill="#f6f3fa" />
          <path d="m9 23 5-5" stroke="#9067bd" strokeWidth="3" />
          <path d="m14 10 8 8 2-2-1-2 5-5a4 4 0 0 0-5.7-5.7L17 9l-1-1Z" fill="#bba1dc" />
        </>
      )}
    </svg>
  )
}
