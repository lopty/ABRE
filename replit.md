# Al Basel Group of Companies (Internal Management Platform)

## Overview
Al Basel Group of Companies internal management platform designed to streamline operations and enhance productivity across all group divisions. It features an AI-powered virtual manager named Amani and offers comprehensive capabilities including CRM, workboard management, calendar, messaging, and overall team management. Built with a full-stack TypeScript architecture, the platform provides full access to all its features, as all SaaS/subscription functionalities have been removed. The project integrates intelligent automation for tasks like lead research, inventory matching, and email communication.

## User Preferences
- Internal Al Basel Group tool - no public-facing SaaS features
- Focus on CRM and AI virtual manager capabilities
- Company name: Al Basel Group of Companies

## System Architecture

### Tech Stack
- **Frontend**: React 18 + Vite + TypeScript + TailwindCSS
- **Backend**: Express.js + TypeScript
- **Lead Research**: Python 3.11 + FastAPI + BeautifulSoup (custom scraper microservice)
- **Database**: PostgreSQL with Drizzle ORM
- **Authentication**: JWT-based auth with bcrypt

### Design Decisions
- **Full Access**: All subscription functionalities are stubbed to ensure full feature access.
- **Branding**: Renamed to "ABRE" with updated display text, meta tags, email templates, and AI prompts.
- **UI/UX**: Redesigned to match Google Gemini's aesthetic with light/dark theme support, utilizing CSS custom properties for consistent theming.
- **Internal Single-Org Setup**: Removed organization registration; admin account and default "ABRE" organization are auto-seeded.
- **AI-Powered Inventory Matching**: Uses GPT-4o-mini to analyze lead context for structured property preferences, including budget, intent, area, and lifestyle, and scores inventory accordingly.
- **Inventory Intelligence System**: Manages real estate portal URLs and employs a Python scraper for portal-specific and general website scraping. A Property Matching Engine scores and ranks inventory items based on lead preferences, generating visual HTML catalogs for emails.
- **Custom Lead Research Engine**: A Python FastAPI microservice performs deep CRM lead research using Tavily search, parallel page scraping, and AI identity verification, prioritizing professional and news sites for structured lead data.
- **Email Intelligence System**: Gathers IMAP inbox sync data, conversation history, workboard research, CRM details, and property inventory to contextually craft personalized AI-driven emails.
- **Meeting Timezone Support**: Implemented user timezones for accurate meeting scheduling, ICS attachments, and "Add to Calendar" features.
- **CRM-Focused Reports**: Enhanced reports provide comprehensive pipeline analytics on lead status, sources, and conversion rates.
- **Duplicate Contact Prevention**: Prevents duplicate phone numbers within an organization via unique partial index and server-side validation.
- **Deal Contract Expiry Tracking**: `contract_expiry_date DATE` column on `deals` table. Editable date input in DealDetailPanel (after Signed Contract section) with a color-coded days-remaining indicator (green > 90d, amber ≤ 90d, red ≤ 30d / expired). Report view has a "Deal Contract Expiry" panel with from/to date-range filters and CSV export. Daily scheduler (`checkDealContractExpiries`) notifies assigned agent + Admins + Finance Managers + Branch Managers at 90, 30, and 7 days via in-app notifications.
- **Cheque Duplicate Detection**: When adding a cheque inside DealDetailPanel, typing into the Cheque No. field instantly checks the number against all loaded deals. An amber warning appears if the same number was already used in another deal or in the current deal, while still allowing the user to save.
- **Leads System**: Dedicated `leads` table with one-lead-per-contact enforcement. Features updated pipeline stages (New, Contacted, No Answer, Follow-Up, Qualified, Not Interested), supporting various deal types and detailed qualification fields. Includes robust server-side and client-side validation for stage transitions and required fields.
- **Deals Pipeline System**: Comprehensive `deals` table supporting three distinct deal types (Secondary Market, Off-Plan, Rental) with strict sequential stage transitions. Includes `lostNotes` for closure reasons, tracks `stageChangedAt` and `stageUpdatedByUserId`, and maintains `deal_stage_history`. UI provides restricted stage dropdowns for non-admins, detailed stage metadata, and pipeline summary cards.
- **Commission Module**: Tracks commissions linked to deals, detailing company/agent/referral shares, VAT, dates, and status. Features CRUD API and validation for payment status.
- **Task Automation Engine**: Server-side cron scheduler automates task generation based on lead/deal activity and status (e.g., "Call now", follow-up reminders, feedback requests, retention tasks).
- **Rules-Based Property Matching**: A scoring engine ranks inventory based on budget, area, beds, property type, and finance type fit, exposed via API endpoints for leads and deals.
- **Email Spam/Junk Syncing**: IMAP sync extends to multiple folders (INBOX, Spam, Junk) to ensure ARIA processes all relevant emails regardless of their initial folder.
- **ARIA Deep Context-Aware Auto-Reply**: Monitors unanswered inbound emails and auto-replies with extensive context (CRM, history, workboard, AI-matched inventory). Uses GPT-4o-mini to detect intent changes, sentiment, and new preferences, merging them to find matching properties or gracefully respond.
- **Email Threading**: Outgoing emails use proper `In-Reply-To` and `References` headers for consistent threading in customer inboxes. IMAP sync captures these headers for inbound emails, ensuring ARIA processes conversations as single threads.
- **Email Signature System**: Dynamic email signatures configured per organization, with preview functionality in settings.
- **ARIA AI-First Intent Classification**: Re-architected intent router uses OpenAI as the primary reasoning engine for classifying user intent, extracting entities (like person names), and distinguishing questions from action requests, with keywords as a fallback.
- **ARIA Smart Query Executors**: New executors handle `query_email_history` and `query_lead_info` intents, resolving entities across CRM and team members, summarizing email conversations, and pulling workboard research and action plans.
- **ARIA Email Conversation Awareness**: ARIA has full visibility of email conversations, injecting recent threads into the system prompt and using a dedicated tool function to query and summarize email history for specific clients.

- **Leads Dashboard Cards**: Four summary cards at the top of the Leads page computed client-side from `GET /api/leads`. **Total Leads**: `count(all)`. **Hot Leads**: `count(temperature === 'hot')`, with warm/cold counts as subtitle. **Qualified**: `count(stage === 'qualified')`. **Not Interested**: `count(stage === 'not_interested')`. No schema changes — pure UI computation.
- **Weighted Pipeline Forecast**: A third summary card on the Deals page showing probability-weighted pipeline value. Uses `STAGE_PROBABILITY` constant in `shared/schema.ts` mapping each `(dealType, stage)` to a probability (0.0–1.0). Formula: `weightedValue = sum(dealValue * probability(stage, dealType))` for active deals only (`closed_lost` excluded at 0.0, `closed_won`/`closed` excluded since they appear in the Closed Won card). Probabilities: Secondary (offer_made 0.4, negotiation 0.6, offer_accepted 0.7, contract_a_signed 0.75, mou_signed 0.85, deposit_collected 0.9, dld_transfer 0.95, commission_received 1.0). Off-Plan (unit_reserved 0.3, booking_form_signed 0.5, oqood_issued 0.65, spa_signed 0.75, installment_tracking 0.85, handover 0.95, commission_paid 1.0). Rental (viewing_scheduled 0.2, offer_submitted 0.5, offer_accepted 0.7, tenancy_contract_signed 0.9, commission_received 1.0). Computed client-side, no schema changes.

## External Dependencies
- **OpenAI API**: For AI features (ARIA, preference extraction, identity verification).
- **Tavily API**: For web search integration (lead research).
- **Mailgun**: For email sending.
- **Telegram Bot API**: For Telegram bot integration.
- **PostgreSQL**: Primary database.
- **Drizzle ORM**: Database interaction.
- **JWT**: Authentication token handling.
- **bcrypt**: Password hashing.
- **date-fns-tz**: Timezone handling.
- **BeautifulSoup/lxml**: HTML parsing in Python scraper.