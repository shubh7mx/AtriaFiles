DELETE FROM rooms WHERE slug = 'dm_ab93653cf7f8' OR type = 'dm';
UPDATE rooms SET description = 'Casual chat about campus life, classes and everything else.' WHERE slug = 'general';
UPDATE rooms SET description = 'Honest feedback about courses, facilities and processes. Not about people.' WHERE slug = 'brutal';
UPDATE rooms SET description = 'Anonymous confessions, reviewed by moderators before they appear.' WHERE slug = 'confessions';
UPDATE rooms SET description = 'Find teammates for hackathons, study groups and side projects.' WHERE slug = 'collab';
SELECT slug, type, name, description FROM rooms ORDER BY slug;
