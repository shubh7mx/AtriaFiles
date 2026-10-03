/**
 * Comprehensive Mock Data & State Store for AtriaFiles
 *
 * Rules:
 * - NO real email, author_id, or IP addresses (Strict Anonymous privacy model)
 * - All identities use deterministic handle names (e.g. "RedFox42")
 * - Handles local in-memory mutations for UI interaction testing
 */

export interface MockUser {
  handle: string;
  role: 'member' | 'mod' | 'admin';
  joinedDaysAgo: number;
  confessionsCount: number;
  collabsCount: number;
  karma: number;
}

export interface MockRoom {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: 'social' | 'campus' | 'requested' | 'private';
  onlineCount: number;
  unreadCount?: number;
  iconName: string;
  isLocked?: boolean;
  lockedReason?: string;
  pinnedMessage?: string;
  rules: string[];
}

export interface MockMessage {
  id: string;
  roomSlug: string;
  authorHandle: string;
  content: string;
  createdAt: string;
  replyTo?: {
    authorHandle: string;
    content: string;
  };
  reactions: Record<string, number>; // emoji -> count
  imagePlaceholder?: string;
}

export interface MockConfession {
  id: string;
  content: string;
  createdAt: string;
  reactionCount: number;
  userReacted?: boolean;
  commentCount: number;
  tags: string[];
  hotScore: number;
}

export interface MockCollab {
  id: string;
  title: string;
  pitch: string;
  authorHandle: string;
  tags: string[];
  spotsTotal: number;
  spotsFilled: number;
  createdAt: string;
  joined?: boolean;
}

export interface MockAnnouncement {
  id: string;
  title: string;
  body: string;
  badge: string;
  createdAt: string;
}

export interface MockRoomRequest {
  id: string;
  name: string;
  reason: string;
  requestedBy: string;
  votes: number;
  userVoted?: boolean;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Initial Seed Data
// ---------------------------------------------------------------------------

export const CURRENT_USER: MockUser = {
  handle: 'RedFox42',
  role: 'member',
  joinedDaysAgo: 14,
  confessionsCount: 3,
  collabsCount: 2,
  karma: 128,
};

export const MOCK_ANNOUNCEMENT: MockAnnouncement = {
  id: 'ann-1',
  title: 'Internal Hackathon 2026 Registration Open',
  body: 'Form your 4-student teams before Friday 6 PM. Check #collab to find teammates.',
  badge: 'Campus Notice',
  createdAt: '2 hours ago',
};

export const MOCK_ROOMS: MockRoom[] = [
  // Social
  {
    id: 'room-gen',
    slug: 'general',
    name: 'General Lounge',
    description: 'Casual banter, campus vibes, and everyday student thoughts.',
    category: 'social',
    onlineCount: 142,
    unreadCount: 4,
    iconName: 'Coffee',
    pinnedMessage: 'Welcome to AtriaFiles. Real names of students or teachers are strictly banned.',
    rules: [
      'No real names of students, staff, or faculty.',
      'No phone numbers, social media handles, or links.',
      'Auto-hidden after 3 community reports.',
    ],
  },
  {
    id: 'room-brutal',
    slug: 'brutal',
    name: 'Brutal Feedback',
    description: 'Unfiltered, constructive critique on courses, cafeteria, and campus life.',
    category: 'social',
    onlineCount: 89,
    iconName: 'Flame',
    pinnedMessage: 'Critique institutions and systems, never individual persons.',
    rules: [
      'Focus on courses, infrastructure, and syllabus.',
      'Zero target harassment or personal defamation.',
    ],
  },
  // Campus
  {
    id: 'room-collab',
    slug: 'collab',
    name: 'Project Collab',
    description: 'Find co-founders, hackathon teammates, and study partners.',
    category: 'campus',
    onlineCount: 64,
    iconName: 'Users',
    pinnedMessage: 'Use card pitch format to recruit for your team.',
    rules: [
      'Specify required skills and open spot count.',
      'Keep communications strictly anonymous inside AtriaFiles.',
    ],
  },
  {
    id: 'room-confess',
    slug: 'confessions',
    name: 'Anonymous Confessions',
    description: 'Moderator-reviewed anonymous thoughts and wholesome campus confessions.',
    category: 'campus',
    onlineCount: 118,
    unreadCount: 2,
    iconName: 'HeartHandshake',
    pinnedMessage: 'Every confession is verified through automated filters before publishing.',
    rules: [
      'No naming individuals or classes specifically.',
      'Wholesome, funny, or heartfelt submissions encouraged.',
    ],
  },
  {
    id: 'room-placements',
    slug: 'placements-pyq',
    name: 'Placement Intel & PYQ',
    description: 'Previous year interview experiences, coding test patterns, and notes.',
    category: 'campus',
    onlineCount: 76,
    iconName: 'GraduationCap',
    pinnedMessage: 'Upload notes and syllabus breakdowns for junior batches.',
    rules: ['Share company test formats without leaking NDA materials.'],
  },
  // Requested by students
  {
    id: 'room-gaming',
    slug: 'esports-gaming',
    name: 'Esports & Gaming',
    description: 'Valorant scrims, BGMI custom rooms, and gaming setup discussions.',
    category: 'requested',
    onlineCount: 38,
    iconName: 'Gamepad2',
    pinnedMessage: 'Weekend tournament signups announced in chat.',
    rules: ['Zero toxic toxicity or griefing.'],
  },
  {
    id: 'room-ai',
    slug: 'ai-builders',
    name: 'AI & Open Source',
    description: 'Building autonomous agents, LLM experiments, and PyTorch hacking.',
    category: 'requested',
    onlineCount: 45,
    iconName: 'Cpu',
    pinnedMessage: 'Weekly show-and-tell on Sundays.',
    rules: ['Share GitHub links or anonymous code snippets.'],
  },
  // Private
  {
    id: 'room-dms',
    slug: 'direct-messages',
    name: 'Direct Messages (DMs)',
    description: '1-on-1 private anonymous chats. Unlocked via mutual request/accept only.',
    category: 'private',
    onlineCount: 0,
    iconName: 'Lock',
    isLocked: true,
    lockedReason: 'Unlocks in 3 days',
    pinnedMessage: 'DM system is undergoing end-to-end security verification.',
    rules: ['Both parties must accept connection before messaging begins.'],
  },
];

export const MOCK_CONFESSIONS: MockConfession[] = [
  {
    id: 'conf-1',
    content:
      'To the girl in 5th sem ISE who wears the orange beanie in library 2nd floor: your Spotify playlist on speaker bleed is actually incredible. Drop the link anonymously please!',
    createdAt: '18m ago',
    reactionCount: 48,
    userReacted: true,
    commentCount: 14,
    tags: ['#library', '#crush', '#music'],
    hotScore: 98,
  },
  {
    id: 'conf-2',
    content:
      'I accidentally attended the wrong section engineering math lecture for 3 full weeks before realizing I was in section C. Honestly that professor explained Laplace transforms way better.',
    createdAt: '1h ago',
    reactionCount: 86,
    userReacted: false,
    commentCount: 22,
    tags: ['#academics', '#fail', '#relatable'],
    hotScore: 92,
  },
  {
    id: 'conf-3',
    content:
      'The 3rd floor cafeteria samosa vendor gives an extra chutney cup if you say "Good afternoon uncle" in Kannada. Life hack of the semester.',
    createdAt: '3h ago',
    reactionCount: 134,
    userReacted: true,
    commentCount: 31,
    tags: ['#food', '#canteen', '#lifehack'],
    hotScore: 89,
  },
  {
    id: 'conf-4',
    content:
      'Whoever organized the impromptu rooftop guitar jamming session yesterday during the power cut — you saved our finals week sanity.',
    createdAt: '5h ago',
    reactionCount: 67,
    userReacted: false,
    commentCount: 8,
    tags: ['#campusvibes', '#wholesome'],
    hotScore: 74,
  },
  {
    id: 'conf-5',
    content:
      'I am terrified about placements starting next month. Grinding LeetCode every night but feel like everyone else is 100 steps ahead. Just needed to vent.',
    createdAt: '8h ago',
    reactionCount: 92,
    userReacted: false,
    commentCount: 45,
    tags: ['#placements', '#vent', '#mentalhealth'],
    hotScore: 80,
  },
];

export const MOCK_COLLABS: MockCollab[] = [
  {
    id: 'collab-1',
    title: 'Smart Campus Shuttle Live Tracker',
    pitch:
      'Building an ultra-lightweight real-time GPS tracker app for Atria college shuttles using WebSockets and Leaflet maps. Need a React frontend dev and 1 IoT hardware hacker.',
    authorHandle: 'SilentOtter19',
    tags: ['React', 'WebSockets', 'Hardware', 'Hackathon'],
    spotsTotal: 4,
    spotsFilled: 2,
    createdAt: '25m ago',
    joined: false,
  },
  {
    id: 'collab-2',
    title: 'AI Exam Notes & PYQ Summarizer',
    pitch:
      'Fine-tuning an open-source model on VTU/Autonomous question banks to auto-generate markdown cheat-sheets and flashcards before semester end exams.',
    authorHandle: 'CosmicFalcon88',
    tags: ['Python', 'LLMs', 'FastAPI', 'Frontend'],
    spotsTotal: 3,
    spotsFilled: 2,
    createdAt: '2h ago',
    joined: true,
  },
  {
    id: 'collab-3',
    title: 'Autonomous Drone Obstacle Navigation',
    pitch:
      'Final year capstone project using ROS2 and stereo camera computer vision. Looking for someone strong with C++ and OpenCV.',
    authorHandle: 'RapidTiger05',
    tags: ['ROS2', 'C++', 'ComputerVision', 'Robotics'],
    spotsTotal: 4,
    spotsFilled: 3,
    createdAt: '4h ago',
    joined: false,
  },
  {
    id: 'collab-4',
    title: 'Atria Esports Valorant Roster',
    pitch:
      'Forming a 5-stack for the Inter-Collegiate Bangalore Esports League. Ascendant+ rank required for competitive tier.',
    authorHandle: 'MidnightWolf77',
    tags: ['Gaming', 'Valorant', 'Competitive'],
    spotsTotal: 5,
    spotsFilled: 4,
    createdAt: '1d ago',
    joined: false,
  },
];

export const MOCK_MESSAGES: Record<string, MockMessage[]> = {
  general: [
    {
      id: 'm-1',
      roomSlug: 'general',
      authorHandle: 'LunarLynx14',
      content: 'Did anyone see the crowd at the main gate food truck today?',
      createdAt: '10:40 AM',
      reactions: { '🔥': 5, '😂': 2 },
    },
    {
      id: 'm-2',
      roomSlug: 'general',
      authorHandle: 'AmberRaven63',
      content: 'Yeah the momos were sold out in literally 15 minutes lmao',
      createdAt: '10:41 AM',
      replyTo: {
        authorHandle: 'LunarLynx14',
        content: 'Did anyone see the crowd at the main gate food truck today?',
      },
      reactions: { '👍': 4 },
    },
    {
      id: 'm-3',
      roomSlug: 'general',
      authorHandle: 'CleverHeron29',
      content: 'Reminder that the library is open until 10 PM this week for internals prep.',
      createdAt: '10:44 AM',
      reactions: { '🙌': 8, '❤️': 3 },
    },
    {
      id: 'm-4',
      roomSlug: 'general',
      authorHandle: 'RedFox42',
      content: 'Does anyone have the operating systems syllabus PDF with the module 4 question bank?',
      createdAt: '10:46 AM',
      reactions: { '👀': 2 },
    },
    {
      id: 'm-5',
      roomSlug: 'general',
      authorHandle: 'ElectricKoala91',
      content: 'Just dropped it in #placements-pyq! Check the pinned threads.',
      createdAt: '10:48 AM',
      replyTo: {
        authorHandle: 'RedFox42',
        content: 'Does anyone have the operating systems syllabus PDF...',
      },
      reactions: { '🔥': 6, '🚀': 4 },
    },
    {
      id: 'm-6',
      roomSlug: 'general',
      authorHandle: 'HiddenPanda50',
      content: 'The liquid glass UI on this app is so clean. Props to the dev team!',
      createdAt: '10:50 AM',
      reactions: { '❤️': 12, '✨': 9 },
    },
  ],
  brutal: [
    {
      id: 'mb-1',
      roomSlug: 'brutal',
      authorHandle: 'RapidTiger05',
      content: 'The 4th floor ISE lab Wi-Fi has 40% packet drop. How are we supposed to complete cloud lab submissions?',
      createdAt: '9:30 AM',
      reactions: { '💯': 14, '🔥': 8 },
    },
    {
      id: 'mb-2',
      roomSlug: 'brutal',
      authorHandle: 'CosmicFalcon88',
      content: 'Submitted a ticket to IT admin 3 days ago. Still waiting.',
      createdAt: '9:35 AM',
      reactions: { '🤦': 6 },
    },
  ],
};

export const MOCK_ROOM_REQUESTS: MockRoomRequest[] = [
  {
    id: 'req-1',
    name: 'Music & Producers',
    reason: 'For student beatmakers, DAW discussions (Ableton/FL), and jam session coords.',
    requestedBy: 'SilentOtter19',
    votes: 34,
    userVoted: true,
    createdAt: '1 day ago',
  },
  {
    id: 'req-2',
    name: 'Fitness & Gym Bros',
    reason: 'Campus gym workout routines, diet tips, and PR sharing.',
    requestedBy: 'AmberRaven63',
    votes: 27,
    userVoted: false,
    createdAt: '2 days ago',
  },
  {
    id: 'req-3',
    name: 'Competitive Coding & CP',
    reason: 'Codeforces / LeetCode contest discussion and editorial breakdowns.',
    requestedBy: 'ElectricKoala91',
    votes: 42,
    userVoted: true,
    createdAt: '3 days ago',
  },
];

// ---------------------------------------------------------------------------
// In-Memory Interactive Store State
// ---------------------------------------------------------------------------

class MockStore {
  private confessions = [...MOCK_CONFESSIONS];
  private collabs = [...MOCK_COLLABS];
  private messages = { ...MOCK_MESSAGES };
  private requests = [...MOCK_ROOM_REQUESTS];
  private listeners = new Set<() => void>();

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  // Getters
  getConfessions() {
    return this.confessions;
  }
  getCollabs() {
    return this.collabs;
  }
  getMessages(roomSlug: string) {
    return this.messages[roomSlug] || [];
  }
  getRequests() {
    return this.requests;
  }

  // Actions
  addConfession(content: string, tags: string[] = ['#campus']) {
    const newConf: MockConfession = {
      id: `conf-${Date.now()}`,
      content,
      createdAt: 'Just now',
      reactionCount: 1,
      userReacted: true,
      commentCount: 0,
      tags: tags.length ? tags : ['#confession'],
      hotScore: 50,
    };
    this.confessions = [newConf, ...this.confessions];
    this.emit();
  }

  toggleConfessionReaction(id: string) {
    this.confessions = this.confessions.map((c) => {
      if (c.id === id) {
        const userReacted = !c.userReacted;
        return {
          ...c,
          userReacted,
          reactionCount: userReacted ? c.reactionCount + 1 : c.reactionCount - 1,
        };
      }
      return c;
    });
    this.emit();
  }

  addCollab(title: string, pitch: string, tags: string[], spotsTotal: number) {
    const newCollab: MockCollab = {
      id: `collab-${Date.now()}`,
      title,
      pitch,
      authorHandle: CURRENT_USER.handle,
      tags,
      spotsTotal,
      spotsFilled: 1,
      createdAt: 'Just now',
      joined: true,
    };
    this.collabs = [newCollab, ...this.collabs];
    this.emit();
  }

  toggleJoinCollab(id: string) {
    this.collabs = this.collabs.map((c) => {
      if (c.id === id) {
        const joined = !c.joined;
        return {
          ...c,
          joined,
          spotsFilled: joined ? Math.min(c.spotsFilled + 1, c.spotsTotal) : Math.max(c.spotsFilled - 1, 1),
        };
      }
      return c;
    });
    this.emit();
  }

  sendMessage(roomSlug: string, content: string, replyTo?: MockMessage['replyTo']) {
    const newMsg: MockMessage = {
      id: `m-${Date.now()}`,
      roomSlug,
      authorHandle: CURRENT_USER.handle,
      content,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      replyTo,
      reactions: {},
    };
    const roomMsgs = this.messages[roomSlug] || [];
    this.messages = {
      ...this.messages,
      [roomSlug]: [...roomMsgs, newMsg],
    };
    this.emit();
  }

  addReactionToMessage(roomSlug: string, messageId: string, emoji: string) {
    const roomMsgs = this.messages[roomSlug] || [];
    this.messages = {
      ...this.messages,
      [roomSlug]: roomMsgs.map((m) => {
        if (m.id === messageId) {
          const currentCount = m.reactions[emoji] || 0;
          return {
            ...m,
            reactions: {
              ...m.reactions,
              [emoji]: currentCount + 1,
            },
          };
        }
        return m;
      }),
    };
    this.emit();
  }

  addRoomRequest(name: string, reason: string) {
    const newReq: MockRoomRequest = {
      id: `req-${Date.now()}`,
      name,
      reason,
      requestedBy: CURRENT_USER.handle,
      votes: 1,
      userVoted: true,
      createdAt: 'Just now',
    };
    this.requests = [newReq, ...this.requests];
    this.emit();
  }

  toggleVoteRequest(id: string) {
    this.requests = this.requests.map((r) => {
      if (r.id === id) {
        const userVoted = !r.userVoted;
        return {
          ...r,
          userVoted,
          votes: userVoted ? r.votes + 1 : r.votes - 1,
        };
      }
      return r;
    });
    this.emit();
  }
}

export const mockStore = new MockStore();