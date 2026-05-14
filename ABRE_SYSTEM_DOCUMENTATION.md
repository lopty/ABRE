# ABRE — Full System Documentation
**Al Basel Real Estate Brokers — Internal Team Management Platform**
*Version: Phase 3 (Multi-Branch / Department-Based Access Control)*
*Last updated: May 2026 — incorporates UAE regulatory research*

---

## 1. WHAT ABRE IS

ABRE is a **private internal tool** — not a SaaS product — built exclusively for Al Basel Real Estate Brokers. It is a full-stack team management and CRM platform that handles:

- Client relationship management (CRM) and deal pipelines
- Lead research and qualification
- Team management (HR, leave, performance, complaints)
- Financial tracking (commissions, expenses, VAT)
- Property inventory management
- AI-powered virtual manager (ARIA / Amani)
- Calendar, meetings, and task management
- Branch and department-based organizational structure

**There are no subscriptions, no public users, no public-facing features.** All subscription checks are stubbed to return "enterprise active" so the full feature set is always unlocked.

**Currency:** AED only (UAE dirhams). All financial figures are in AED.

---

## 2. TECH STACK

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + TypeScript + TailwindCSS |
| Backend | Express.js + TypeScript (ESM, tsx) |
| Database | PostgreSQL via Drizzle ORM |
| Auth | JWT (access token in localStorage) + bcrypt |
| AI | OpenAI GPT-4o-mini (ARIA conversations, email drafting, lead research) |
| Search | Tavily API (web search for lead research) |
| Email Send | Mailgun API |
| Email Receive | IMAP sync (inbox + spam/junk folders) |
| Lead Scraper | Python 3.11 + FastAPI + BeautifulSoup microservice (port 8099) |
| Notifications | Telegram Bot API (optional) |
| Real-time | WebSocket (subscription sync, notifications) |

**Key libraries:**
- `drizzle-orm` — DB queries and schema
- `@tanstack/react-query` — client-side data fetching + caching
- `@phosphor-icons/react` — icons in sidebar/nav
- `lucide-react` — icons in newer pages
- `date-fns-tz` — timezone-aware dates
- `react-hot-toast` — toast notifications

---

## 3. DATABASE SCHEMA (KEY TABLES)

### organizations
Single record. Contains company name, branding (logo, primary color, email signature), AI settings (auto-reply toggle, business hours), and subscription stubs.

### branches
Physical or logical offices/divisions of the company. Each branch has:
- `name` — e.g. "Dubai Marina Branch", "Real Estate Division"
- `industry` — `real_estate | car_rental | travel_tour | holding | general`
- `parentId` — supports nested branch hierarchies
- `workSchedule` — per-day working hours JSON

### departments
Divisions within a branch (or company-wide). Each department has:
- `name` — e.g. "Human Resources", "Sales Team"
- `functions` — TEXT ARRAY of: `sales | finance | hr | operations`
- `coordinatorIds` — TEXT ARRAY of user IDs designated as department coordinators
- `branchId` — which branch this dept belongs to. **NULL = company-wide HQ department**
- `organizationId` — always the single org

### users
All team members. Key fields:
- `role` — `Admin | Organization Owner | Branch Manager | Finance Manager | HR Manager | Coordinator | Employee | Intern`
- `branchId` — which branch they belong to
- `departmentId` — which department they belong to
- `jobTitle` — free text job title
- `bio`, `skills`, `hobbies` — fed into ARIA for personalized context
- `timezone` — IANA timezone (default: Asia/Dubai)
- `emailVerified` — whether their email is confirmed
- `isSynced`, `imapHost`, `imapPort`, `imapUser`, `imapPassword` — for IMAP email sync

**⚠️ MISSING — RERA Compliance Fields (see Section 15):**
- `reraCardNumber` — agent's DLD-issued broker card number
- `reraCardExpiry` — expiry date (must renew annually)
- `emiratesId` — Emirates ID number
- `emiratesIdExpiry` — Emirates ID expiry date
- `visaExpiry` — UAE residency visa expiry date

### leads
Sales pipeline contacts. Key fields:
- `stage` — `new | contacted | no_answer | follow_up | qualified | not_interested`
- `temperature` — `hot | warm | cold`
- `industry` — which deal type they're pursuing (`real_estate | car_rental | travel_tour`)
- `source` — how the lead came in

**⚠️ MISSING — UAE lead source picklist values:**
Current source field is free text. Should be a controlled list: `bayut | property_finder | dubizzle | instagram | facebook | whatsapp | walk_in | referral | developer | existing_client | phone_call | email | other`

- `assignedTo` — user ID of responsible agent
- `budget`, `intent`, `area`, `lifestyle` — AI-extracted qualification fields

### deals
Active business deals. Three types with distinct stage flows:

**Secondary Market (resale properties):**
`offer_made → negotiation → offer_accepted → contract_a_signed → mou_signed → deposit_collected → dld_transfer → commission_received`

**Off-Plan (new development):**
`unit_reserved → booking_form_signed → oqood_issued → spa_signed → installment_tracking → handover → commission_paid`

**Rental:**
`viewing_scheduled → offer_submitted → offer_accepted → tenancy_contract_signed → commission_received`

Closed states: `closed_won | closed_lost`

**⚠️ MISSING — UAE Regulatory Deal Fields (see Section 15):**
- `formANumber` / `formASignedDate` — Seller's listing agreement (Form A, required before marketing a property)
- `formBNumber` / `formBSignedDate` — Buyer's representation agreement (Form B)
- `formFNumber` / `formFSignedDate` — MOU (Memorandum of Understanding / Form F). Once signed, commission becomes a legally enforceable obligation
- `nocStatus` — NOC (No Objection Certificate) from developer: `not_required | pending | received`
- `dldTransferNumber` — DLD Title Deed transfer reference number
- `ejariNumber` — Ejari registration number (rental deals only, mandatory for tenancy registration)
- `isCoBrokerage` — boolean, whether another agency is involved (buyer's agent / listing agent split)
- `coBrokerageAgency` — name of co-broker agency
- `coBrokerageAgentName` — name of co-broker agent
- `coBrokerageCommissionPct` — their commission percentage

### commissions
Linked to deals. Tracks `totalCommission`, `companyShare`, `agentShare`, `vatApplicable`, `referralShare`, `status` (expected → invoiced → paid).

**⚠️ MISSING — UAE Commission Fields (see Section 15):**
- `vatIncluded` — boolean, is the commission amount VAT-inclusive or exclusive?
- `vatAmount` — 5% VAT amount (AED). In UAE, real estate commissions are subject to 5% VAT
- `commissionType` — `listing_agent | buyers_agent | co_brokerage | developer_deal`
- `developerName` — for off-plan deals (developer pays commission, typically 2–8%)
- `grossCommission` — pre-VAT total
- `netCommission` — post-VAT company share

### inventory / inventory_sources
Property listings. Each item has area, beds, price, property type, availability. Sources are real estate portal URLs (e.g. Bayut, Property Finder) scraped by the Python microservice.

**⚠️ MISSING — Off-Plan Project Entity (see Section 15):**
Off-plan is a major Dubai market segment. The current inventory table conflates resale and off-plan. Off-plan needs its own entity with:
- Developer/project record (developer name, project name, location, expected completion)
- Unit inventory per project (unit number, type, floor, price, availability, payment plan)
- Payment plan schedule (milestones: booking 10%, construction 40%, handover 50%, etc.)
- EOI (Expression of Interest) tracking
- OQOOD number (government registration for off-plan units)

### crm_clients
Company clients (people/companies the business works with). Has email history linked via IMAP sync.

### tasks
Work items. Can be assigned to users, linked to leads/deals. Has priority, due date, status, subtasks, attachments, and a "sales progress" approval flow.

### meetings
Calendar entries. Has attendees, ICS attachment support, Google Calendar / Outlook sync, timezone-aware scheduling.

### time_off_requests
Leave applications. Has type (annual, sick, emergency, etc.), approval workflow, and date range.

### anonymous_reports
Employee complaints/reports. Submitted anonymously. Has category, severity, share-with (admin/branch manager), and status (pending → read → resolved).

### email_messages
Inbound emails synced via IMAP. Stores threading headers (In-Reply-To, References) for conversation grouping.

---

## 4. ORGANIZATIONAL HIERARCHY

```
Organization (Al Basel Real Estate Brokers)
│
├── HQ-Level Departments (branchId = NULL — company-wide)
│   e.g. "Corporate HR", "Group Finance"
│
├── Branch A (e.g. Dubai Marina)
│   ├── Department: Sales Team       [functions: sales]
│   ├── Department: Finance          [functions: finance]
│   └── Department: HR               [functions: hr]
│
├── Branch B (e.g. Abu Dhabi Office)
│   └── Department: Operations       [functions: operations]
│
└── Branch C (e.g. Car Rental Division)  [industry: car_rental]
    └── Department: Sales            [functions: sales]
```

### Role Hierarchy (top to bottom)
| Role | Scope |
|---|---|
| **Admin / Organization Owner** | Full access to everything |
| **Branch Manager** | Their branch + departments |
| **Finance Manager** | Finance pillar company-wide |
| **HR Manager** | People pillar company-wide |
| **Coordinator** | Their department only (nav driven by dept functions) |
| **Employee** | Personal scope — own tasks, own clients, own leave |
| **Intern** | Same as Employee |

### Department Function → Access Mapping
| Function | What they do | Pages they need |
|---|---|---|
| `sales` | CRM, leads, deals, inventory | Clients, Leads, Deals, Inventory, Reports (CRM pipeline) |
| `finance` | Commissions, expenses, VAT, invoices | Clients (read), Deals (read), Finance, Reports (revenue + VAT) |
| `hr` | Team management, leave, RERA compliance | Team, Leave, Performance, Complaints, Org Structure |
| `operations` | Task/project management | Tasks, Calendar, Workboard |

**Universal baseline (every user, every role):**
- Dashboard
- Clients (CRM — for sending emails, managing contacts)
- Tasks (assigned work)
- Calendar (meetings, personal schedule)
- Inventory (browse property listings)
- Leave (manage own leave)

---

## 5. NAVIGATION SYSTEM

The sidebar (`client/src/components/Layout/NewSidebar.tsx`) is the single source of truth for UI navigation. It works in two modes:

### Role-based nav (Admin, Branch Manager, Finance Manager, HR Manager)
These roles have hard-coded nav arrays (`ADMIN_NAV`, `BRANCH_MANAGER_NAV`, etc.) defined directly in the sidebar file.

### Department-function-based nav (Coordinator, Employee, Intern)
For Coordinators: the sidebar fetches `/api/departments`, finds the user's assigned department (via `user.departmentId`), reads its `functions` array, and calls `navForDeptFunctions(fns)` to build a tailored nav. Fallback: scans all departments for `coordinatorIds` containing the user's ID.

For Employees/Interns: static `EMPLOYEE_NAV`.

### Current nav per function (as built):
**Sales coordinator:** Dashboard → Customers (Clients + Leads + Deals) → Work (Tasks + Calendar) → Finance (Finance + Reports) → Inventory

**Finance coordinator:** Dashboard → Customers (Clients + Deals) → Work (Tasks + Calendar) → Finance (Finance + Reports) → Inventory

**HR coordinator:** Dashboard → Clients → Work (Tasks + Calendar) → People (Team + Leave + Performance + Complaints) → Org Structure → Inventory

**Operations coordinator:** Dashboard → Clients → Work (Tasks + Calendar) → Inventory

---

## 6. FRONTEND PAGES (WHAT EXISTS)

| Route | File | What it does |
|---|---|---|
| `/dashboard` | `NewDashboard.tsx` | Home screen. Tabs: home, tasks, leads, meetings, addons, games. Shows ARIA chat widget. **Currently generic — NOT department-aware.** |
| `/crm` | `CRM.tsx` | Client list. Email history, contact management. |
| `/leads` | `Leads.tsx` | Lead pipeline with industry tabs. New lead modal, convert to deal. |
| `/deals` | `Deals.tsx` | Deal kanban with industry tabs (Real Estate, Car Rental, Travel). Stage progression. |
| `/tasks` | `Tasks.tsx` | Task management. Create, assign, subtasks, attachments. |
| `/calendar` | `CalendarWorkspace.tsx` | Meeting calendar. ICS export. Google Calendar / Outlook sync. |
| `/finance` | `Finance.tsx` | Expenses tracker + commission records. Per-category expense breakdown. |
| `/reports` | `Reports.tsx` | Two tabs: Performance (team analytics) + CRM Pipeline (deal values by agent). |
| `/analytics` | `Analytics.tsx` | Task distribution, anomaly detection, silent performers, user performance. |
| `/performance` | `Performance.tsx` | Employee performance evaluations. |
| `/users` | `Users.tsx` | Team directory. Add/edit/deactivate team members. |
| `/leave` | `Leave.tsx` | Leave requests. Submit, approve/reject. |
| `/all-complaints` | `AllComplaints.tsx` | Anonymous complaint/report viewer (admin + HR only). |
| `/organization` | `OrgStructureCanvas.tsx` | Visual org chart. Branches, departments, coordinators, function badges. |
| `/organization-settings` | `OrganizationSettings.tsx` | Branding, email signature, AI settings (admin only). |
| `/aria-knowledge` | `AriaKnowledgeBase.tsx` | Inventory tab + AI knowledge base management. |
| `/profile` | `Profile.tsx` | User profile, IMAP email setup, timezone, integrations. |

---

## 7. BACKEND API — KEY ROUTE GROUPS

All routes authenticated via JWT (`authenticateToken` middleware).

```
Auth:
  POST /api/auth/login
  POST /api/auth/register
  POST /api/auth/forgot-password / reset-password

Organization:
  GET  /api/organization
  PUT  /api/organization/branding
  GET  /api/branches
  POST /api/branches
  GET  /api/departments
  POST /api/departments
  PUT  /api/departments/:id

Users/Team:
  GET  /api/users
  POST /api/users
  PUT  /api/users/:id
  GET  /api/profile
  PUT  /api/profile

CRM:
  GET  /api/crm/clients
  POST /api/crm/clients
  GET  /api/crm/clients/:id
  PUT  /api/crm/clients/:id
  GET  /api/crm/stats

Leads:
  GET  /api/leads
  POST /api/leads
  PUT  /api/leads/:id
  DELETE /api/leads/:id

Deals:
  GET  /api/deals
  POST /api/deals
  PUT  /api/deals/:id

Commissions:
  GET  /api/commissions
  POST /api/commissions
  PUT  /api/commissions/:id

Finance (Expenses):
  GET  /api/expenses
  POST /api/expenses
  PUT  /api/expenses/:id
  DELETE /api/expenses/:id

Tasks:
  GET  /api/tasks
  POST /api/tasks
  PUT  /api/tasks/:id
  DELETE /api/tasks/:id

Meetings:
  GET  /api/meetings
  POST /api/meetings
  PUT  /api/meetings/:id

Leave:
  GET  /api/time-off-requests
  POST /api/time-off-requests
  PUT  /api/time-off-requests/:id/status

Complaints:
  GET  /api/anonymous-reports
  POST /api/anonymous-reports
  PUT  /api/anonymous-reports/:id

Inventory:
  GET  /api/inventory
  POST /api/inventory
  PUT  /api/inventory/:id
  DELETE /api/inventory/:id
  GET  /api/inventory-sources
  POST /api/inventory-sources

AI / ARIA:
  POST /api/aria360/chat
  GET  /api/aria360/alerts
  POST /api/aria/send-email
  POST /api/lead-research/:id

Reports:
  GET  /api/reports/pipeline
  GET  /api/crm/stats
```

---

## 8. AI SYSTEM — HOW IT WORKS

ABRE has two AI personas that are the same underlying system:
- **ARIA** — the backend/system name
- **Amani** — the name shown to users in the UI

Both use **OpenAI GPT-4o-mini**.

### 8.1 ARIA 360 — The Virtual Manager

`server/aria360Service.ts` is the core intelligence engine.

**Intent Classification (AI-first):**
1. User sends a message via chat widget
2. OpenAI classifies intent: `create_task | send_email | query_lead_info | query_email_history | schedule_meeting | get_complaints | generate_report | search_inventory | general_question | ...`
3. Keywords serve as fallback if OpenAI call fails

**Context injected into every conversation:**
- User profile (name, role, department, bio, skills)
- Organization info
- Recent tasks (due soon, overdue)
- Upcoming meetings
- Recent leads (hot ones)
- Recent email threads
- Active deals
- Team info (if manager/coordinator)

**Tool functions available to ARIA:**
- `create_task` — creates and assigns a task
- `send_email` — drafts and sends an email via Mailgun
- `schedule_meeting` — creates a calendar meeting
- `get_complaints` — retrieves HR complaints (managers only)
- `query_lead_info` — looks up a lead's full profile + history
- `query_email_history` — summarizes email threads with a specific person
- `search_inventory` — finds matching properties
- `generate_report` — produces pipeline/revenue summaries

### 8.2 Lead Research Engine

`/api/lead-research/:id` → Python microservice (port 8099)

1. Gets lead's name, email, phone from CRM
2. Sends search queries to **Tavily API**
3. Scrapes top result pages with **BeautifulSoup**
4. GPT-4o-mini verifies identity and extracts structured data
5. Returns: professional background, social profiles, news mentions

### 8.3 AI Property Matching

When a lead has budget/area/beds preferences, ARIA scores all inventory:
- Budget fit (is listing price within range)
- Area match
- Bed count match
- Property type match

Produces ranked list (score 0–100). Used by ARIA when composing outreach emails.

### 8.4 Email Intelligence (ARIA Auto-Reply)

When enabled, ARIA monitors inbound emails (synced via IMAP every 5 min):
1. Checks for unanswered emails past configured threshold
2. Gathers full context: CRM profile, deal history, email thread, matched properties
3. Sends GPT-4o-mini generated reply via Mailgun
4. Detects intent changes (new preferences, sentiment) and updates lead qualification

---

## 9. CURRENT DEPARTMENT ACCESS CONTROL STATE

### Route Protection (ProtectedRoute in App.tsx)

| Route | Allowed Roles |
|---|---|
| `/finance` | Admin, Manager, Branch Manager, Finance Manager, **Coordinator** |
| `/reports` | Admin, Manager, Branch Manager, Coordinator, Finance Manager |
| `/analytics` | Admin, Manager, Branch Manager, Coordinator, Finance Manager |
| `/organization` | Admin, Organization Owner, Branch Manager, Manager, **Coordinator** |
| `/users` | Admin, Manager, Branch Manager, Coordinator, HR Manager |
| `/all-complaints` | Admin, Branch Manager, Coordinator, Organization Owner, HR Manager |
| `/aria-knowledge` | **All authenticated users** (universal) |
| `/deals`, `/leads`, `/crm`, `/tasks`, `/calendar`, `/leave` | All authenticated users |

### Known Gap
The ProtectedRoute only checks `role`, not `dept.functions`. A Sales coordinator with URL knowledge could visit `/finance` directly. This is acceptable for now (internal trusted team) but flagged for Phase 4 hardening.

---

## 10. UAE REGULATORY GAPS — CRITICAL FOR DUBAI OPERATIONS

*Based on expert analysis of UAE DLD / RERA / Dubai real estate law.*

### 10.1 RERA Agent Compliance (Priority: CRITICAL)

Every licensed agent in Dubai must hold a RERA broker card issued by the DLD. This card:
- Expires annually and must be renewed
- Must be valid at the time of deal closure — if expired, the commission is **legally unenforceable**
- Is linked to a specific brokerage

**What the system needs to store per agent (user):**
```
reraCardNumber       TEXT        — agent's DLD broker card ID
reraCardExpiry       DATE        — annual renewal date
emiratesId           TEXT        — Emirates ID number
emiratesIdExpiry     DATE        — Emirates ID expiry
visaExpiry           DATE        — UAE residency visa expiry
```

**RERA alert system required:**
- Dashboard warning card for HR coordinators showing agents with expiring credentials
- 60-day, 30-day, 7-day reminder notifications
- ARIA/Amani should be able to surface "Ahmed's RERA card expires in 12 days"

### 10.2 Commission Structure (Priority: HIGH)

Dubai real estate commissions are subject to **5% VAT**. The current commission model has `vatApplicable` as a boolean but no VAT amount field or gross/net split.

**Standard Dubai commission structures:**
- **Buyer's agent**: 2% of purchase price from buyer
- **Listing agent**: 2% of purchase price from seller
- **Co-brokerage**: Deal split between two agencies (buyer side + seller side)
- **Off-plan / developer deal**: 2–8% paid by developer (no buyer commission)
- **Rental**: Typically 5% of annual rent from landlord, 5% from tenant (or negotiated)

**Fields to add to commissions table:**
```
vatAmount            DECIMAL     — 5% VAT in AED
grossCommission      DECIMAL     — pre-VAT total
netToCompany         DECIMAL     — after VAT, after agent split
commissionType       TEXT        — listing_agent | buyers_agent | co_brokerage | developer_deal | rental
isCoBrokerage        BOOLEAN     — whether co-broker is involved
coBrokerAgency       TEXT        — other agency name
coBrokerAgentName    TEXT        — other agent name
coBrokerPct          DECIMAL     — their split percentage
developerName        TEXT        — for off-plan developer deals
```

### 10.3 RERA Legal Forms on Deal Records (Priority: HIGH)

Dubai has mandatory forms that must be signed at specific deal stages. These are legally binding:

| Form | What it is | When required |
|---|---|---|
| **Form A** | Seller's listing agreement | Before marketing a property — agent is authorized to sell |
| **Form B** | Buyer's buyer-agency agreement | Before showing properties on behalf of a buyer |
| **Form F** | MOU (Memorandum of Understanding) | Signed when offer is accepted. Explicitly states commission — legally enforceable upon successful transfer |
| **NOC** | No Objection Certificate | From developer to allow title transfer (secondary market) |
| **DLD Transfer** | Title deed transfer | Final step — DLD reference number confirms ownership change |
| **Ejari** | Tenancy registration | Mandatory for all rental contracts in Dubai |

**Fields to add to deals table (Secondary Market):**
```
formANumber          TEXT
formADate            DATE
formBNumber          TEXT
formBDate            DATE
formFNumber          TEXT
formFDate            DATE
nocStatus            TEXT        — not_required | pending | received
nocDate              DATE
dldTransferNumber    TEXT
dldTransferDate      DATE
```

**Fields for Rental deals:**
```
ejariNumber          TEXT
ejariDate            DATE
```

### 10.4 Lead Source Picklist Expansion (Priority: MEDIUM)

Current `source` field is free text. UAE real estate leads come from specific channels that should be a controlled dropdown:

```
bayut               — Bayut.com portal listing
property_finder     — PropertyFinder.ae portal listing
dubizzle            — Dubizzle.com listing
instagram           — Instagram DM / ad
facebook            — Facebook lead ad
whatsapp            — WhatsApp inquiry (number or broadcast)
walk_in             — Walked into office
referral            — Referred by existing client
developer           — Developer referral / event
existing_client     — Previous buyer/tenant returning
phone_call          — Cold call inbound
email               — Email inquiry
tiktok              — TikTok lead
google_ads          — Google Ads / Search
other               — Anything else
```

### 10.5 Off-Plan Project Entity (Priority: MEDIUM)

Off-plan is a massive segment of the Dubai market. Developer deals need their own entity:

**New table: `developers`**
```
id, name, country, website, contactEmail, organizationId
```

**New table: `projects`** (off-plan developments)
```
id, developerId, name, location, area, completionDate,
totalUnits, availableUnits, priceFrom, priceTo,
commissionPct,        — developer's offered commission (2–8%)
paymentPlan,          — JSONB: [{milestone, percentage, date}]
brochureUrl, organizationId
```

**New table: `project_units`**
```
id, projectId, unitNumber, floor, type (1BR/2BR/studio/etc),
size (sqft), price (AED), status (available/reserved/sold),
oqoodNumber,          — OQOOD government registration number
buyerName, dealId, organizationId
```

### 10.6 WhatsApp Integration (Priority: HIGH IMPACT, LARGER BUILD)

WhatsApp is the **primary** communication channel for UAE real estate agents. Deals are closed, viewings are scheduled, and brochures are shared over WhatsApp. Currently the system only syncs email (IMAP).

**What's needed:**
- WhatsApp Business API integration (Meta official API or a BSP like Twilio / 360dialog)
- Store WhatsApp conversations per client in `crm_clients`
- ARIA auto-reply via WhatsApp (same logic as email auto-reply)
- Broadcast lists (send property updates to multiple leads simultaneously)
- Message templates (approved by Meta for business messaging)

**This is the single biggest real-world gap** but also requires Meta BSP setup, phone number verification, and template approval — significant external dependency. Flag as Phase 4.

---

## 11. DEPARTMENT DASHBOARD SPECIFICATIONS

*What each department coordinator/role should see on the dashboard home screen:*

### 11.1 Admin Dashboard
**Summary cards (top row):**
1. Total Active Leads (hot/warm/cold breakdown subtitle)
2. Active Deals Value (AED, weighted pipeline forecast)
3. Team Headcount (active members, by branch)
4. Monthly Revenue (commissions received this month, AED)

**Middle section:**
- Agents with expiring RERA cards / Emirates ID / Visa (⚠️ compliance alerts)
- Recent deal stage movements (last 5 deals updated)
- Upcoming meetings (next 48 hours)
- Pending leave requests (count + quick approve/reject)

**Bottom section:**
- ARIA/Amani chat widget
- Quick stats: tasks overdue, open complaints

---

### 11.2 Sales Department Dashboard
**Summary cards:**
1. My Active Leads (personal — leads assigned to me)
2. My Active Deals (total AED value in my deal pipeline)
3. Hot Leads (temperature = hot, assigned to me or my team)
4. Deals Closing Soon (stage = mou_signed / offer_accepted / deposit_collected)

**Middle section:**
- My pipeline kanban mini-view (last 5 deals and their current stage)
- Today's tasks (due today, assigned to me)
- Upcoming viewings / meetings (next 3)
- Recent client emails (unread, from IMAP sync)

**Bottom section:**
- ARIA/Amani chat widget
- Inventory quick search (search property by budget/area)

---

### 11.3 Finance Department Dashboard
**Summary cards:**
1. Revenue MTD (total commissions with status = received/paid, this month, AED)
2. Pending Commissions (expected + invoiced, AED)
3. VAT Liability MTD (5% of all commissions received this month, AED)
4. Expenses MTD (total expenses this month, AED)

**Middle section:**
- Commissions pipeline: table of deals with commission amounts and current status
- Recent expense entries (last 5)
- Deals with missing Form F or DLD Transfer Number (compliance flag)

**Bottom section:**
- ARIA/Amani chat widget
- Quick link: Add commission / Add expense

---

### 11.4 HR Department Dashboard
**Summary cards:**
1. Total Headcount (active users in org)
2. Pending Leave Requests (needs approval)
3. Open Complaints (anonymous reports, unresolved)
4. Compliance Alerts (agents with RERA/Emirates ID/Visa expiring in 60 days)

**Middle section:**
- Expiry table: Agent name | RERA card expiry | Emirates ID expiry | Visa expiry (color-coded: red = expired/this month, amber = next 60 days)
- Leave calendar: visual view of team leave this month
- Recent complaints (anonymized, show category + severity)

**Bottom section:**
- ARIA/Amani chat widget
- Quick link: View team / Add team member

---

### 11.5 Operations Department Dashboard
**Summary cards:**
1. Tasks Due Today (assigned to anyone in their team)
2. Overdue Tasks (past due date)
3. Meetings Today
4. Completed Tasks This Week

**Middle section:**
- Task list: today's tasks with assignee, priority, status
- Upcoming meetings (next 5)
- Team workload (simple: tasks count per person this week)

**Bottom section:**
- ARIA/Amani chat widget

---

### 11.6 Employee Dashboard (no department / base role)
**Summary cards:**
1. My Tasks Due Today
2. Upcoming Meetings (next 3 days)
3. Leave Balance (remaining annual leave days)
4. My Active Clients (leads assigned to me)

**Middle section:**
- Today's task list (my tasks only)
- Recent client emails
- Upcoming meetings

**Bottom section:**
- ARIA/Amani chat widget

---

## 12. BUILD PRIORITY ORDER

*Based on UAE regulatory analysis and operational impact:*

### Phase 3A — Immediate (already in progress)
- [x] Multi-branch org structure
- [x] Department-function nav routing
- [x] Route guards fixed for Coordinators
- [ ] **Department-specific dashboards** — different cards per dept function (highest visibility change, all data already exists in backend)

### Phase 3B — UAE Compliance (do next)
- [ ] **RERA compliance fields** on user profiles — card number, expiry dates
- [ ] **RERA expiry alerts** — dashboard card, notifications, ARIA awareness
- [ ] **RERA form fields on deals** — Form A, Form B, Form F, NOC, DLD transfer, Ejari
- [ ] **Lead source picklist** — replace free text with UAE-specific dropdown

### Phase 3C — Financial Accuracy
- [ ] **VAT on commissions** — add VAT amount field, gross/net split
- [ ] **Co-brokerage commission model** — split scenarios, co-broker fields
- [ ] **Finance dashboard** — revenue MTD, VAT liability, pending commissions

### Phase 3D — Inventory Expansion
- [ ] **Developer entity** — developer table, project table
- [ ] **Off-plan unit inventory** — unit tracker, payment plan, OQOOD numbers
- [ ] **EOI tracking** — expressions of interest for off-plan units

### Phase 4 — Communication & Intelligence
- [ ] **WhatsApp Business API** — client messaging, ARIA auto-reply via WhatsApp
- [ ] **Backend department-scoped data filtering** — coordinators only see their branch's data
- [ ] **Leave approval routing** — auto-route to HR department coordinator

---

## 13. THE INDUSTRY SYSTEM

Each branch has an `industry` field driving the deal pipeline stages:

| Industry | Deal Types | Commission Source |
|---|---|---|
| `real_estate` | Secondary Market, Off-Plan, Rental | 2% buyer + 2% seller / Developer 2–8% / 5% rent |
| `car_rental` | Rental | Client pays |
| `travel_tour` | Booking | Client pays |

The `INDUSTRY_CONFIG` object in `shared/schema.ts` defines all stages, labels, and colors.

---

## 14. FILE STRUCTURE REFERENCE

```
/
├── client/src/
│   ├── App.tsx                        ← Route definitions + ProtectedRoute config
│   ├── components/Layout/
│   │   ├── NewSidebar.tsx             ← THE sidebar (only one)
│   │   ├── NewAppLayout.tsx           ← Shell layout (sidebar + content)
│   │   └── AriaInput.tsx             ← ARIA/Amani chat input component
│   ├── contexts/
│   │   └── AuthContext.tsx            ← useAuth() — current user, role, org
│   ├── hooks/
│   │   ├── useApi.ts                  ← React Query wrapper for GET requests
│   │   └── useApiOptimized.ts         ← Optimized version with deduplication
│   └── pages/
│       ├── NewDashboard.tsx           ← Main dashboard (generic, needs dept awareness)
│       ├── Finance.tsx                ← Expenses + commissions
│       ├── Reports.tsx                ← CRM pipeline + performance
│       ├── Deals.tsx                  ← Industry-tabbed deal kanban
│       ├── Leads.tsx                  ← Lead pipeline
│       ├── CRM.tsx                    ← Client management
│       ├── Users.tsx                  ← Team directory
│       ├── Leave.tsx                  ← Leave requests
│       ├── AllComplaints.tsx          ← Anonymous complaints viewer
│       ├── Performance.tsx            ← Employee performance
│       ├── OrgStructureCanvas.tsx     ← Visual org chart
│       └── AriaKnowledgeBase.tsx      ← Inventory + AI knowledge
│
├── server/
│   ├── index.ts                       ← Server entry
│   ├── routes.ts                      ← ALL API routes (~13,000 lines)
│   ├── storage.ts                     ← Drizzle query layer
│   ├── aria360Service.ts              ← Core AI engine
│   ├── ariaAutoReplyService.ts        ← Email auto-reply scheduler
│   ├── imapService.ts                 ← IMAP inbox sync
│   ├── db-migrations.ts               ← Raw SQL migrations (run on startup)
│   └── automationEngine.ts           ← Cron task automation
│
├── shared/
│   └── schema.ts                      ← Drizzle tables + types + INDUSTRY_CONFIG
│
└── scraper/
    └── main.py                        ← Python FastAPI scraper (port 8099)
```

---

## 15. ADMIN CREDENTIALS (DEVELOPMENT)

```
Email:    admin@albaselrealestate.ae
Password: Admin@123
```

Single org, auto-seeded on first startup. No public registration.

---

*End of documentation — Phase 3 build reference, incorporating UAE DLD/RERA regulatory research.*
