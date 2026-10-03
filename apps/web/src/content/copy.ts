/**
 * Single source of truth for all marketing, landing, navigation, legal, and privacy copy.
 * Component files MUST import from this file instead of hardcoding marketing phrases.
 * Banned phrases scanner enforces exact terms and rejects unapproved claims.
 */

export const COPY = {
  brand: {
    name: 'AtriaFiles',
    suffix: '_',
    tagline: 'Private campus network for Atria students.',
    metaDescription: 'A private, student-led community network for Atria Institute of Technology students.',
    badge: 'Members only · Students',
  },

  nav: {
    home: 'Home',
    rooms: 'Rooms',
    confessions: 'Confessions',
    collab: 'Collab',
    messages: 'Messages',
    newPost: '+ New',
    rules: 'House Rules',
    privacy: 'Privacy Policy',
    login: 'Sign In',
    enterVault: 'Sign In',
  },

  rooms: {
    general: 'General Lounge',
    brutal: 'Brutal Feedback',
    confessions: 'Confessions',
    collab: 'Project Collab',
  },

  landing: {
    eyebrow: 'Members only · Students',
    headline: 'private network for Atria students.',
    subheadline:
      'A student-run community for unfiltered discussion, anonymous confessions, and project collaboration. Built specifically for Atria Institute of Technology.',
    primaryCta: 'Sign In with College Email',
    secondaryCta: 'Read House Rules',

    // Bento: "What's inside" cards with redacted previews
    whatsInside: {
      title: "What's inside",
      subtitle: 'Built around the distinct ways campus communicates.',
      cards: [
        {
          id: 'confessions',
          title: 'Confessions',
          description: 'Share anonymous confessions, stories, and thoughts. No names or handles attached.',
          previewRedacted: 'Third floor lab has the fastest Wi-Fi during lunch breaks.',
          previewAuthor: 'Anonymous #0412',
        },
        {
          id: 'rooms',
          title: 'Campus Rooms',
          description: 'Topic and batch channels for real-time discussion, coursework, and campus life.',
          previewRedacted: 'Is the internal test schedule postponed or confirmed for Monday?',
          previewAuthor: 'General Lounge',
        },
        {
          id: 'collab',
          title: 'Project Collab',
          description: 'Find team members for hackathons, study groups, and side projects.',
          previewRedacted: 'Looking for 1 frontend teammate for the upcoming 24h hackathon.',
          previewAuthor: 'Collab Desk',
        },
        {
          id: 'feedback',
          title: 'Direct Messages',
          description: 'Private 1-on-1 conversations under pseudonym handles with full block/report controls.',
          previewRedacted: 'Sent you the notes for Module 3.',
          previewAuthor: 'Pseudonym DM',
        },
      ],
    },

    // How it works steps
    howItWorks: {
      title: 'How it works',
      subtitle: 'Simple, secure verification in three steps.',
      steps: [
        {
          number: '01',
          title: 'Verify College Email',
          description: 'Enter your official college email. A 6-digit one-time code is sent to your inbox.',
        },
        {
          number: '02',
          title: 'Receive Pseudonym Handle',
          description: 'A random pseudonym handle and avatar are generated for public spaces.',
        },
        {
          number: '03',
          title: 'Participate Freely',
          description: 'Post confessions with zero identity attached, or chat in rooms under your handle.',
        },
      ],
    },

    // What stays hidden, what doesn't
    privacyMatrix: {
      title: "What stays hidden, what doesn't",
      subtitle: 'Clear, honest boundaries between your identity and your campus activity.',
      staysHidden: [
        'Your raw email address (converted to a salted hash and discarded)',
        'Your college roll number / USN sequential digits (discarded in memory)',
        'Your identity on confessions (confessions carry no author links)',
        'Your IP address (never logged in database tables)',
      ],
      whatShows: [
        'Your random pseudonym handle (in public chat rooms and collab)',
        'Your optional cohort year & department tag (only if you turn it on)',
        'Your public karma score and community standing badges',
      ],
    },

    // House rules
    houseRules: {
      title: 'House rules',
      subtitle: 'Three non-negotiable community boundaries.',
      rules: [
        {
          title: 'No Harassment or Doxxing',
          description: 'Revealing real names, contact details, or harassing students or faculty is prohibited.',
        },
        {
          title: 'No Illegal Content or Hate Speech',
          description: 'Strict zero-tolerance policy for hate speech, threats, and illegal material.',
        },
        {
          title: 'Respect Space Boundaries',
          description: 'Keep discussions constructive and use appropriate rooms for their intended purpose.',
        },
      ],
    },

    // Closing CTA band
    closingCta: {
      title: 'Ready when you are.',
      description: 'Join your fellow Atria students in the private campus network.',
      buttonText: 'Enter with College Email',
    },
  },

  disclaimer: {
    short:
      'Independent student project. Not affiliated with Atria Institute of Technology, Atria University or any other institution.',
    full:
      'AtriaFiles is an independent project run by students. It is not affiliated with, endorsed by, sponsored by or officially connected to Atria Institute of Technology, Atria University, or any other school, college, university, company or organization. Institution names and marks belong to their respective owners and are used only to describe who this community is for. Posts on AtriaFiles are written by individual users and do not represent any institution. AtriaFiles is not an official channel for complaints, grievances or emergencies; for urgent help, contact campus authorities or local emergency services.',
  },
} as const;
