// Place any global data in this file.
// You can import this data from anywhere in your site by using the `import` keyword.

export const SITE_TITLE = 'Daniel Westfall - Digital Accessibility Manager';
export const SITE_DESCRIPTION = 'Digital Accessibility Manager and CPWA certified professional specializing in WCAG compliance, accessibility auditing, and inclusive design. Expertise in assistive technologies, accessible development, and accessibility training.';
export const AUTHOR_NAME = 'Daniel Westfall';
export const AUTHOR_EMAIL = 'daniel@codea11y.dev';
export const SITE_KEYWORDS = 'accessibility, WCAG, digital accessibility, CPWA, accessibility auditing, inclusive design, assistive technology, Section 508, ARIA, accessibility training';

// Social Media Links
export const SOCIAL_LINKS = {
  linkedin: 'https://www.linkedin.com/in/danielwestfall/',
  github: 'https://github.com/danielwestfall',
  twitter: 'https://twitter.com/Dan_Westfall82',
  facebook: 'https://www.facebook.com/daniel.westfall2',
  instagram: 'https://www.instagram.com/danielwwestfall/',
  website: 'https://codea11y.dev/',
  email: 'daniel@codea11y.dev'
};

// Side projects featured on the homepage, /projects and in the site nav.
// `blog` is the slug of the launch post in src/content/blog/.
export const WCAG_HUB_URL = 'https://codea11y.dev/trackingwcag3/';
export const A11Y_ARCADE_URL = 'https://a11yarcade.onrender.com/';

export interface Project {
  id: string;
  name: string;
  tagline: string;
  description: string;
  highlights: string[];
  url: string;
  cta: string;
  source?: string;
  blog: string;
}

export const PROJECTS: Project[] = [
  {
    id: 'tracking-wcag',
    name: 'Tracking WCAG',
    tagline: 'WCAG 3 & 2.2 in plain English',
    description:
      'A reference hub that translates every WCAG 2.2 success criterion and every provision in the WCAG 3 working draft into plain, role-based guidance, and tracks the draft as the W3C changes it.',
    highlights: [
      'All 87 WCAG 2.2 criteria with testing checklists and code examples',
      'The WCAG 3 draft, provision by provision, checked against upstream every week',
      'A side-by-side 2.2 vs 3.0 comparison and a scoring calculator',
    ],
    url: WCAG_HUB_URL,
    cta: 'Open Tracking WCAG',
    source: 'https://github.com/danielwestfall/trackingwcag3',
    blog: 'tracking-wcag-launch',
  },
  {
    id: 'a11yarcade',
    name: 'A11y Arcade',
    tagline: 'The Mario Party of Accessibility & CPACC Mastery',
    description:
      'An accessible, real-time multiplayer party game and solo training suite for team meetings, accessibility workshops, and IAAP CPACC certification prep, grounded in the IAAP CPACC Body of Knowledge (BoK).',
    highlights: [
      'Interactive multiplayer modes: Hot Potato Syndicate with social dividends and Grand Prix tactical racing',
      'Solo AI bot arena with simulated study peers (Ada Alt-Text, Devin Div, Jordan Juris)',
      'Weekly & all-time leaderboards, plus a persistent Missed Questions Study Hub mapped to CPACC domains',
    ],
    url: A11Y_ARCADE_URL,
    cta: 'Play A11y Arcade',
    source: 'https://github.com/danielwestfall/a11yarcade',
    blog: 'a11y-arcade-launch',
  },
];
