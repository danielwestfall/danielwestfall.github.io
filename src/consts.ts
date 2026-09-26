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
// NOTE: phasethru/CNAME says equiviewer.dev, its README says equiviewer.app.
// Point this at whichever domain the Vercel deployment actually serves.
export const EQUIVIEWER_URL = 'https://equiviewer.app/';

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
    id: 'equiviewer',
    name: 'EquiViewer',
    tagline: 'Audio description and hands-free playback for YouTube',
    description:
      'An accessible video player that lets anyone add audio descriptions to an existing YouTube video, or break a how-to video into looping steps you can control by voice.',
    highlights: [
      'Write audio descriptions that are spoken at the right moment, with pause or ducking',
      'DIY mode: loop each step and say "next step" when your hands are busy',
      'Share and vote on community description tracks, or embed the player on your site',
    ],
    url: EQUIVIEWER_URL,
    cta: 'Open EquiViewer',
    blog: 'equiviewer-launch',
  },
];
