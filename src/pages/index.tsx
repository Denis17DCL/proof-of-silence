import { XLink } from '../components/XLink'
import { names, definitions, themeGuide } from '../lib/collection'
import { chain } from '../lib/networks.js'
import Link from 'next/link'
import { Preview, Verify } from '../components/Player'
import { Rarities } from '../components/Rarities'
import { address, explorer, awaitingDeployment } from '../lib/contract'
export default function Home() {
  return (
    <main id="listen" className="sample">
      <article>
        <small id="chainMark">100% ON-CHAIN</small>
        <h2>Proof of Silence</h2>
        <p>
          We recorded absolutely nothing.
          <br />
          1,000 times.
        </p>
        <p>
          Each track contains 30 seconds of mathematically verified silence. A few words give your
          imagination something to do.
        </p>
        <p>Inscribe your piece to store its words, artwork and player on {chain.name}.</p>
        <p>Some call it conceptual art. Others call it nothing. Both are correct.</p>
        <p className="artline">Listen. Feel the difference.</p>
        <Link className="cta" href="/mint">
          Mint your moment of silence
        </Link>
        <p>
          {chain.id === 1 ? chain.name : 'Sepolia testnet'} ·{' '}
          {awaitingDeployment ? (
            'Catalogue 05 · Preview'
          ) : (
            <a href={explorer + '/address/' + address}>Contract ↗</a>
          )}
        </p>
      </article>
      <Preview />
      <div id="homeMore">
        <div className="chapter">
          <div>
            <small>01　 /　 {chain.name.toUpperCase()}</small>
            <h2>
              We put nothing on the blockchain.
              <br />
              <span>Literally.</span>
            </h2>
            <p>Mathematically verifiable silence.</p>
            <p>
              Once inscribed, each work lives on Ethereum. Its words, artwork and player can be
              retrieved from the contract even if this website disappears.
            </p>
            <Verify />
          </div>
          <div className="spec">
            <small>SILENCE　 /　 MONO</small>
            <dl>
              <dt>Duration</dt>
              <dd>30 sec</dd>
              <dt>Sample rate</dt>
              <dd>44,100 Hz</dd>
              <dt>Amplitude</dt>
              <dd>0</dd>
            </dl>
            <small>AFTER INSCRIPTION</small>
            <dl id="stored">
              <dt>Silence generator</dt>
              <dd>On-chain ✓</dd>
              <dt>Description</dt>
              <dd>On-chain ✓</dd>
              <dt>Artwork</dt>
              <dd>On-chain ✓</dd>
              <dt>Interactive player</dt>
              <dd>On-chain ✓</dd>
              <dt>Metadata</dt>
              <dd>On-chain ✓</dd>
            </dl>
          </div>
        </div>
        <div className="chapter" id="collection">
          <div>
            <small>02　 /　 1,000 EDITIONS</small>
            <h2>The Collection</h2>
            <p>
              {names.length} categories of silence.{' '}
              <Link href="/explore?tab=themes">{Object.keys(themeGuide).length} themes</Link> set
              the scene. <Link href="/explore?tab=traits">{definitions.length} traits</Link> measure
              everything from inner peace to market delusion.
            </p>
            <p>33 historical pieces revisit silence in art.</p>
            <p>Proof of Silence is an independent art project.</p>
            <p>
              <strong>We generate all 30 seconds of silence ourselves.</strong>
            </p>
            <p>
              <em>
                The artists and works mentioned here are cultural references. No original recordings
                are used. No affiliation or endorsement is implied.
              </em>
            </p>
            <p>
              Only 20 pieces belong to the three rarest categories. Open a row to see what makes
              each one different.
            </p>
            <Link href="/explore?tab=rarities">Explore the collection →</Link>
          </div>
          <Rarities />
        </div>
        <div className="steps">
          <small>03　 /　 HOW IT WORKS</small>
          <div className="stepsGrid">
            <div>
              <h3>Mint</h3>
              <p>
                Choose your offer from $1 in {chain.native}. You pay the offer, Chainlink fee and
                gas. Chainlink randomly selects your piece using the odds for your offer.
              </p>
            </div>
            <div>
              <h3>Inscribe</h3>
              <p>
                Keep it sealed or unlock playback. Sign a free ownership check, then pay gas in a
                second transaction to record your work on {chain.name}.
              </p>
            </div>
            <div>
              <h3>Play</h3>
              <p>
                Press Play to see the words as your 30 seconds begin. Once inscribed, your piece is
                open to everyone in Explore.
              </p>
            </div>
          </div>
          <Link className="cta" href="/mint">
            Mint your moment of silence
          </Link>
        </div>
        <footer className="social-footer">
          <XLink />
          <em>Occasionally, we say something.</em>
        </footer>
      </div>
    </main>
  )
}
