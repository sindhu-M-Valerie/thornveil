// The ending of Thornveil: a short walk to the broken moon, a conversation, a choice,
// then one of three illustrated endings. Everything the player reads lives here.

// gather at least this many of the 36 fragments, and every blood rose, to unlock the hidden third ending
export const REBORN_FRAGMENTS = 33;

export const TALK = [
  { who: 'THE MOURNING FAIRY', text: 'You did it, little one. But listen: the guardian is not dead. It never could be.' },
  { who: 'THE MOURNING FAIRY', text: 'It was the first keeper of Thornveil. When the moon cracked, the roses bound it here to hold the kingdom still. The thorns were never guarding us. They were holding us.' },
  { who: 'THE MOURNING FAIRY', text: 'Every fragment you carried is a memory of this place. Look how they gather around the moon. Now the moon waits for you to decide what Thornveil will be.' },
];

export const TALK_REBORN = {
  who: 'THE MOURNING FAIRY',
  text: 'And yet... you carry nearly every memory, and every blood rose. Something older than my choices is stirring in the altar. Look closely. There is a third way.',
};

export const CHOICES = {
  mend: { key: 'mend', name: 'Mend the moon', blurb: 'Let the light return. The roses will rest, and the guardian will be free.' },
  keep: { key: 'keep', name: 'Keep the roses', blurb: 'Take up the guardian\u2019s watch, and keep Thornveil safe in its endless night.' },
  reborn: { key: 'reborn', name: 'Thornveil Reborn', blurb: 'Let the moon and the roses bloom together.' },
};

export const ENDINGS = {
  mend: {
    title: 'THE MOON MENDED',
    closing: 'The roses sleep. The moon is whole. Thornveil wakes.',
    music: 'mend',
    sfx: 'moonFull',
    pages: [
      { head: 'A QUIET DAWN', text: 'You set the last fragment into the cracked moon, and the old kingdom breathed out. Light poured over the ruins like warm water, and the thorns let go of the stones, one by one.' },
      { head: 'THE ROSES REST', text: 'The roses did not die. They folded their petals and slept, as flowers do when a long winter is over. The guardian dissolved into the morning, free at last, and the Mourning Fairy smiled for the first time in a hundred years.' },
      { head: 'THORNVEIL REMEMBERS', text: 'Doors opened. The lanterns went out, because no one needed them any more. And somewhere in the gardens a child laughed, a sound no one in Thornveil had heard in a very long time.' },
    ],
  },
  keep: {
    title: 'THE ROSE-CROWNED GUARDIAN',
    closing: 'The roses keep their watch, and so do you.',
    music: 'keep',
    sfx: 'gate',
    pages: [
      { head: 'THE CROWN OF THORNS', text: 'You laid your hand upon the altar, and the roses answered. They climbed your wings and wove themselves into a crown, soft as a promise and sharp as a vow.' },
      { head: 'THE NEW GUARDIAN', text: 'The old guardian bowed its great head and, for the first time in an age, closed its eyes. You would keep the watch now. The moon would stay broken, so that nothing could ever take Thornveil from the dark that loved it.' },
      { head: 'THE EVERLASTING NIGHT', text: 'And so the kingdom sleeps, wrapped in roses, safe and unchanging. Travellers say that on cold nights a small light still drifts above the ruins, and the thorns part to let it through.' },
    ],
  },
  reborn: {
    title: 'THORNVEIL REBORN',
    closing: 'Light and thorns, together at last.',
    music: 'reborn',
    sfx: 'victory',
    pages: [
      { head: 'EVERY MEMORY, EVERY ROSE', text: 'You had carried almost every fragment and every blood rose, and the altar remembered each one. The cracked moon did not mend, and it did not stay broken. It opened, like a flower.' },
      { head: 'THE GUARDIAN AWAKENS', text: 'The guardian lifted its head, no longer bound and no longer cursed. The thorns bloomed into roses that glowed with moonlight, and the old protector and the little fairy stood together in the light and the roses at once.' },
      { head: 'THORNVEIL REBORN', text: 'The kingdom did not return to what it was. It became something new: a garden that guards its own light, where the roses remember and the moon forgives. The story of Thornveil begins again, and you are its first page.' },
    ],
  },
};
