export function BrandMark({ size = 34, className = '' }: { size?: number; className?: string }) {
  return (
    <img
      src="/images/logo-mark.png"
      alt=""
      width={size}
      height={size}
      className={`brand-logo ${className}`.trim()}
      aria-hidden="true"
      decoding="async"
    />
  )
}
