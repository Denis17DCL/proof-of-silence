import { totalEditions } from '../lib/collection'

export function Supply({ minted }: { minted: number }) {
  return (
    <small className="supply" role="status">
      {minted.toLocaleString('en-US')} minted ·{' '}
      <strong>
        {(totalEditions - minted).toLocaleString('en-US')} of{' '}
        {totalEditions.toLocaleString('en-US')} left
      </strong>
    </small>
  )
}
