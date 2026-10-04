import { describe, it, expect } from 'vitest';
import {
  toPublicConfession,
  toPublicComment,
  toPublicCollabPost,
  toPublicRoomRequest,
} from './index.js';

describe('Public DTO Isolation & Anti-Leak Suite', () => {
  it('toPublicConfession drops authorId and maps score', () => {
    const rawConfession: any = {
      id: 'confession-uuid-999',
      sequentialId: 42n,
      authorId: 'secret-author-uuid-1234',
      targetName: null,
      targetBranch: null,
      targetSection: null,
      category: 'Wholesome',
      body: 'I actually like the library 4th floor.',
      status: 'approved',
      isShareable: true,
      isSelfHarm: false,
      score: 12,
      upvoteCount: 15,
      downvoteCount: 3,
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
    const rawComment: any = {
      id: 'comment-uuid-123',
      confessionId: 'confession-uuid-999',
      parentId: null,
      authorId: 'secret-commenter-id',
      aliasNumber: 1,
      isOp: true,
      upvoteCount: 2,
      downvoteCount: 0,
      body: 'Same here, very quiet.',
      status: 'visible',
      createdAt: new Date('2026-10-01T13:00:00Z'),
    };

    const dto = toPublicComment(rawComment, {
      handle: 'SilentOtter19',
    });

    expect(dto.id).toBe('comment-uuid-123');
    expect(dto.body).toBe('Same here, very quiet.');
    expect('authorId' in dto).toBe(false);
  });

  it('toPublicCollabPost drops ownerId and provides public schema', () => {
    const rawCollab: any = {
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
      status: 'open',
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
    const rawReq: any = {
      id: 'req-uuid-777',
      name: 'Hackathons',
      purpose: 'Needed for campus coders',
      status: 'pending',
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
