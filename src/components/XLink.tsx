export function XLink({ icon = false }: { icon?: boolean }) {
  return (
    <a
      href="https://x.com/proofofsilence0"
      target="_blank"
      rel="noopener noreferrer"
      className={icon ? 'x-icon' : undefined}
      aria-label={icon ? 'Proof of Silence on X' : undefined}
    >
      {icon ? (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932zM17.61 20.644h2.039L6.486 3.24H4.298z" />
        </svg>
      ) : (
        'Follow us on X ↗'
      )}
    </a>
  )
}
