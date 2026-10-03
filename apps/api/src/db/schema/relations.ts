import { relations } from 'drizzle-orm';
import {
  users,
  sessions,
  rooms,
  roomMembers,
  messages,
  confessions,
  comments,
  reactions,
  collabPosts,
  collabMembers,
  feedbackPosts,
  feedbackVotes,
  feedbackComments,
  reports,
  modActions,
  roomRequests,
  dmRequests,
  notifications,
  roomReads,
} from './tables.js';

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  roomMembers: many(roomMembers),
  messages: many(messages),
  confessions: many(confessions),
  comments: many(comments),
  reactions: many(reactions),
  collabPosts: many(collabPosts),
  collabMembers: many(collabMembers),
  reports: many(reports),
  modActions: many(modActions),
  roomRequests: many(roomRequests),
  notifications: many(notifications),
  roomReads: many(roomReads),
}));

export const roomsRelations = relations(rooms, ({ one, many }) => ({
  creator: one(users, {
    fields: [rooms.createdBy],
    references: [users.id],
  }),
  members: many(roomMembers),
  messages: many(messages),
  roomReads: many(roomReads),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  room: one(rooms, {
    fields: [messages.roomId],
    references: [rooms.id],
  }),
  author: one(users, {
    fields: [messages.authorId],
    references: [users.id],
  }),
}));

export const confessionsRelations = relations(confessions, ({ one, many }) => ({
  author: one(users, {
    fields: [confessions.authorId],
    references: [users.id],
  }),
  comments: many(comments),
}));

export const commentsRelations = relations(comments, ({ one, many }) => ({
  confession: one(confessions, {
    fields: [comments.confessionId],
    references: [confessions.id],
  }),
  author: one(users, {
    fields: [comments.authorId],
    references: [users.id],
  }),
  parent: one(comments, {
    fields: [comments.parentId],
    references: [comments.id],
    relationName: 'comment_replies',
  }),
  replies: many(comments, {
    relationName: 'comment_replies',
  }),
}));

export const collabPostsRelations = relations(collabPosts, ({ one, many }) => ({
  author: one(users, {
    fields: [collabPosts.authorId],
    references: [users.id],
  }),
  threadRoom: one(rooms, {
    fields: [collabPosts.threadRoomId],
    references: [rooms.id],
  }),
  members: many(collabMembers),
}));

export const collabMembersRelations = relations(collabMembers, ({ one }) => ({
  collab: one(collabPosts, {
    fields: [collabMembers.collabId],
    references: [collabPosts.id],
  }),
  user: one(users, {
    fields: [collabMembers.userId],
    references: [users.id],
  }),
}));

export const dmRequestsRelations = relations(dmRequests, ({ one }) => ({
  fromUser: one(users, {
    fields: [dmRequests.fromUserId],
    references: [users.id],
    relationName: 'dm_sent',
  }),
  toUser: one(users, {
    fields: [dmRequests.toUserId],
    references: [users.id],
    relationName: 'dm_received',
  }),
  room: one(rooms, {
    fields: [dmRequests.roomId],
    references: [rooms.id],
  }),
}));

export const reportsRelations = relations(reports, ({ one }) => ({
  reporter: one(users, {
    fields: [reports.reporterId],
    references: [users.id],
  }),
}));

export const feedbackPostsRelations = relations(feedbackPosts, ({ one, many }) => ({
  author: one(users, {
    fields: [feedbackPosts.authorId],
    references: [users.id],
  }),
  votes: many(feedbackVotes),
  comments: many(feedbackComments),
}));

export const feedbackVotesRelations = relations(feedbackVotes, ({ one }) => ({
  post: one(feedbackPosts, {
    fields: [feedbackVotes.postId],
    references: [feedbackPosts.id],
  }),
  user: one(users, {
    fields: [feedbackVotes.userId],
    references: [users.id],
  }),
}));

export const feedbackCommentsRelations = relations(feedbackComments, ({ one }) => ({
  post: one(feedbackPosts, {
    fields: [feedbackComments.postId],
    references: [feedbackPosts.id],
  }),
  author: one(users, {
    fields: [feedbackComments.authorId],
    references: [users.id],
  }),
}));
