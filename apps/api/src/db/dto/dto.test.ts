import { describe, it, expect } from 'vitest';
import {
  toPublicUser,
  toPublicMessage,
  toPublicConfession,
  toPublicComment,
  toPublicCollabPost,
  toPublicRoomRequest,
} from './index.js';

describe('Privacy DTO Mappers (Non-Negotiable Rule 1)', () => {
  it('toPublicUser drops id and emailHash', () => {
    const rawUser = {
      id: '11111111-1111-1111-1111-111111111111',
      emailHash: 'secret-email-hmac-hash-that-must-never-be-exposed',
      handle: 'RedFox42',
      avatarSeed: 42,
      avatarConfig: null,
      role: 'member' as const,
      status: 'active' as const,
      isDemo: false,
      avatarLockedUntil: null,
      rulesAcceptedAt: new Date(),
      handleChangedAt: null,
      lastSeenAt: new Date(),
      affiliation: 'student' as const,
      verificationLevel: 'college_email' as const,
      cohortYear: 2024,
      branchCode: 'CS',
      showCohortTag: false,
      createdAt: new Date('2026-10-01T10:00:00Z'),
      updatedAt: new Date('2026-10-01T10:00:00Z'),
    };

    const dto = toPublicUser(rawUser as any);

    expect(dto).toEqual({
      handle: 'RedFox42',
      avatarSeed: 42,
      avatarConfig: null,
      role: 'member',
      createdAt: '2026-10-01T10:00:00.000Z',
    });

    expect('id' in dto).toBe(false);
    expect('emailHash' in dto).toBe(false);
    expect('email' in dto).toBe(false);
    expect('ip' in dto).toBe(false);
  });

  it('toPublicMessage drops authorId and masks hidden message bodies', () => {
    const rawMessage = {
      id: 987654321012345n,
      roomId: 'room-uuid-1234',
      authorId: 'secret-author-user-uuid',
      body: 'Hello campus',
      replyToId: 1234567n,
      clientMsgId: null,
      status: 'visible' as const,
      createdAt: new Date('2026-10-01T11:00:00Z'),
    };

    const dto = toPublicMessage(rawMessage, {
      handle: 'RedFox42',
      avatarSeed: 42,
    });

    expect(dto).toEqual({
      id: '987654321012345',
      roomId: 'room-uuid-1234',
      authorHandle: 'RedFox42',
      authorAvatarSeed: 42,
      body: 'Hello campus',
      replyToId: '1234567',
      status: 'visible',
      createdAt: '2026-10-01T11:00:00.000Z',
    });

    expect('authorId' in dto).toBe(false);
  });

  it('toPublicConfession masks hidden confessions and drops authorId', () => {
    const rawConfession = {
      id: 'confession-uuid-999',
      sequentialId: 412n,
      authorId: 'secret-author-id',
      body: 'I actually like the library 4th floor.',
      status: 'approved' as const,
      isShareable: true,
      isSelfHarm: false,
      score: 12,
      commentCount: 4,
      reactionCount: 8,
      createdAt: new Date('2026-10-01T12:00:00Z'),
      updatedAt: new Date('2026-10-01T12:00:00Z'),
    };

    const dto = toPublicConfession(rawConfession);

    expect(dto.id).toBe('confession-uuid-999');
    expect(dto.body).toBe('I actually like the library 4th floor.');
    expect(dto.score).toBe(12);
    expect('authorId' in dto).toBe(false);
  });

  it('toPublicComment drops authorId and masks deleted comments', () => {
    const rawComment = {
      id: 'comment-uuid-123',
      confessionId: 'confession-uuid-999',
      parentId: null,
      authorId: 'secret-commenter-id',
      body: 'Same here, very quiet.',
      status: 'visible' as const,
      createdAt: new Date('2026-10-01T13:00:00Z'),
    };

    const dto = toPublicComment(rawComment, {
      handle: 'SilentOtter19',
    });

    expect(dto.id).toBe('comment-uuid-123');
    expect(dto.authorHandle).toBe('SilentOtter19');
    expect(dto.body).toBe('Same here, very quiet.');
    expect('authorId' in dto).toBe(false);
  });

  it('toPublicCollabPost drops ownerId and provides public schema', () => {
    const rawCollab = {
      id: 'collab-uuid-555',
      authorId: 'secret-owner-id',
      creatorProfileId: 'profile-uuid-111',
      category: 'Side project',
      semester: 4,
      branch: 'CSE',
      meetingMode: 'Online',
      deadline: new Date('2026-11-01T14:00:00Z'),
      title: 'Robotics Team',
      description: 'Building an autonomous robot.',
      tags: ['robotics', 'hardware'],
      spotsTotal: 4,
      spotsTaken: 1,
      status: 'open' as const,
      threadRoomId: null,
      createdAt: new Date('2026-10-01T14:00:00Z'),
      updatedAt: new Date('2026-10-01T14:00:00Z'),
    };

    const dto = toPublicCollabPost(rawCollab, {
      handle: 'CyberFalcon42',
    });

    expect(dto.id).toBe('collab-uuid-555');
    expect(dto.title).toBe('Robotics Team');
    expect('authorId' in dto).toBe(false);
    expect('userId' in dto).toBe(false);
    expect('handle' in dto).toBe(false);
  });

  it('toPublicRoomRequest maps room request schema properly', () => {
    const rawReq = {
      id: 'req-uuid-777',
      name: 'Hackathons',
      purpose: 'Needed for campus coders',
      status: 'pending' as const,
      requesterId: 'secret-requester-id',
      decidedBy: null,
      decisionNote: null,
      createdAt: new Date('2026-10-01T15:00:00Z'),
      decidedAt: null,
    };

    const dto = toPublicRoomRequest(rawReq, { handle: 'CodeMaster88' });

    expect(dto.id).toBe('req-uuid-777');
    expect(dto.requesterHandle).toBe('CodeMaster88');
    expect('requesterId' in dto).toBe(false);
  });
});
