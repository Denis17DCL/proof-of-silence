import Head from 'next/head'
import Link from 'next/link'
import { Preview, Verify } from '../components/Player'
import styles from '../styles/history.module.css'

const events = [
  [
    1897,
    'Alphonse Allais',
    'A composition without notes',
    'A French humorist publishes a funeral march for a deaf man. The score consists entirely of empty measures.',
    'More than half a century before silence became a serious subject in experimental music, it was already a rather good joke.',
    'https://en.wikipedia.org/wiki/List_of_silent_musical_compositions',
  ],
  [
    1919,
    'Erwin Schulhoff',
    'Something to perform',
    'Schulhoff’s piano piece “In futurum” gives the performer two staves full of rests. There are time signatures, elaborate rhythms and very precise instructions.',
    'There is nothing to play.',
    'https://en.wikipedia.org/wiki/File:Erwin_Schulhoff_-_In_Futurum_-_rests_(original).jpg',
  ],
  [
    1951,
    'Robert Rauschenberg',
    'The silence of a painting',
    'Rauschenberg paints a series of canvases white. A visitor steps between the light and the painting. For a moment, the work has a new collaborator.',
    'The visitor moves on. So does the shadow.',
    'https://www.sfmoma.org/artwork/98.308.A-C/',
  ],
  [
    1952,
    'John Cage',
    '4′33″',
    'At a concert in Woodstock, New York, David Tudor sits at the piano for four minutes and thirty-three seconds without playing a note. Wind in the trees. Rain on the roof. People talking as they walk out.',
    'Cage has composed a piece of music that nobody can ever hear twice.',
    'https://www.moma.org/collection/works/163616',
  ],
  [
    1955,
    'Heinrich Böll',
    'The first collector',
    'In “Murke’s Collected Silences”, a radio editor saves the pauses cut from broadcasts. He splices the scraps of tape together and listens to them at home.',
    'Perhaps the first fictional collector of silence. We feel a certain affinity with him.',
    'https://en.wikipedia.org/wiki/Dr._Murke%27s_Collected_Silences',
  ],
  [
    1958,
    'Yves Klein',
    'An exhibition of emptiness',
    'A crowd gathers outside the Iris Clert gallery in Paris for the opening of “The Void”. Inside, the walls are white. The gallery is empty.',
    'For once, the visitors bring everything required to complete the exhibition.',
    'https://en.wikipedia.org/wiki/Yves_Klein#The_Void',
  ],
  [
    1959,
    'Yves Klein',
    'The ownership of nothing',
    'Klein begins selling Zones of Immaterial Pictorial Sensibility for gold. Each buyer receives a receipt. To complete the ritual, the buyer can burn it and watch Klein throw half the gold into the Seine.',
    'The blockchain would have made the paperwork considerably easier.',
    'https://en.wikipedia.org/wiki/Zone_de_Sensibilit%C3%A9_Picturale_Immat%C3%A9rielle',
  ],
  [
    1969,
    'John Lennon & Yoko Ono',
    'Two Minutes Silence',
    'On the second side of Life with the Lions, a recording of their baby’s heartbeat is followed by two minutes of silence.',
    'After the loss of their child, the silent track gives absence a duration.',
    'https://www.johnlennon.com/music/albums/unfinished-music-no-2-life-with-the-lions/',
  ],
  [
    2002,
    'Mike Batt',
    'Who owns silence?',
    'Batt credits a minute of silence to “Batt/Cage”. A copyright dispute makes headlines. Eight years later, Batt tells the press the whole affair was a publicity stunt.',
    'Even nothing can sound suspiciously familiar.',
    'https://en.wikipedia.org/wiki/4%E2%80%B233%E2%80%B3#:~:text=Mike%20Batt',
  ],
  [
    2014,
    'Vulfpeck',
    'Silence pays',
    'Vulfpeck releases Sleepify, an album of ten silent tracks, and asks fans to stream it while they sleep. The royalties help finance a free concert tour.',
    'For a brief moment in the music industry, sleeping becomes a paying gig.',
    'https://en.wikipedia.org/wiki/Sleepify',
  ],
  [
    2021,
    'Salvatore Garau',
    'An invisible sculpture',
    'An invisible sculpture titled Io Sono sells at auction for €15,000. The collector receives a certificate of authenticity and instructions on how much space the sculpture requires.',
    'Shipping is not an issue.',
    'https://news.artnet.com/art-world/italian-artist-auctioned-off-invisible-sculpture-15-000-1976181',
  ],
] as const

export default function History() {
  return (
    <main className={styles.history}>
      <Head>
        <title>A Brief History of Nothing · Proof of Silence</title>
        <meta
          name="description"
          content="From a funeral march without notes to 1,000 silences on Ethereum. A short history of silence in art, with three pieces to play."
        />
      </Head>
      <div className={styles.opening}>
        <small>1897　—　2026</small>
        <h1>
          A Brief History of <em>Nothing</em>
        </h1>
        <p>
          Silence has a surprisingly long history of being performed, recorded, exhibited, sold and
          occasionally disputed in court.
        </p>
        <svg viewBox="0 0 800 44" aria-hidden="true">
          {[6, 14, 22, 30, 38].map((y) => (
            <path key={y} d={`M0 ${y}h800`} />
          ))}
          {[0, 100, 200, 300, 400, 500, 600, 700, 793, 798].map((x) => (
            <path key={x} d={`M${x} 6v32`} />
          ))}
        </svg>
      </div>
      <ol className={styles.timeline}>
        {events.map(([year, artist, title, story, ending, url]) => (
          <li key={title}>
            <time>{year}</time>
            <div>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={'Source for ' + title + ' by ' + artist}
              >
                {artist} ↗
              </a>
              <h2>{title}</h2>
              <p>{story}</p>
              <p>{ending}</p>
            </div>
          </li>
        ))}
      </ol>
      <section className={styles.experiment}>
        <small>2026　 /　 PROOF OF SILENCE</small>
        <h2>What happens when silence becomes identical?</h2>
        <p>
          Throughout the history of art, silence has been composed, performed, recorded, exhibited
          and collected. We decided to make it mathematically identical.
        </p>
        <p>
          Every piece in Proof of Silence contains exactly 30 seconds of digital silence. At 44,100
          samples per second, that gives us 1,323,000 samples. Every single one of them zero.
        </p>
        <p>
          No ambient noise. No hidden frequencies. No subtle differences waiting to be discovered
          with better headphones.
        </p>
        <p>And yet, consider these three recordings.</p>
        <Preview history />
        <Verify />
        <h2>
          The audio has not changed.
          <br />
          <em>Something in your mind has.</em>
        </h2>
        <p>
          A single sentence is enough to give silence a location, a memory, a temperature, a sense
          of humour or an unbearable emotional weight.
        </p>
        <p>The listener becomes the source of everything the recording lacks.</p>
        <blockquote>
          John Cage invited us to listen to the world around us.{' '}
          <em>We invite you to listen to the world inside you.</em>
        </blockquote>
        <h2>An experiment in ownership</h2>
        <p>What exactly do you own when you purchase silence?</p>
        <p>
          Anyone can reproduce the audio. Anyone can listen to it. Anyone can create an unlimited
          supply of it at home.
        </p>
        <p>
          And yet there are only 1,000 pieces. Each has its own identity, rarity and history of
          ownership. Some may become considerably more expensive than others.
        </p>
        <p>We are particularly interested in why.</p>
        <h2>Nothing, permanently</h2>
        <p>
          Once inscribed, each work lives entirely on Ethereum. The contract stores the words, the
          attributes and the code that draws the cover and plays the silence.
        </p>
        <p>
          Anyone can reconstruct the work without this website, its creators or an external media
          host.
        </p>
        <p>
          Its silence can be mathematically verified.
          <br />
          Its artistic value cannot.
        </p>
        <h2>Absolute Silence</h2>
        <p>
          Of the 1,000 works in this collection, one contains no description. No suggestion of what
          to imagine. No story. No emotional direction.
        </p>
        <p>Just thirty seconds of silence.</p>
        <p>Naturally, it is the rarest piece in the collection.</p>
        <blockquote>
          The silence is identical.
          <br />
          <em>The experience is not.</em>
        </blockquote>
        <Link className="cta" href="/mint">
          Mint your moment of silence
        </Link>
        <footer>
          Proof of Silence is an independent art project. We generate all 30 seconds of silence
          ourselves. The artists and works mentioned here are cultural references. No original
          recordings are used. No affiliation or endorsement is implied.
        </footer>
      </section>
    </main>
  )
}
