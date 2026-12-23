import { XLink } from './XLink'
import { chain, chainHex } from '../lib/networks.js'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useRouter } from 'next/router'
import Link from 'next/link'
import { isError, Interface } from 'ethers'
import { abi, errorMessages, minutesKey } from '../lib/contract'
import { wallet, type Session } from '../lib/wallet'
import type { Inventory } from '../lib/collection'
const disconnected = 'proof.wallet.disconnected'
type Task = (notify: (text: string) => void) => Promise<void>
function useStateModel() {
  const [session, set] = useState<Session>()
  const [data, update] = useState<Inventory>()
  const [failure, fail] = useState(false)
  const [status, message] = useState('')
  const [busy, lock] = useState(false)
  const seq = useRef(0)
  const loading = useRef(false)
  const latestBlock = useRef(0)
  const refresh = useCallback(async () => {
    const request = ++seq.current
    loading.current = true
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    try {
      const response = await fetch('/api/editions', {
        cache: 'no-store',
        signal: controller.signal,
      })
      if (!response.ok) throw Error()
      const result = await response.json()
      if (request === seq.current && (result.block ?? 0) >= latestBlock.current) {
        latestBlock.current = result.block ?? 0
        update(result)
        fail(false)
      }
    } catch {
      if (request === seq.current) fail(true)
    } finally {
      clearTimeout(timeout)
      if (request === seq.current) loading.current = false
    }
  }, [])
  const router = useRouter()
  const account = session?.signer.address.toLowerCase()
  const pending =
    account &&
    data?.cards.some(
      (item) =>
        item.owner === account &&
        !item.assigned &&
        (router.pathname === '/collection' ||
          (router.pathname === '/mint' && item.id === Number(router.query.id))),
    )
  const interval = pending ? 3000 : router.query.id ? 6000 : 30000
  useEffect(() => {
    if (['/mint', '/collection', '/explore'].includes(router.pathname)) void refresh()
  }, [refresh, router.pathname, router.query.id])
  useEffect(() => {
    if (!['/mint', '/collection', '/explore'].includes(router.pathname)) return
    function poll() {
      if (!document.hidden && !loading.current) void refresh()
    }
    const timer = setInterval(poll, interval)
    document.addEventListener('visibilitychange', poll)
    window.addEventListener('focus', poll)
    window.addEventListener('online', poll)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', poll)
      window.removeEventListener('focus', poll)
      window.removeEventListener('online', poll)
    }
  }, [refresh, router.pathname, interval])
  useEffect(() => {
    const eth = window.ethereum
    function reset() {
      set(undefined)
      message('')
    }
    eth?.on?.('accountsChanged', reset)
    eth?.on?.('chainChanged', reset)
    if (!localStorage.getItem(disconnected))
      eth
        ?.request({ method: 'eth_accounts' })
        .then(async (accounts) => {
          if (
            Array.isArray(accounts) &&
            accounts.length &&
            (await eth.request({ method: 'eth_chainId' })) === chainHex
          )
            set(await wallet())
        })
        .catch(() => {})
    return () => {
      eth?.removeListener?.('accountsChanged', reset)
      eth?.removeListener?.('chainChanged', reset)
    }
  }, [])
  async function run(task: Task) {
    if (busy) return
    lock(true)
    message('')
    try {
      await task(message)
      message('')
      await refresh()
    } catch (error) {
      if (isError(error, 'CALL_EXCEPTION') && error.data && error.data.length >= 10) {
        const name = new Interface(abi).getError(error.data.slice(0, 10))?.name
        if (name && Object.hasOwn(errorMessages, name)) {
          message(errorMessages[name as keyof typeof errorMessages])
          return
        }
      }
      message(
        error instanceof Error
          ? ('shortMessage' in error ? String(error.shortMessage) : error.message).slice(0, 180)
          : 'Please retry.',
      )
    } finally {
      lock(false)
    }
  }
  return {
    session,
    account,
    connect: () =>
      run(async () => {
        const next = await wallet()
        localStorage.removeItem(disconnected)
        set(next)
      }),
    disconnect: () => {
      set(undefined)
      message('')
      localStorage.setItem(disconnected, '1')
      void window.ethereum
        ?.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] })
        .catch(() => {})
    },
    run,
    status,
    busy,
    data,
    refresh,
    failure,
  }
}
const Context = createContext<(ReturnType<typeof useStateModel> & { minutes: string }) | null>(null)
export const useSession = () => useContext(Context)!
function HeaderActions({ minutes }: { minutes: string }) {
  const { account, busy, connect, disconnect } = useSession()
  const [panel, open] = useState<'wallet' | 'time' | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!panel) return
    function outside(e: Event) {
      if (e.target instanceof Element && !e.target.closest('.header-popover')) open(null)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (panel === 'wallet') trigger.current?.focus()
        open(null)
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [panel])
  return (
    <>
      <div
        className="total header-popover"
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse' && panel !== 'wallet') open('time')
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse' && panel === 'time') open(null)
        }}
      >
        <button
          className="counter"
          aria-describedby="global-info"
          onFocus={() => open('time')}
          onClick={() => open('time')}
        >
          <strong>{minutes}</strong> min<small>Global silence</small>
        </button>
        <span className="popover" id="global-info" role="tooltip" hidden={panel !== 'time'}>
          Total minutes of silence everyone has listened to on this site, including previews.
        </span>
      </div>
      <div className="wallet-actions">
        <XLink icon />
        <div className="header-popover">
          {account ? (
            <>
              <button
                ref={trigger}
                className="link"
                disabled={busy}
                aria-expanded={panel === 'wallet'}
                onClick={() => open(panel === 'wallet' ? null : 'wallet')}
              >
                {account.slice(0, 6)}…{account.slice(-4)} <span aria-hidden>⌄</span>
              </button>
              {panel === 'wallet' && (
                <div className="popover wallet-menu">
                  <button
                    className="link"
                    disabled={busy}
                    onClick={() => {
                      open(null)
                      disconnect()
                    }}
                  >
                    Disconnect
                  </button>
                </div>
              )}
            </>
          ) : (
            <button className="link" disabled={busy} onClick={connect}>
              Connect wallet
            </button>
          )}
        </div>
      </div>
    </>
  )
}
export function SessionProvider({ children }: { children: ReactNode }) {
  const state = useStateModel()
  const { account, status, failure, refresh } = state
  const { pathname } = useRouter()
  const [minutes, set] = useState('—')
  useEffect(() => {
    function read() {
      fetch('/api/minutes', { headers: { 'X-POS-Collection': minutesKey } })
        .then(async (r) => {
          if (r.ok) set(((await r.json()) / 60000).toFixed(2))
        })
        .catch(() => {})
    }
    read()
    window.addEventListener('listened', read)
    return () => window.removeEventListener('listened', read)
  }, [])
  return (
    <Context.Provider value={{ ...state, minutes }}>
      <header>
        <Link href="/">
          <b>Proof of Silence</b>
        </Link>
        <div className="links">
          {['About', 'History', 'Explore', 'Mint', 'My Collection'].map((label, i) => {
            const href = ['/', '/history', '/explore', '/mint', '/collection'][i]
            return (
              <Link key={href} className={pathname === href ? 'active' : ''} href={href}>
                {label}
              </Link>
            )
          })}
        </div>
        <HeaderActions key={account} minutes={minutes} />
      </header>
      {status && (
        <div className="notice" role="status">
          {status}
        </div>
      )}
      {failure && ['/mint', '/collection', '/explore'].includes(pathname) && (
        <div role="alert">
          {chain.name} data unavailable.{' '}
          <button className="link" onClick={refresh}>
            Retry
          </button>
        </div>
      )}
      {children}
    </Context.Provider>
  )
}
