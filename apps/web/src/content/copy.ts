/**
 * Single source of truth for all marketing, landing, navigation, SEO, legal, and privacy copy.
 * Component files MUST import from this file instead of hardcoding marketing phrases.
 * Banned phrases scanner enforces exact terms and rejects unapproved claims.
 */

export const COPY = {
  brand: {
    name: 'AtriaFiles',
    tagline: 'Private campus network for Atria students.',
    metaDescription: 'A student-run, moderated community for chat, confessions, feedback and project teams. Independent project, not affiliated with any institution.',
    badge: 'Members only · Students',
  },

  seo: {
    landingTitle: 'AtriaFiles – Anonymous community for students',
    landingDescription: 'A student-run, moderated community for chat, confessions, feedback and project teams. Independent project, not affiliated with any institution.',
    rulesTitle: 'House Rules | AtriaFiles',
    rulesDescription: 'Community guidelines and safety standards for authenticated student members of AtriaFiles.',
    termsTitle: 'Terms of Service | AtriaFiles',
    termsDescription: 'Terms of service, age eligibility requirements, and acceptable use policies for AtriaFiles.',
    privacyTitle: 'Privacy Policy | AtriaFiles',
    privacyDescription: 'Data minimization charter explaining our secret-key email hashing and zero tracking policies.',
    grievanceTitle: 'Grievance Redressal | AtriaFiles',
    grievanceDescription: 'Statutory grievance redressal portal and 24-hour priority takedown mechanism for AtriaFiles.',
    securityTitle: 'Security Policy | AtriaFiles',
    securityDescription: 'Vulnerability disclosure policy and security response guidelines for AtriaFiles.',
  },

  nav: {
    home: 'Home',
    rooms: 'Rooms',
    confessions: 'Confessions',
    collab: 'Collab',
    messages: 'Messages',
    newPost: '+ New',
    rules: 'Rules',
    privacy: 'Privacy',
    terms: 'Terms',
    grievance: 'Grievance',
    security: 'Security',
    login: 'Sign in',
  },

  rooms: {
    eyebrow: 'CAMPUS SPACES',
    // Text only (voice & stages off)
    textOnlyTitle: 'Rooms',
    textOnlyDescription: 'Chat rooms and boards for the campus.',
    // Voice on, stages off
    voiceTitle: 'Rooms & Voice',
    voiceDescription: 'Chat rooms, boards, and live voice channels for the campus.',
    // Stages on
    stagesTitle: 'Rooms & Stages',
    stagesDescription: 'Chat rooms, boards, live voice channels, and scheduled audio stages.',

    general: 'General Lounge',
    brutal: 'Brutal Feedback',
    confessions: 'Confessions',
    collab: 'Project Collab',
  },

  confessions: {
    eyebrow: 'Confessions',
    title: 'Confessions',
    description: 'Anonymous confessions, reviewed by moderators before they appear.',
  },

  landing: {
    eyebrow: 'Members only · Students',
    headline: 'A private network for Atria students.',
    subline: 'Anonymous. Moderated. Made by students.',
    mutedNotice: 'Independent student project, not affiliated with any institution.',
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
          previewText: 'Third floor lab has the fastest Wi-Fi during lunch breaks.',
          previewAuthor: 'Confession #0412',
          tag: 'Example',
        },
        {
          id: 'rooms',
          title: 'Campus Rooms',
          description: 'Topic and batch channels for real-time discussion, coursework, and campus life.',
          previewText: 'Is the internal test schedule postponed or confirmed for Monday?',
          previewAuthor: 'General Lounge',
          tag: 'Example',
        },
        {
          id: 'collab',
          title: 'Project Collab',
          description: 'Find team members for hackathons, study groups, and side projects.',
          previewText: 'Looking for 1 frontend teammate for the upcoming 24h hackathon.',
          previewAuthor: 'Project Collab',
          tag: 'Example',
        },
        {
          id: 'feedback',
          title: 'Direct Messages',
          description: 'Private 1-on-1 conversations under pseudonym handles with full block and report controls.',
          previewText: 'Sent you the notes for Module 3.',
          previewAuthor: 'Direct Message',
          tag: 'Example',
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
        'Your raw email address (converted to a scrambled hash made with a secret key and discarded)',
        'Your college roll number / USN sequential digits (discarded in memory)',
        'Your identity on confessions (confessions carry no author links)',
        'Your IP address (temporarily used in-memory for rate-limiting, never attached to database records, and server access logs are purged after 90 days)',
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
      buttonText: 'Sign In with College Email',
    },
  },

  disclaimer: {
    short:
      'Independent student project. Not affiliated with Atria Institute of Technology, Atria University or any other institution.',
    full:
      'AtriaFiles is an independent project run by students. It is not affiliated with, endorsed by, sponsored by or officially connected to Atria Institute of Technology, Atria University, or any other school, college, university, company or organization. Institution names and marks belong to their respective owners and are used only to describe who this community is for. Posts on AtriaFiles are written by individual users and do not represent any institution. AtriaFiles is not an official channel for complaints, grievances or emergencies; for urgent help, contact campus authorities or local emergency services.',
  },
} as const;
