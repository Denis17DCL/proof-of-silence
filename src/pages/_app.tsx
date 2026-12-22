import { chain } from '../lib/networks.js'
import type { AppProps } from 'next/app'
import Head from 'next/head'
import { SessionProvider } from '../components/Session'
import '../styles/site.css'
export default function App({ Component, pageProps, router }: AppProps) {
  if (router.pathname === '/deploy-mainnet') return <Component {...pageProps} />
  return (
    <SessionProvider>
      <Head>
        <title>Proof of Silence</title>
        <meta
          name="description"
          content={'1,000 moments of mathematically verified silence on ' + chain.name + '.'}
        />
      </Head>
      <Component key={router.pathname} {...pageProps} />
    </SessionProvider>
  )
}
