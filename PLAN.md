# Waynexora — Feature Comparison & Product Architecture (Schema 7)

This document compares Waynexora against your primary Problem Solver concept website and public patterns from peer-support and community platforms. No proprietary code, logos, or private data are copied.

| Platform | Verified Public Pattern | Waynexora Schema 7 Implementation | Verification |
|---|---|---|---|
| **Problem Solver** (`cool-marzipan-9d1a68.netlify.app`) | *"Someone has been where you are."*, 4 intents, 8 broad areas, 650-char live counter, 3 support toggles, 5 sample journeys + modal, clear boundaries | Full 15-section homepage, *"What's on your mind?"* intake with 12 areas + 650-char counter + visibility selector, 5 clearly labeled **fake sample** journeys + accessible modal | `qa.cjs` + `test_v7.py` |
| **Discord** | Community icon rail, categorised channels, threaded replies, pins, unread badges, mute, mobile drawers, community discovery | 27 editable starter communities, `Exam Stress and Preparation` with 15 channels, channel categories, read-only rules/announcements, pin/bookmark/mute/unread, community requests | `test_v7.py` + `qa.cjs` |
| **Wisdo** | Lived-experience matching, helper orientation, check-ins, relevant community recs | 7-step onboarding, explainable local scorer (35/25/15/10/10/5 weights), helper application + safety quiz + human approval gate, weekly check-ins | `test_v7.py` + `qa.cjs` |
| **SupportMeet / Supportiv** | Anonymous issue-based matching, private by default, practical next steps & regional resources | Privacy-first nickname accounts, problem intake matching, regional emergency/support resource cards (112, Tele-MANAS 14416) | `test_v7.py` |
| **PatientsLikeMe** | Structured personal experiences, progress tracking, timeline, *"what helped"* | Structured 15-field optional story form (draft/preview/submit/withdraw/bookmark) + private *My Journey* goals, progress bars, mood check-ins, JSON export | `test_v7.py` + `qa.cjs` |
| **Maambo** | Mentor profiles, lived-experience filtering, boundaries, 1:1 session scheduling, switching/feedback | Mentor directory with topic/language/availability filters, human-approved badge only, slot calendar, free text-session booking lifecycle & private feedback | `test_v7.py` |
| **7 Cups / Togetherall** | Active listening, clear non-clinical limits, moderated async feeds, escalation | Orientation checklist, no-medical-advice guardrails, MFA + WebAuthn passkey-gated moderator/admin dashboard, no self-approval, urgent help banners | `test_server.py` + `test_v7.py` |

These are product design references, not claims of clinical efficacy or external partnerships.
