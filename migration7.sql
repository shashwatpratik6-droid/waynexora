-- Waynexora schema 7: communities, channels, onboarding, matching, experiences,
-- mentors, scheduling, personal journey, notifications, bookmarks, messaging,
-- analytics, and governance. Additive and backward-compatible with schema 6.

-- Extend existing tables additively.
ALTER TABLE entries ADD COLUMN community_id INTEGER;
ALTER TABLE entries ADD COLUMN channel_id INTEGER;
ALTER TABLE entries ADD COLUMN pinned INTEGER DEFAULT 0;
ALTER TABLE entries ADD COLUMN draft INTEGER DEFAULT 0;
ALTER TABLE entries ADD COLUMN withdrawn INTEGER DEFAULT 0;
ALTER TABLE entries ADD COLUMN reply_to INTEGER;
ALTER TABLE entries ADD COLUMN edited_at TEXT;
ALTER TABLE entries ADD COLUMN client_id TEXT;

ALTER TABLE messages ADD COLUMN reply_to INTEGER;
ALTER TABLE messages ADD COLUMN edited_at TEXT;
ALTER TABLE messages ADD COLUMN deleted_at TEXT;
ALTER TABLE messages ADD COLUMN client_id TEXT;

ALTER TABLE votes ADD COLUMN understood TEXT;
ALTER TABLE votes ADD COLUMN next_step TEXT;
ALTER TABLE votes ADD COLUMN recommend TEXT;
ALTER TABLE votes ADD COLUMN improve TEXT;
ALTER TABLE votes ADD COLUMN stopped TEXT;
ALTER TABLE votes ADD COLUMN want_helper TEXT;
ALTER TABLE votes ADD COLUMN want_communities TEXT;

-- User profiles & preferences (private controls + onboarding answers).
CREATE TABLE IF NOT EXISTS user_profiles(
    owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    avatar_color TEXT DEFAULT 'violet',
    avatar_initials TEXT DEFAULT '',
    bio TEXT DEFAULT '',
    achievements_json TEXT DEFAULT '[]',
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_preferences(
    owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    intents_json TEXT DEFAULT '[]',
    interests_json TEXT DEFAULT '[]',
    challenges_json TEXT DEFAULT '[]',
    broad_area TEXT DEFAULT '',
    support_pref TEXT DEFAULT 'both',
    participation_json TEXT DEFAULT '[]',
    language TEXT DEFAULT 'English',
    availability TEXT DEFAULT 'Flexible',
    support_format TEXT DEFAULT 'Text chat',
    avoid_topics_json TEXT DEFAULT '[]',
    theme TEXT DEFAULT 'dark',
    discoverable INTEGER DEFAULT 0,
    allow_requests INTEGER DEFAULT 1,
    show_interests INTEGER DEFAULT 0,
    show_communities INTEGER DEFAULT 0,
    activity_visible INTEGER DEFAULT 0,
    typing_indicators INTEGER DEFAULT 0,
    read_receipts INTEGER DEFAULT 0,
    onboarded_at INTEGER,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Editable taxonomy tables.
CREATE TABLE IF NOT EXISTS interests(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    category TEXT DEFAULT 'General',
    active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS challenge_categories(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    area TEXT DEFAULT 'Personal growth and life changes',
    active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS interest_suggestions(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner TEXT REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Discord-style communities & channels.
CREATE TABLE IF NOT EXISTS communities(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    name TEXT UNIQUE NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    icon_key TEXT DEFAULT 'people',
    tags_json TEXT DEFAULT '[]',
    languages_json TEXT DEFAULT '["English"]',
    support_types_json TEXT DEFAULT '["Just listen","Practical steps"]',
    guidelines TEXT DEFAULT 'Be kind. Share only what feels safe. No personal info, bullying, or medical advice.',
    sensitive INTEGER DEFAULT 0,
    archived INTEGER DEFAULT 0,
    created_by TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS community_channels(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    community_id INTEGER NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
    category TEXT NOT NULL DEFAULT 'GENERAL',
    slug TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    channel_type TEXT DEFAULT 'text',
    sort_order INTEGER DEFAULT 0,
    read_only INTEGER DEFAULT 0,
    archived INTEGER DEFAULT 0,
    UNIQUE(community_id, slug)
);

CREATE TABLE IF NOT EXISTS community_members(
    owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    community_id INTEGER NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
    role TEXT DEFAULT 'member',
    muted INTEGER DEFAULT 0,
    favourited INTEGER DEFAULT 0,
    joined_at TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(owner, community_id)
);

CREATE TABLE IF NOT EXISTS community_requests(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner TEXT REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    reason TEXT DEFAULT '',
    status TEXT DEFAULT 'open',
    reviewed_by TEXT,
    review_note TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS channel_reads(
    owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    channel_id INTEGER NOT NULL REFERENCES community_channels(id) ON DELETE CASCADE,
    last_read_id INTEGER DEFAULT 0,
    PRIMARY KEY(owner, channel_id)
);

-- Bookmarks / saved items across communities, stories, discussions, resources.
CREATE TABLE IF NOT EXISTS bookmarks(
    owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_type TEXT NOT NULL,
    item_id INTEGER NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(owner, item_type, item_id)
);

-- Mentor profiles, applications, availability slots, and booked text sessions.
CREATE TABLE IF NOT EXISTS mentor_applications(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topics_json TEXT DEFAULT '[]',
    journey TEXT NOT NULL,
    challenges TEXT DEFAULT '',
    lessons TEXT DEFAULT '',
    support_areas TEXT DEFAULT '',
    boundaries TEXT NOT NULL,
    languages_json TEXT DEFAULT '["English"]',
    availability_text TEXT DEFAULT '',
    communication_mode TEXT DEFAULT 'Text chat',
    checklist_json TEXT DEFAULT '[]',
    quiz_answer TEXT DEFAULT '',
    quiz_passed INTEGER DEFAULT 0,
    status TEXT DEFAULT 'pending',
    review_note TEXT DEFAULT '',
    reviewed_by TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS mentor_profiles(
    owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    intro TEXT DEFAULT '',
    experience_tags_json TEXT DEFAULT '[]',
    support_areas_json TEXT DEFAULT '[]',
    languages_json TEXT DEFAULT '["English"]',
    boundaries TEXT DEFAULT '',
    timezone TEXT DEFAULT 'Asia/Kolkata',
    available INTEGER DEFAULT 0,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS mentor_slots(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day_of_week TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    timezone TEXT DEFAULT 'Asia/Kolkata',
    active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS sessions_booked(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    mentor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic TEXT DEFAULT '',
    note TEXT DEFAULT '',
    scheduled_start TEXT NOT NULL,
    duration_min INTEGER DEFAULT 30,
    timezone TEXT DEFAULT 'Asia/Kolkata',
    status TEXT DEFAULT 'requested',
    feedback_rating TEXT,
    feedback_note TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Personal Journey (private by default) & problem intake context.
CREATE TABLE IF NOT EXISTS problem_intakes(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner TEXT REFERENCES users(id) ON DELETE CASCADE,
    area TEXT NOT NULL,
    description TEXT DEFAULT '',
    support_pref TEXT DEFAULT 'both',
    visibility TEXT DEFAULT 'private',
    consent_match INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS journey_goals(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    category TEXT DEFAULT 'Personal growth',
    target_value INTEGER DEFAULT 1,
    current_value INTEGER DEFAULT 0,
    unit TEXT DEFAULT 'step',
    status TEXT DEFAULT 'active',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS journey_logs(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    entry_type TEXT DEFAULT 'reflection',
    mood TEXT DEFAULT '',
    title TEXT NOT NULL,
    body TEXT DEFAULT '',
    tried TEXT DEFAULT '',
    worked TEXT DEFAULT '',
    didnt_work TEXT DEFAULT '',
    next_step TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Notifications & preferences.
CREATE TABLE IF NOT EXISTS notifications(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    preview TEXT DEFAULT '',
    link_type TEXT DEFAULT 'home',
    link_id INTEGER DEFAULT 0,
    read_at TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notification_prefs(
    owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    muted_kinds_json TEXT DEFAULT '[]',
    quiet_start TEXT DEFAULT '',
    quiet_end TEXT DEFAULT '',
    allow_previews INTEGER DEFAULT 0
);

-- Direct message reactions and read markers.
CREATE TABLE IF NOT EXISTS message_reactions(
    message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    emoji TEXT NOT NULL,
    PRIMARY KEY(message_id, owner, emoji)
);

CREATE TABLE IF NOT EXISTS message_reads(
    request_id INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
    owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    last_read_id INTEGER DEFAULT 0,
    PRIMARY KEY(request_id, owner)
);

-- Governance, resources, announcements, mutes, search history, moderator notes.
CREATE TABLE IF NOT EXISTS announcements(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    community_id INTEGER REFERENCES communities(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    author TEXT DEFAULT '',
    active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS resources(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    area TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    url TEXT DEFAULT '',
    region TEXT DEFAULT 'India',
    verified_note TEXT DEFAULT 'Check current details before relying on this resource.',
    active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS guidelines_versions(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    body TEXT NOT NULL,
    updated_by TEXT DEFAULT 'system',
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_mutes(
    owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    muted_user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(owner, muted_user)
);

CREATE TABLE IF NOT EXISTS search_history(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    query TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS moderator_notes(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    case_id INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    actor TEXT NOT NULL,
    note TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Seed starter interests (30+).
INSERT OR IGNORE INTO interests(name, category) VALUES
('Technology','Tech'),('Artificial intelligence','Tech'),('Coding','Tech'),
('Entrepreneurship','Career'),('Business','Career'),('Startups','Career'),
('Finance','Money'),('Investing','Money'),('Fitness','Health'),
('Sports','Health'),('Music','Creative'),('Gaming','Creative'),
('Photography','Creative'),('Content creation','Creative'),('Reading','Learning'),
('Writing','Creative'),('Art and design','Creative'),('Travel','Lifestyle'),
('Personal development','Growth'),('Psychology','Growth'),('Public speaking','Growth'),
('Leadership','Career'),('Education','Learning'),('Competitive exams','Learning'),
('Career development','Career'),('Social connections','Social'),('Relationships','Social'),
('Spirituality','Growth'),('Health and wellbeing','Health'),('Other interests','General');

-- Seed starter challenge categories (29).
INSERT OR IGNORE INTO challenge_categories(name, area) VALUES
('Self-doubt','Emotional wellbeing'),('Low confidence','Emotional wellbeing'),
('Loneliness','Social difficulties'),('Making friends','Social difficulties'),
('Social anxiety','Social difficulties'),('Academic pressure','Education and examinations'),
('Examination stress','Education and examinations'),('Career confusion','Career and work'),
('Internship difficulties','Career and work'),('Placement preparation','Career and work'),
('Family expectations','Family and caregiving'),('Financial difficulties','Money and financial challenges'),
('Relationship problems','Relationships'),('Breakups','Relationships'),
('Communication difficulties','Social difficulties'),('Procrastination','Fitness and habits'),
('Lack of motivation','Personal growth and life changes'),('Overthinking','Emotional wellbeing'),
('Time management','Fitness and habits'),('Fitness consistency','Fitness and habits'),
('Body image concerns','Health experiences'),('Bullying','Social difficulties'),
('Adjusting to college','College life'),('Moving away from home','Personal growth and life changes'),
('Hostel life','College life'),('Personal identity','Personal growth and life changes'),
('Fear of failure','Emotional wellbeing'),('Uncertainty about the future','Career and work'),
('Something else','Something else');

-- Seed 27 editable starter communities.
INSERT OR IGNORE INTO communities(slug, name, description, icon_key, tags_json, languages_json, support_types_json, sensitive) VALUES
('self-doubt-confidence','Self-Doubt and Confidence','Build steady self-trust alongside students who know how self-doubt feels.','spark','["Self-doubt","Confidence","Mindset"]','["English","Hindi","Hinglish"]','["Just listen","Shared experience","Practical steps"]',1),
('exam-stress-prep','Exam Stress and Preparation','Plan calmly, share study routines, and handle exam pressure with others.','book','["Exams","Study","Stress"]','["English","Hindi","Hinglish"]','["Just listen","Shared experience","Practical steps"]',0),
('career-confusion','Career Confusion','Explore jobs, higher studies, and career switches with real student stories.','compass','["Career","Future","Choices"]','["English","Hindi","Hinglish"]','["Shared experience","Practical steps"]',0),
('college-life','College Life','Talk about campus routines, classes, clubs, and settling into college.','people','["College","Campus","Daily life"]','["English","Hindi","Hinglish"]','["Just listen","Shared experience","Practical steps"]',0),
('hostel-life','Hostel Life','Share hostel tips, roommate balance, homesickness, and late-night stories.','home','["Hostel","Living","Campus"]','["English","Hindi","Hinglish"]','["Just listen","Shared experience","Practical steps"]',0),
('making-friends','Making Friends','Find simple, low-pressure ways to meet people and build real friendships.','people','["Friends","Social","Belonging"]','["English","Hindi","Hinglish"]','["Just listen","Shared experience","Practical steps"]',0),
('loneliness-belonging','Loneliness and Belonging','A calm space when campus feels lonely and you want people who understand.','heart','["Loneliness","Belonging","Support"]','["English","Hindi","Hinglish"]','["Just listen","Shared experience"]',1),
('relationships','Relationships','Discuss healthy communication, expectations, and everyday relationship moments.','heart','["Relationships","Communication"]','["English","Hindi","Hinglish"]','["Just listen","Shared experience","Practical steps"]',1),
('breakup-recovery','Breakup Recovery','Take things one day at a time with students who have been through a breakup.','heart','["Breakups","Healing","Support"]','["English","Hindi","Hinglish"]','["Just listen","Shared experience"]',1),
('family-pressure','Family Pressure','Navigate family expectations, caregiving, and staying true to yourself.','shield','["Family","Expectations","Caregiving"]','["English","Hindi","Hinglish"]','["Just listen","Shared experience","Practical steps"]',1),
('financial-challenges','Financial Challenges','Share realistic budgeting habits, part-time tips, and money stress stories.','wallet','["Money","Budget","Stress"]','["English","Hindi","Hinglish"]','["Just listen","Shared experience","Practical steps"]',1),
('fitness-healthy-habits','Fitness and Healthy Habits','Build consistent workouts, sleep, and daily habits without burnout.','bolt','["Fitness","Habits","Consistency"]','["English","Hindi","Hinglish"]','["Shared experience","Practical steps"]',0),
('personal-growth','Personal Growth','Small steps, honest reflection, and steady self-improvement together.','spark','["Growth","Habits","Mindset"]','["English","Hindi","Hinglish"]','["Shared experience","Practical steps"]',0),
('entrepreneurship','Entrepreneurship','Learn from students building small projects, side ventures, and businesses.','rocket','["Business","Founders","Ideas"]','["English","Hinglish"]','["Shared experience","Practical steps"]',0),
('startups','Startups','Swap startup lessons, failures, team building tips, and early feedback.','rocket','["Startups","Product","Building"]','["English","Hinglish"]','["Shared experience","Practical steps"]',0),
('tech-coding','Technology and Coding','Talk code, projects, AI tools, debugging struggles, and learning paths.','code','["Coding","Tech","AI"]','["English","Hinglish"]','["Shared experience","Practical steps"]',0),
('internship-placement','Internship and Placement Preparation','Share resume lessons, interview stories, and realistic job prep plans.','briefcase','["Internships","Placements","Interviews"]','["English","Hindi","Hinglish"]','["Shared experience","Practical steps"]',0),
('public-speaking','Public Speaking','Practice confidence for presentations, debates, and speaking in class.','mic','["Speaking","Confidence","Skills"]','["English","Hindi","Hinglish"]','["Shared experience","Practical steps"]',0),
('communication-skills','Communication Skills','Improve everyday conversations, active listening, and clear writing.','chat','["Communication","Listening","Skills"]','["English","Hindi","Hinglish"]','["Shared experience","Practical steps"]',0),
('productivity','Productivity','Simple workflows that actually work for busy student schedules.','check','["Productivity","Focus","Planning"]','["English","Hinglish"]','["Shared experience","Practical steps"]',0),
('overthinking','Overthinking','Slow down racing thoughts and share grounding habits that helped.','spark','["Overthinking","Calm","Support"]','["English","Hindi","Hinglish"]','["Just listen","Shared experience","Practical steps"]',1),
('motivation','Motivation','Stay going when energy drops and celebrate small wins together.','bolt','["Motivation","Energy","Wins"]','["English","Hindi","Hinglish"]','["Just listen","Shared experience","Practical steps"]',0),
('time-management','Time Management','Balance classes, exams, rest, and life without burning out.','clock','["Time","Planning","Balance"]','["English","Hindi","Hinglish"]','["Shared experience","Practical steps"]',0),
('moving-new-city','Moving to a New City','Adjust to new surroundings, transport, language, and missing home.','compass','["New city","Relocation","Adjusting"]','["English","Hindi","Hinglish"]','["Just listen","Shared experience","Practical steps"]',0),
('first-year-students','First-Year Students','Questions, stories, and honest tips for surviving your first year.','people','["Freshers","College","Starting"]','["English","Hindi","Hinglish"]','["Just listen","Shared experience","Practical steps"]',0),
('academic-failure-recovery','Academic Failure and Recovery','Honest stories about backlogs, low grades, and bouncing back stronger.','book','["Failure","Recovery","Exams"]','["English","Hindi","Hinglish"]','["Just listen","Shared experience","Practical steps"]',1),
('creative-interests','Creative Interests','Share art, writing, music, photography, design, and creative routines.','write','["Art","Music","Writing","Design"]','["English","Hindi","Hinglish"]','["Shared experience","Practical steps"]',0);

-- Full 15-channel structure for Exam Stress and Preparation.
INSERT OR IGNORE INTO community_channels(community_id, category, slug, name, description, channel_type, sort_order, read_only)
SELECT c.id, v.cat, v.slug, v.name, v.descr, v.ctype, v.ord, v.ro
FROM communities c
JOIN (
    SELECT 'START HERE' AS cat, 'welcome' AS slug, 'welcome' AS name, 'Welcome and how to use this group.' AS descr, 'announcement' AS ctype, 1 AS ord, 1 AS ro
    UNION ALL SELECT 'START HERE','community-guidelines','community-guidelines','Rules for keeping this group safe.','announcement',2,1
    UNION ALL SELECT 'START HERE','introductions','introductions','Optional hellos using your nickname.','text',3,0
    UNION ALL SELECT 'DISCUSSIONS','general-discussion','general-discussion','Open everyday chat about exams and study life.','text',10,0
    UNION ALL SELECT 'SUPPORT','share-your-problem','share-your-problem','Share what feels heavy or stuck right now.','support',20,0
    UNION ALL SELECT 'SUPPORT','ask-for-help','ask-for-help','Ask for tips or a fresh perspective.','support',21,0
    UNION ALL SELECT 'SUPPORT','experienced-students','experienced-students','Q&A with students who passed tough exams.','support',22,0
    UNION ALL SELECT 'PRACTICAL','practical-solutions','practical-solutions','Steps, habits, and fixes that actually worked.','text',30,0
    UNION ALL SELECT 'PRACTICAL','study-planning','study-planning','Schedules, revision blocks, and pacing.','text',31,0
    UNION ALL SELECT 'PRACTICAL','motivation','motivation','Encouragement for tough weeks.','text',32,0
    UNION ALL SELECT 'EXPERIENCES','shared-experiences','shared-experiences','Approved student stories from this topic.','experience',40,0
    UNION ALL SELECT 'EXPERIENCES','small-wins','small-wins','Celebrate finishing even one chapter today.','text',41,0
    UNION ALL SELECT 'RESOURCES','useful-resources','useful-resources','Free guides, checklists, and links.','resource',50,1
    UNION ALL SELECT 'RESOURCES','mentor-support','mentor-support','Info on approved mentors available here.','mentor',51,1
    UNION ALL SELECT 'UPDATES','announcements','announcements','Group updates from reviewers.','announcement',60,1
) v
WHERE c.slug='exam-stress-prep';

-- Default channel set for all other starter communities.
INSERT OR IGNORE INTO community_channels(community_id, category, slug, name, description, channel_type, sort_order, read_only)
SELECT c.id, v.cat, v.slug, v.name, v.descr, v.ctype, v.ord, v.ro
FROM communities c
JOIN (
    SELECT 'START HERE' AS cat, 'welcome' AS slug, 'welcome' AS name, 'Welcome to this group.' AS descr, 'announcement' AS ctype, 1 AS ord, 1 AS ro
    UNION ALL SELECT 'START HERE','community-guidelines','community-guidelines','Rules for keeping this group safe.','announcement',2,1
    UNION ALL SELECT 'DISCUSSIONS','general-discussion','general-discussion','Everyday group conversation.','text',10,0
    UNION ALL SELECT 'SUPPORT','share-your-problem','share-your-problem','Share what you are going through.','support',20,0
    UNION ALL SELECT 'SUPPORT','practical-solutions','practical-solutions','What helped and practical next steps.','text',21,0
    UNION ALL SELECT 'EXPERIENCES','shared-experiences','shared-experiences','Approved student stories.','experience',30,0
    UNION ALL SELECT 'RESOURCES','useful-resources','useful-resources','Helpful guides and info.','resource',40,1
) v
WHERE c.slug<>'exam-stress-prep';

-- Seed safe, non-commercial general resources.
INSERT OR IGNORE INTO resources(area, title, description, url, region, verified_note) VALUES
('Emergency & safety','Emergency Services (India — 112)','Immediate emergency help across India. Call 112 if anyone is in danger right now.','tel:112','India','Check your local emergency number if outside India.'),
('Mental health','Tele-MANAS (India — 14416)','National mental health support line listed by Government of India.','tel:14416','India','Verify current availability and regional numbers.'),
('Education and examinations','Break study tasks into 25-minute blocks','Write one small chapter or question set before starting. Short breaks lower overwhelm.','','Global','General study habit tip, not professional advice.'),
('College life','Join one small club meeting first','Go once just to listen. Familiarity grows across 2–3 visits before conversations feel natural.','','Global','General student experience tip.'),
('Fitness and habits','Start with a 10-minute baseline','On exam weeks, keep a tiny minimum habit (walk, stretch, pushups) so consistency survives.','','Global','Consult a doctor for any medical or fitness concerns.');

INSERT OR IGNORE INTO guidelines_versions(id, body, updated_by) VALUES
(1, 'Leave out names, phone numbers, links, and anything that shows who you or someone else is. Listen first and ask before giving advice. Respect other people’s limits and keep their stories private. Do not bully, share upsetting content, give medical advice, promise financial returns, or ask to meet outside this app. Reviewers can turn down posts and admins can pause accounts. In danger right now? Call 112 in India or your local emergency number.', 'system');

-- Map legacy groups_joined rows to new community_members cleanly.
INSERT OR IGNORE INTO community_members(owner, community_id)
SELECT g.owner, c.id
FROM groups_joined g
JOIN communities c ON (
    (g.topic='College life' AND c.slug='college-life') OR
    (g.topic='Self-doubt' AND c.slug='self-doubt-confidence') OR
    (g.topic='Relationships' AND c.slug='relationships') OR
    (g.topic='Loneliness' AND c.slug='loneliness-belonging') OR
    (g.topic='Career' AND c.slug='career-confusion') OR
    (g.topic='Other' AND c.slug='personal-growth')
);

-- Map existing entries to their corresponding starter community/channel.
UPDATE entries SET community_id = (
    SELECT id FROM communities WHERE slug = CASE entries.topic
        WHEN 'College life' THEN 'college-life'
        WHEN 'Self-doubt' THEN 'self-doubt-confidence'
        WHEN 'Relationships' THEN 'relationships'
        WHEN 'Loneliness' THEN 'loneliness-belonging'
        WHEN 'Career' THEN 'career-confusion'
        ELSE 'personal-growth'
    END
) WHERE community_id IS NULL;

UPDATE entries SET channel_id = (
    SELECT id FROM community_channels
    WHERE community_id = entries.community_id
      AND slug = CASE WHEN entries.kind='story' THEN 'shared-experiences' ELSE 'general-discussion' END
) WHERE channel_id IS NULL AND community_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_entries_comm_chan ON entries(community_id, channel_id, status, id);
CREATE INDEX IF NOT EXISTS idx_entries_draft ON entries(owner, draft, withdrawn);
CREATE INDEX IF NOT EXISTS idx_comm_members_comm ON community_members(community_id);
CREATE INDEX IF NOT EXISTS idx_comm_channels_comm ON community_channels(community_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_bookmarks_owner ON bookmarks(owner, item_type);
CREATE INDEX IF NOT EXISTS idx_mentor_apps_status ON mentor_applications(status, id);
CREATE INDEX IF NOT EXISTS idx_mentor_slots_owner ON mentor_slots(owner, active);
CREATE INDEX IF NOT EXISTS idx_sessions_mentor ON sessions_booked(mentor_id, status, scheduled_start);
CREATE INDEX IF NOT EXISTS idx_sessions_req ON sessions_booked(requester_id, status, scheduled_start);
CREATE INDEX IF NOT EXISTS idx_journey_goals_owner ON journey_goals(owner, status);
CREATE INDEX IF NOT EXISTS idx_journey_logs_owner ON journey_logs(owner, id);
CREATE INDEX IF NOT EXISTS idx_notifications_owner ON notifications(owner, read_at, id);
CREATE INDEX IF NOT EXISTS idx_messages_client ON messages(request_id, owner, client_id);
CREATE INDEX IF NOT EXISTS idx_search_history_owner ON search_history(owner, id);
CREATE INDEX IF NOT EXISTS idx_problem_intakes_owner ON problem_intakes(owner, id);

PRAGMA user_version=7;
