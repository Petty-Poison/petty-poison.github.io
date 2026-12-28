window.ADMIN_HELP = {
  title: 'Admin guide',
  intro: 'How to keep the site up to date. Everything here happens on the admin page unless it says Discord.',
  back: '← Back to admin',
  contents: 'On this page',
  sections: [
    {
      id: 'weekly',
      title: 'Weekly sync',
      open: true,
      intro: 'Once a week, **after completed marks are reset**. It updates who owns what and who’s available. About 10 minutes. Everything you copy goes into the **Import** tab, then tap **Import**.',
      steps: [
        '**Quest status.** In Discord, run `/mark-view`. Copy the whole message, from the title down to the footer, and paste it into **Import**. New members are added automatically. If the report lists someone who isn’t in Wallflowers, they renamed or left: see **Rename or remove**.',
        '**Flower owners.** Run `/florists-for-gc`. Copy **every page** (about 8) into one Import. This adds new owners and bonus changes. "Now Reroll: N" is normal: those flowers aren’t in any available member’s top 10.',
        '**New members’ full lists.** For each new member, run `/ownedby name:` and paste it. Several can go in one Import. If the report asks which florist a list belongs to, pick them from the dropdown.',
        '**Minimums (optional).** Run `/mini-view` and paste it.',
        '**Check the rest:** **Inbox** (approve or reject updates), **To Paste** (copy each command into Discord, tick Sent, tap Clear sent) and **Members** (new members show as Active).'
      ],
      notes: [
        'Names must match Wallflowers exactly, capitals included (for example, sangJean).',
        'Importing the same thing twice is safe. Nothing is duplicated, and imports never remove flowers.'
      ]
    },
    {
      id: 'reset',
      title: 'Before the weekly reset',
      intro: 'The comp closes Sunday. The new week starts **Tuesday 09:00 UTC** (4:00 AM US Eastern). Before then:',
      steps: [
        '**Enter comp scores.** On **Members**, tap the **Needs score** filter, type each person’s score, and tap **0** for anyone who didn’t take part. Tap **Save** in the bar at the bottom.',
        '**Check quest counts.** Anyone marked Gem already has **24** in the **Quests** box. For someone who didn’t finish all 24, type how many they did (tap **24** to fill in a full set). The **Under 24 quests** filter lists everyone below 24.',
        '**Clear To Paste**, so last week’s commands don’t carry over.'
      ],
      notes: [
        'Missed a score or quest count after the reset? Use **+ Last comp** (or **Edit**) on their row. It saves to the comp that just ended.',
        'Quest counts only show here on the admin page, not on the site.'
      ]
    },
    {
      id: 'done',
      title: 'Marking people done (Gem)',
      steps: [
        'On **Members**, tap **💎 Gem** for each person who finished. It changes to **✓ Picked**, and nothing is saved yet. Use the **Still to finish** filter to find people quickly.',
        'Add their score in the **Score** box if you have it. Their **Quests** box fills in **24** when you save.',
        'Tap **Save** in the bar at the bottom. Everyone is saved in one go.',
        'Go to **To Paste**, copy the `/mark` command into Discord, and tick **Sent**. Each command holds up to 8 names.'
      ],
      notes: [
        'A /mark-view import that shows someone as Gem fills in 24 quests too. Neither one replaces a count you typed.',
        'Marked someone by mistake? Tap **Undo** on their row before the /mark command is sent.',
        '**Clear** in the bar drops picks you haven’t saved.'
      ]
    },
    {
      id: 'updates',
      title: 'Updates from the website',
      intro: 'Members who can’t use Discord send flower updates through the site’s **Update** page.',
      steps: [
        'They appear in **Inbox**. Check them and tap **Approve** or **Reject**.',
        'Approving puts the matching commands on **To Paste**. Copy each one into Discord and tick **Sent**.',
        'Tap **Clear N sent** when you’re done. That marks the changes as finished in the Sheet.'
      ]
    },
    {
      id: 'members',
      title: 'Adding, renaming and removing members',
      steps: [
        '**Add:** open **Add a florist** and type their name exactly as Wallflowers shows it. Usually you don’t need this, because `/mark-view` adds new members for you.',
        '**Rename:** open **Rename or remove**, pick the florist, type the new name and tap **Rename**. Their flowers and scores move over.',
        '**Remove** someone who left: pick them under **Rename or remove** and tap **Remove from the guild**. This deletes their flowers and scores, and it can only be undone with the Sheet’s version history.',
        '**On a break:** untick **Active**, then tap **Save**. They drop off the lists and can’t sign in to the site. Tick it again when they’re back.'
      ],
      notes: [
        'Make the same change in Wallflowers, or the next `/mark-view` brings the old name back.'
      ]
    },
    {
      id: 'news',
      title: 'Announcements, results and guild info',
      intro: 'All on the **News** tab.',
      steps: [
        '**Announcement:** write it in English. Leave Turkish and Indonesian blank to have them translated automatically. Tick **Pin to Home** to show it on Home, and set **Show on Home until** so it leaves Home by itself. It stays on the Guild page.',
        '**Comp result:** enter the date the comp ended, our rank and the guild score. The newest one shows on Home.',
        '**Guild info:** our rank letter and level, shown under the name on Home.'
      ]
    },
    {
      id: 'access',
      title: 'Site password and visits',
      intro: 'On **Members**, open **Site access**.',
      steps: [
        '**Password:** members type it once on each device. Capitals don’t matter. Change it and tap **Save**, and everyone is asked for the new one.',
        '**Visits:** the list shows who opened the site in the last 7 days. Each member row also says when they were last seen.'
      ],
      notes: [
        'Names are whatever people pick on the lock screen, so treat the list as a rough guide. If someone unexpected shows up, change the password.'
      ]
    },
    {
      id: 'more',
      title: 'Other tools',
      steps: [
        '**Flowers tab:** set a flower to **Always Keep** or **Always Reroll**, whatever the normal rules say. **Normal** goes back to the rules.',
        '**Guild leadership** (on Members): give someone a role and any other names they go by. It shows on the Guild page.'
      ]
    },
    {
      id: 'trouble',
      title: 'If something goes wrong',
      steps: [
        '**"That didn’t work."** Wait a moment and try again. Another save may have been running.',
        '**"The Apps Script doesn’t know this action yet."** The Sheet’s script is out of date. Ask PistilWhip to deploy the latest version.',
        '**The site still looks old after a change.** Browsers keep the old files for up to 10 minutes. Close and reopen the tab.',
        '**Someone can’t find their name on the lock screen.** Check they’re ticked **Active** and spelled as in Wallflowers.',
        '**The admin link stopped working.** A new admin link was made. Ask PistilWhip for it.',
        '**Shared phone or computer?** Tap **Forget this device** at the bottom of the admin page when you’re done.'
      ]
    }
  ]
};
