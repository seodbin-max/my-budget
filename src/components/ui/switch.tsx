/** DESIGN.md 스위치. 누르는 곳은 44px 이상. */
export function Switch({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      className="grid min-h-11 shrink-0 place-items-center rounded-control focus-visible:outline-2 focus-visible:outline-link"
      onClick={() => onChange(!checked)}
    >
      <span className={`flex h-8 w-13 rounded-full p-[3px] ${checked ? 'justify-end bg-pri' : 'justify-start bg-off'}`}>
        <span className="size-6.5 rounded-full bg-white" />
      </span>
    </button>
  )
}
