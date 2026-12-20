export type Edition = {
  id: number
  assigned: boolean
  owner: string
  published: boolean
  price: number
  k?: number
  line?: string
  topic?: string
  traits?: Record<string, number>
  format?: string
  rank?: number
  score?: number
  parts?: number[]
}
export type Inventory = {
  cards: Edition[]
  remaining: number[]
  sale: boolean
  creator: string
  canSettle: boolean
}
export const number = (n: number) => '#' + String(n).padStart(4, '0')
export const names = [
    'Awkward',
    'Funny',
    'Social',
    'Painful',
    'Existential',
    'Super Rare',
    'Sacred',
    'Absolute',
    'Art',
  ],
  counts = [250, 250, 200, 150, 80, 10, 9, 1, 50]
export const rarityNotes = [
  'The pause after a mistake, while everyone decides who will acknowledge it first.',
  'The instant before somebody breaks. Sometimes the effort to stay quiet is the funniest part.',
  'What passes between people when a glance, a gesture or an unanswered message says enough.',
  'The words arrive too late. These scenes linger on what someone wishes they had said.',
  'A small interruption in ordinary life leaves room for a very large question.',
  'Ten impossible sounds. Try to imagine one and notice what your mind puts in its place.',
  'Nine moments of stillness. A prayer, a breath, a room where everyone quietly waits together.',
  'The only piece without a description, theme or numeric traits. For 30 seconds, the player reads “Listening to …”. It holds rank #1 with 100 points.',
  'Fifty encounters with contemporary art, its price tags and the people paid to explain it.',
]
export const definitions = [
  ['Awkwardness', 'How desperately you want someone to say something.'],
  ['Emptiness', 'The measurable amount of nothing.'],
  ['Loneliness', 'How alone you feel in a room full of people.'],
  ['Inner Peace', 'The freedom to leave yourself unexplained.'],
  ['Emotional Damage', 'How long the moment stays with you. Therapy costs extra.'],
  ['Spiritual Depth', 'How close this silence brings you to enlightenment.'],
  ['Unspoken Words', 'Everything you meant to say, counted word by word.'],
  [
    'Artistic Pretentiousness',
    'How long you can stare at a wall socket before the guard tells you it’s a wall socket.',
  ],
]
export const sets = [
  [0, 6, 4],
  [0, 7, 3],
  [6, 2, 0],
  [4, 2, 1],
  [1, 5, 7],
  [5, 1, 7],
  [3, 5, 6],
  [],
  [7, 0, 1],
]
export const categoryOrder = [7, 6, 5, 8, 4, 3, 2, 0, 1]
export const themeGuide = {
  'Contemporary Art': [23, 'The pause between “I could do that” and “Then why didn’t you?”'],
  'Art Market': [13, 'The seconds between the last bid and the fall of the hammer.'],
  Performance: [
    14,
    'A whole room holding its breath, unsure whether applause would ruin the piece.',
  ],
  Countries: [
    16,
    'The moment a familiar gesture means something entirely different across a border.',
  ],
  Science: [18, 'The lab goes quiet. Someone runs the experiment again.'],
  Literature: [17, 'You close the book and sit with someone who never existed.'],
  Philosophy: [98, 'A perfectly ordinary question keeps you awake until sunrise.'],
  Music: [17, 'The conductor’s hands are still up. The last note is gone.'],
  Cinema: [18, 'The credits roll. The people you came with are waiting for you to stand up.'],
  Technology: [19, 'A blinking cursor where a reply ought to be.'],
  History: [17, 'The room just before someone signs a document that will redraw a map.'],
  Sport: [16, 'The ball is in the air. Fifty thousand people forget to breathe.'],
  'Everyday Life': [713, 'A fork stops halfway to someone’s mouth. You replay what you just said.'],
}
