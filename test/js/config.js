window.SITE_CONFIG = {
  dataUrl: 'https://dxrnjtzmvnlpsxuqfubw.supabase.co/functions/v1/site',
  testSite: true,
  // Keeps this copy's saved sign-ins apart from the real site's when both are on the same address.
  storePrefix: 'bigpp-',
  dataTimeout: 20000,
  siteLock: true,
  rerollBelow: 25,
  minimums: [25, 28, 30],
  competitionPoints: 1200,
  competitionQuests: 24,
  repeatLimit: 4,
  competitionStartDay: 2,
  competitionStartHour: 9,
  competitionLengthHours: 132,
  sisterGuild: '',
  contactName: 'PistilWhip',
  leadership: [
    { role: 'leader', names: ['Zee'] },
    { role: 'coLeader', names: ['LadyDyan', { name: 'Kan', also: ['Kanyounotbe', 'Kanyoutho'] }, 'CharleyBread'] },
    { role: 'elder', names: ['Steph', 'Bearie', 'Charleyx39', 'Scarlett Ohara'] },
    { role: 'elite', names: ['PistilWhip', 'Sheila', 'Lady Lin'] }
  ],
  languages: [
    ['en', 'English'],
    ['tr', 'Türkçe'],
    ['id', 'Bahasa Indonesia']
  ],
  locales: { en: 'en-GB', tr: 'tr-TR', id: 'id-ID' },
  rarityOrder: ['UR', 'SSR', 'SR', 'R', 'N', '']
};
