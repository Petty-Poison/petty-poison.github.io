window.ADMIN_HELP = {
  title: 'Admin guide',
  intro: 'Quick steps for keeping the site up to date.',
  back: '← Back to admin',
  contents: 'On this page',
  sections: [
    {
      id: 'weekly',
      title: 'Weekly sync',
      open: true,
      intro: 'Once a week, after completed marks are reset. About 10 minutes. Paste each one into **Import** and tap **Import**.',
      steps: [
        ['`/mark-view` → paste the whole message.', 'Adds new members. Anyone listed as missing renamed or left: fix them on Members → Roster.'],
        ['`/florists-for-gc` → paste every page in one go.', 'About 8 pages. A big Reroll number is normal.'],
        ['`/ownedby` for each new member → paste.', 'Several at once is fine. If it asks whose list it is, pick them from the list.'],
        ['Optional: `/mini-view` → paste.', 'Updates minimums.'],
        'Clear out **Inbox** and **To Paste**.'
      ],
      notes: [
        'Safe to import twice. Imports never remove flowers.'
      ]
    },
    {
      id: 'reset',
      title: 'Before Tuesday’s reset',
      intro: 'The comp closes Sunday. The new week starts **Tuesday 09:00 UTC** (4 AM US Eastern).',
      steps: [
        ['**Members → This comp** → **Needs score** → type each score.', 'Needs score lists people marked done with no score yet. **Sort: Score** matches the order of the in-game ranking.'],
        ['Type the quest count for anyone who did fewer than 24.', 'Gem marks already have 24. **Under 24 quests** lists anyone below.'],
        'Tap **Save**.',
        'Clear **To Paste**.'
      ],
      notes: [
        'Missed it? **+ Last comp** on their row saves to the comp that just ended.'
      ]
    },
    {
      id: 'done',
      title: 'Marking people done (Gem)',
      steps: [
        ['**Members → This comp** → tap **💎 Gem** for each person who finished.', 'The **Not done** filter helps you find them.'],
        ['Tap **Save**.', 'Their quests fill in as 24.'],
        '**To Paste** → copy `/mark` into Discord → tick **Sent**.'
      ],
      notes: [
        'Wrong person? Tap **Undo** on their row before /mark is sent.'
      ]
    },
    {
      id: 'updates',
      title: 'Updates from the website',
      intro: 'For members who send flower changes through the site instead of Discord.',
      steps: [
        '**Inbox** → **Approve** or **Reject**.',
        '**To Paste** → copy each command into Discord → tick **Sent**.',
        'Tap **Clear sent**.'
      ]
    },
    {
      id: 'members',
      title: 'Renaming, removing and breaks',
      intro: 'All on **Members → Roster**.',
      steps: [
        '**Renamed:** **Rename or remove** → pick them → type the new name → **Rename**.',
        ['**Left the guild:** **Rename or remove** → pick them → **Remove from the guild**.', 'Deletes their flowers and scores.'],
        ['**On a break:** untick **Active** → **Save**.', 'They can’t sign in to the site. Find them later under **All**.'],
        ['**New member:** usually nothing to do.', '`/mark-view` adds them. **Add a florist** is there if you need it.']
      ],
      notes: [
        'Do the same in Wallflowers, or the next /mark-view undoes it. Spell names exactly as Wallflowers does, e.g. sangJean.'
      ]
    },
    {
      id: 'news',
      title: 'Announcements and results',
      intro: 'All on the **News** tab.',
      steps: [
        ['**Announcement:** write it in English → **Save**.', 'Turkish and Indonesian translate on their own. Tick **Pin to Home** to show it on Home.'],
        ['**Comp result:** end date, our rank, guild score.', 'The newest shows on Home.'],
        '**Guild info:** our rank letter and level.'
      ]
    },
    {
      id: 'access',
      title: 'Site password and visits',
      intro: 'On **Members → Roster** → **Site access**.',
      steps: [
        ['**Password:** type a new one → **Save**.', 'Everyone is asked for it again. Capitals don’t matter.'],
        ['**Visits:** who opened the site this week.', 'People pick their own name, so treat it as a rough guide.']
      ]
    },
    {
      id: 'more',
      title: 'Other tools',
      steps: [
        ['**Flowers tab:** set a flower to **Always Keep** or **Always Reroll**.', '**Normal** goes back to the usual rules.'],
        '**Guild leadership** (Members → Roster): roles shown on the Guild page.',
        ['**Members → Past comps:** everyone’s last 6 comps side by side.', 'Points and quests for each comp. Scores under 1,200 and quests under 24 are circled; **Below minimum** shows only those people.'],
        ['**Forget this device** (bottom of the admin page): signs you out of admin.', 'Use it on a shared phone or computer.']
      ]
    },
    {
      id: 'trouble',
      title: 'If something goes wrong',
      steps: [
        '**“That didn’t work”** → wait a moment and try again.',
        '**“Apps Script doesn’t know this action yet”** → ask PistilWhip to update the script.',
        ['**Site still looks old** → close the tab and open it again.', 'Changes can take up to 10 minutes to show.'],
        '**Name missing on the lock screen** → Members → Roster → **All** → tick **Active**.',
        '**Admin link stopped working** → ask PistilWhip for the new one.'
      ]
    }
  ]
};
