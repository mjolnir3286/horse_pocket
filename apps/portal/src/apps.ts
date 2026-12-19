export interface PortalApp {
  id: string;
  name: string;
  path: string;
  category: string;
  description: string;
  blurb: string;
  cta: string;
  icon: 'couch' | 'wad' | 'shed' | 'loft' | 'turn' | 'stall' | 'bleat';
}

export const PORTAL_META = {
  title: 'Horse Pocket',
  intro:
    "Try an app! They're free, don't require an account, and don't collect or send your data.",
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  builtWith: 'Built with help from AI tools.',
  devNotice:
    'These apps are in active development and may contain bugs or be changed or removed without warning. Back up your data regularly.',
  reportIssueUrl:
    'https://github.com/mjolnir3286/horse_pocket/issues/new?title=Feedback%3A%20',
  reportIssueLabel: 'Report an issue',
  reportIssueNote:
    'Posting an issue to a GitHub repository requires a GitHub account. Posts are public. Do not post personal information.',
} as const;

export const PORTAL_APPS: readonly PortalApp[] = [
  {
    id: 'couch',
    name: 'Couch',
    path: 'couch/',
    blurb: 'What to watch',
    category: 'Streaming & Alerts',
    description:
      'Find where shows and movies stream, compare example platform plans, and track upcoming episodes.',
    cta: 'Open Couch',
    icon: 'couch',
  },
  {
    id: 'wad',
    name: 'Wad',
    path: 'wad/',
    blurb: 'Budgeting made simple',
    category: 'Budget & Planning',
    description:
      'Estimate take-home pay, taxes, expenses, and savings goals with local backup export and import.',
    cta: 'Open Wad',
    icon: 'wad',
  },
  {
    id: 'shed',
    name: 'Shed',
    path: 'shed/',
    blurb: 'Track calories, plan meals, journal.',
    category: 'Nutrition & Calories',
    description:
      'Scan nutrition labels on your device, work out what you ate, and log calories against a daily target.',
    cta: 'Open Shed',
    icon: 'shed',
  },
  {
    id: 'loft',
    name: 'Loft',
    path: 'loft/',
    blurb: 'What to read',
    category: 'Books & Reading',
    description:
      'Find books, keep a Readlist, follow authors, and see new releases. Catalog data comes from Open Library.',
    cta: 'Open Loft',
    icon: 'loft',
  },
  {
    id: 'turn',
    name: 'Turn',
    path: 'turn/',
    blurb: "It's your Turn!",
    category: 'Games & Choices',
    description: 'Roll tabletop dice or spin a wheel of your own choices. Every result is fair, and your lists stay on your device.',
    cta: 'Open Turn',
    icon: 'turn',
  },
  {
    id: 'stall',
    name: 'Stall',
    path: 'stall/',
    blurb: "What's next at a glance.",
    category: 'Schedule & Reminders',
    description: 'Keep a list of things coming up, one-off or repeating, and add them to your calendar. Your events stay on your device.',
    cta: 'Open Stall',
    icon: 'stall',
  },
  {
    id: 'bleat',
    name: 'Bleat',
    path: 'bleat/',
    blurb: 'Notes from text or voice',
    category: 'Notes',
    description: 'Write notes, or talk and see your words turn into text on your device.',
    cta: 'Open Bleat',
    icon: 'bleat',
  },
];
