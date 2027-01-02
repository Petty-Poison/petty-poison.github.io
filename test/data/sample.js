window.SITE_DATA = {
  sample: true,
  updated: '2026-12-20T18:00:00Z',
  statusUpdated: '2026-12-21T12:30:00Z',
  guild: { rank: 'A', level: 12 },
  results: [
    { date: '2026-12-21', rank: 3, score: 14200 },
    { date: '2026-12-14', rank: 5, score: 12950 },
    { date: '2026-12-07', rank: 4, score: 13400 }
  ],
  announcements: [
    {
      date: '2026-12-21',
      pinned: true,
      until: '2026-12-22T09:00:00Z',
      en: 'New competition starts Tuesday at 09:00 UTC. Please reroll anything under 25 points!',
      tr: 'Yeni yarışma Salı 09:00 UTC’de başlıyor. Lütfen 25 puanın altındaki her şeyi yenileyin!',
      id: 'Kompetisi baru mulai Selasa pukul 09:00 UTC. Tolong reroll semua yang di bawah 25 poin!',
      auto: ['id']
    },
    {
      date: '2026-12-14',
      pinned: false,
      en: 'Welcome to the new guild site! Tell us if anything looks wrong.',
      tr: '',
      id: ''
    }
  ],
  flowers: [
    {
      name: 'Forest Hart', tr: 'Orman Geyiği', id: 'Rusa Hutan', rarity: 'UR', points: 30, source: 'Flower Pack',
      result: 'keep', reason: 'keep',
      canTake: [
        { name: 'Moonpetal', bonus: 3, points: 33, status: 'remaining', favorite: true },
        { name: 'Lilac Lune', bonus: 2, points: 32, status: 'remaining', favorite: false },
        { name: 'Thornbelle', bonus: 1, points: 31, status: 'standard', favorite: false },
        { name: 'Rosalind Vex', bonus: 0, points: 30, status: 'remaining', favorite: false }
      ],
      done: [{ name: 'Velvetine', status: 'gem' }],
     
      inactive: ['Hemlock Hollow']
    },
    {
      name: 'Deep Sea Star Scales', rarity: 'UR', points: 30, source: 'Flower Pack',
      result: 'keep', reason: 'keep',
      canTake: [
        { name: 'Moonpetal', bonus: 4, points: 34, status: 'remaining', favorite: false },
        { name: 'Sablewren', bonus: 2, points: 32, status: 'standard', favorite: false },
        { name: 'Briarwick', bonus: 0, points: 30, status: 'remaining', favorite: false },
        { name: 'Lilac Lune', bonus: 0, points: 30, status: 'remaining', favorite: true }
      ],
      done: [{ name: 'Nightshade Nell', status: 'hero' }],
     
      inactive: []
    },
    {
      name: 'Crystal Ocean Palace', rarity: 'UR', points: 30, source: 'Flower Pack',
      result: 'keep', reason: 'keep',
      canTake: [
        { name: 'Sablewren', bonus: 3, points: 33, status: 'standard', favorite: false },
        { name: 'Thornbelle', bonus: 1, points: 31, status: 'standard', favorite: false },
        { name: 'Moonpetal', bonus: 0, points: 30, status: 'remaining', favorite: false },
        { name: 'Rosalind Vex', bonus: 0, points: 30, status: 'remaining', favorite: false }
      ],
      done: [], inactive: []
    },
    {
      name: 'Dragon Chant', rarity: 'UR', points: 30, source: 'Event',
      result: 'keep', reason: 'keep',
      canTake: [
        { name: 'Briarwick', bonus: 1, points: 31, status: 'remaining', favorite: false },
        { name: 'Lilac Lune', bonus: 0, points: 30, status: 'remaining', favorite: false },
        { name: 'Rosalind Vex', bonus: 0, points: 30, status: 'remaining', favorite: false }
      ],
      done: [{ name: 'Foxglove Fae', status: 'gem' }], inactive: []
    },
    {
      name: 'Angel of Paradise', rarity: 'UR', points: 28, source: 'Event',
      result: 'keep', reason: 'keep',
      canTake: [
        { name: 'Moonpetal', bonus: 1, points: 29, status: 'remaining', favorite: false },
        { name: 'Sablewren', bonus: 0, points: 28, status: 'standard', favorite: false },
        { name: 'Lilac Lune', bonus: 0, points: 28, status: 'remaining', favorite: false },
        { name: 'Rosalind Vex', bonus: 0, points: 28, status: 'remaining', favorite: false }
      ],
      done: [], inactive: []
    },
    {
      name: 'Midnight Feather Song', rarity: 'UR', points: 28, source: 'Flower Pack',
      result: 'keep', reason: 'keep',
      canTake: [
        { name: 'Moonpetal', bonus: 2, points: 30, status: 'remaining', favorite: false },
        { name: 'Lilac Lune', bonus: 0, points: 28, status: 'remaining', favorite: false }
      ],
      done: [{ name: 'Velvetine', status: 'gem' }], inactive: []
    },
    {
      name: 'Leo-Golden Court', rarity: 'UR', points: 28, source: 'Zodiac',
      result: 'keep', reason: 'keep',
      canTake: [
        { name: 'Sablewren', bonus: 4, points: 32, status: 'standard', favorite: true }
      ],
      done: [{ name: 'Nightshade Nell', status: 'hero' }], inactive: []
    },
    {
      name: 'Hazeglow Fan', rarity: 'SSR', points: 25, source: 'Flower Pack',
      result: 'keep', reason: 'keep',
      canTake: [
        { name: 'Rosalind Vex', bonus: 0, points: 25, status: 'remaining', favorite: false }
      ],
      done: [], inactive: []
    },
    {
      name: 'Cloudwhale’s Ballad', rarity: 'UR', points: 31, source: 'Event',
      result: 'reroll', reason: 'inactiveOnly',
      canTake: [], done: [], inactive: ['Hemlock Hollow']
    },
    {
      name: 'Starlight Radiance', rarity: 'SSR', points: 25, source: 'Respledent Dragon Era',
      result: 'reroll', reason: 'doneOrMin',
      canTake: [],
      done: [
        { name: 'Velvetine', status: 'gem' },
        { name: 'Foxglove Fae', status: 'gem' },
        { name: 'Nightshade Nell', status: 'hero' }
      ],
     
      inactive: ['Hemlock Hollow']
    },
    {
      name: 'Joyful Ginko Sonata', rarity: 'SSR', points: 25, source: 'Flower Pack',
      result: 'reroll', reason: 'allDone',
      canTake: [], done: [{ name: 'Foxglove Fae', status: 'gem' }, { name: 'Velvetine', status: 'gem' }], inactive: []
    },
    {
      name: 'Wonderland Tick-tock', rarity: 'SSR', points: 25, source: 'Flower Pack',
      result: 'reroll', reason: 'minHigher',
      canTake: [], done: [], inactive: []
    },
    {
      name: 'Purple Flameheart', rarity: 'SSR', points: 25, source: 'Flower Pack',
      result: 'reroll', reason: 'nobody',
      canTake: [], done: [], inactive: []
    },
    {
      name: 'Blossom Spirit Song', rarity: 'UR', points: 28, source: 'Event',
      result: 'chat', reason: 'unsynced',
      canTake: [], done: [], inactive: []
    },
    { name: 'Cyan Chrysanthemum', rarity: 'SR', points: 23, result: 'reroll', reason: 'under' },
    { name: 'Pink Hibiscus', rarity: 'SR', points: 21, result: 'reroll', reason: 'under' },
    { name: 'Blue Larkspur', rarity: 'R', points: 14, result: 'reroll', reason: 'under' }
  ],
  florists: [
    {
      name: 'Moonpetal', status: 'remaining', minimum: 25, totalPoints: 486, flowerCount: 21,
      top: [
        { name: 'Deep Sea Star Scales', rarity: 'UR', points: 34, bonus: 4, favorite: false },
        { name: 'Forest Hart', rarity: 'UR', points: 33, bonus: 3, favorite: true },
        { name: 'Midnight Feather Song', rarity: 'UR', points: 30, bonus: 2, favorite: false },
        { name: 'Crystal Ocean Palace', rarity: 'UR', points: 30, bonus: 0, favorite: false },
        { name: 'Angel of Paradise', rarity: 'UR', points: 29, bonus: 1, favorite: false }
      ],
      rarityPoints: { UR: 156, SSR: 100 },
      scores: [{ end: '2026-12-20', score: 1180, current: false }, { end: '2026-12-13', score: 0, current: false }]
    },
    {
      name: 'Sablewren', status: 'standard', minimum: 25, totalPoints: 402, flowerCount: 17,
      top: [
        { name: 'Crystal Ocean Palace', rarity: 'UR', points: 33, bonus: 3, favorite: false },
        { name: 'Leo-Golden Court', rarity: 'UR', points: 32, bonus: 4, favorite: true },
        { name: 'Deep Sea Star Scales', rarity: 'UR', points: 32, bonus: 2, favorite: false },
        { name: 'Angel of Paradise', rarity: 'UR', points: 28, bonus: 0, favorite: false }
      ],
      rarityPoints: { UR: 125, SSR: 75 }
    },
    {
      name: 'Lilac Lune', status: 'remaining', minimum: '', totalPoints: 377, flowerCount: 19,
      top: [
        { name: 'Forest Hart', rarity: 'UR', points: 32, bonus: 2, favorite: false },
        { name: 'Deep Sea Star Scales', rarity: 'UR', points: 30, bonus: 0, favorite: true },
        { name: 'Dragon Chant', rarity: 'UR', points: 30, bonus: 0, favorite: false },
        { name: 'Midnight Feather Song', rarity: 'UR', points: 28, bonus: 0, favorite: false },
        { name: 'Angel of Paradise', rarity: 'UR', points: 28, bonus: 0, favorite: false }
      ],
      rarityPoints: { UR: 148, SSR: 50 }
    },
    {
      name: 'Rosalind Vex', status: 'remaining', minimum: 25, totalPoints: 310, flowerCount: 15,
      top: [
        { name: 'Forest Hart', rarity: 'UR', points: 30, bonus: 0, favorite: false },
        { name: 'Crystal Ocean Palace', rarity: 'UR', points: 30, bonus: 0, favorite: false },
        { name: 'Dragon Chant', rarity: 'UR', points: 30, bonus: 0, favorite: false },
        { name: 'Angel of Paradise', rarity: 'UR', points: 28, bonus: 0, favorite: false },
        { name: 'Hazeglow Fan', rarity: 'SSR', points: 25, bonus: 0, favorite: false }
      ],
      rarityPoints: { UR: 118, SSR: 25 }
    },
    {
      name: 'Thornbelle', status: 'standard', minimum: 28, totalPoints: 298, flowerCount: 14,
      top: [
        { name: 'Forest Hart', rarity: 'UR', points: 31, bonus: 1, favorite: false },
        { name: 'Crystal Ocean Palace', rarity: 'UR', points: 31, bonus: 1, favorite: false }
      ],
      rarityPoints: { UR: 62, SSR: 50 }
    },
    {
      name: 'Briarwick', status: 'remaining', minimum: 30, totalPoints: 265, flowerCount: 12,
      top: [
        { name: 'Dragon Chant', rarity: 'UR', points: 31, bonus: 1, favorite: false },
        { name: 'Deep Sea Star Scales', rarity: 'UR', points: 30, bonus: 0, favorite: false }
      ],
      rarityPoints: { UR: 61, SSR: 75 }
    },
    { name: 'Velvetine', status: 'gem', minimum: 25, totalPoints: 340, flowerCount: 16, top: [], rarityPoints: { UR: 90, SSR: 50 }, scores: [{ end: '2026-12-27', score: 1310, current: true }, { end: '2026-12-20', score: 1205, current: false }, { end: '2026-12-13', score: 1250, current: false }] },
    { name: 'Foxglove Fae', status: 'gem', minimum: 25, totalPoints: 290, flowerCount: 13, top: [], rarityPoints: { UR: 60, SSR: 50 } },
    { name: 'Nightshade Nell', status: 'hero', minimum: 25, totalPoints: 420, flowerCount: 18, top: [], rarityPoints: { UR: 120, SSR: 25 } },
    { name: 'Hemlock Hollow', status: 'inactive', minimum: '', totalPoints: 150, flowerCount: 8, top: [], rarityPoints: { UR: 31 } }
  ]
};
