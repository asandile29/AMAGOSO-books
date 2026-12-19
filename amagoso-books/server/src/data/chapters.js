// Reader content. "wisdom" is the sample text from the design; everything else
// is a short, original preview generated per title so every book is readable.

export const WISDOM_CHAPTERS = [
  {
    title: 'Stories Around the Fire',
    content: `Long before books were printed and libraries were built, our ancestors preserved knowledge through storytelling. Around evening fires, elders shared stories about courage, kindness, family, and the relationship between people and the natural world.

These stories were more than entertainment. They taught children how to respect others, understand their responsibilities, and appreciate the wisdom of those who came before them.

In many South African communities, storytelling was an important part of everyday life. Grandparents passed down traditions, proverbs, songs, and lessons that helped younger generations understand their identity and place in the community.`,
  },
  {
    title: 'What Every Story Carried',
    content: `Every story carried something valuable. Some warned against selfishness, while others celebrated bravery, honesty, and cooperation. Through these stories, communities preserved their values and memories across generations.

Even today, these traditions remind us that knowledge does not only come from classrooms and written texts. It also lives in our languages, our families, our customs, and the experiences we share.

As the world changes, preserving our cultural heritage becomes increasingly important. Technology has transformed how people communicate, learn, and discover information. It also creates new opportunities to protect and share traditional knowledge.`,
  },
  {
    title: 'Libraries Without Walls',
    content: `Digital libraries can help make literature, oral histories, poetry, and educational resources accessible to readers in different communities. A young person living far from their ancestral home can discover stories connected to their culture, while a teacher can introduce learners to the richness of South African Indigenous literature.

However, preserving heritage requires more than storing books online. It requires respect for the people, languages, and communities from which these stories originate. Their voices and knowledge deserve to be treated with care.`,
  },
  {
    title: 'A Living Foundation',
    content: `Each generation has a role to play in keeping these traditions alive. We can listen to our elders, learn our languages, read the stories of our communities, and share this knowledge with those who come after us.

Our heritage is not simply a memory of the past. It is a living part of who we are and a foundation upon which future generations can build.

Amagoso Books — Stories Rooted in Us.`,
  },
];

const OPENINGS = [
  'The morning began the way most mornings in the story begin: quietly, and with no sign of what was coming.',
  'There is a saying in the village that a story does not belong to the person who tells it, but to the person who needs it.',
  'Nobody remembered exactly when the first page had been written, only that it had been written by hand.',
  'The road out of town was long, and the people who walked it carried more than they could see.',
];

const MIDDLES = [
  'In this preview edition the full text has been shortened, but the heart of the book is here: a voice that wants to be heard, a question that refuses an easy answer, and a place that shapes everyone who passes through it.',
  'What follows is a reading sample prepared for the Amagoso Books digital library. Use the page thumbnails on the left to move between sections, and your place is saved automatically to My Library.',
  'The author builds the world slowly, trusting the reader to notice small things: a repeated phrase, a window left open, a name that is never spoken aloud.',
];

const CLOSINGS = [
  'Add the book to your library to keep your place, leave a review, and see what other readers recommend next.',
  'The complete edition is available to individual readers, schools and libraries through an Amagoso Books subscription.',
];

export function previewChapters(book) {
  const pick = (arr, i) => arr[(book.title.length + i) % arr.length];
  return [
    {
      title: `About ${book.title}`,
      content: `${book.description}\n\n${pick(MIDDLES, 1)}`,
    },
    {
      title: 'Chapter One',
      content: `${pick(OPENINGS, 0)}\n\n${book.author} opens ${book.title} with a scene that sets the tone for everything to follow. ${pick(MIDDLES, 2)}\n\nThis sample chapter is provided so that the reader experience, bookmarks and reading progress can be explored in full.`,
    },
    {
      title: 'Chapter Two',
      content: `${pick(OPENINGS, 2)}\n\nBy the second chapter the stakes are clear and the characters have begun to reveal themselves. ${pick(MIDDLES, 0)}\n\n${pick(CLOSINGS, 0)}`,
    },
    {
      title: 'About the Author',
      content: `${book.author_bio || `${book.author} is the author of ${book.title}.`}\n\n${pick(CLOSINGS, 1)}`,
    },
  ];
}
