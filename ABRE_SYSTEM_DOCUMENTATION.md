# ABRE — Full System Documentation
**Al Basel Real Estate Brokers — Internal Team Management Platform**
*Version: Phase 3 (Multi-Branch / Department-Based Access Control)*

---

## 1. WHAT ABRE IS

ABRE is a **private internal tool** — not a SaaS product — built exclusively for Al Basel Real Estate Brokers. It is a full-stack team management and CRM platform that handles:

- Client relationship management (CRM) and deal pipelines
- Lead research and qualification
- Team management (HR, leave, performance, complaints)
- Financial tracking (commissions, expenses)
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

### leads
Sales pipeline contacts. Key fields:
- `stage` — `new | contacted | no_answer | follow_up | qualified | not_interested`
- `temperature` — `hot | warm | cold`
- `industry` — which deal type they're pursuing (`real_estate | car_rental | travel_tour`)
- `source` — how the lead came in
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

### commissions
Linked to deals. Tracks `totalCommission`, `companyShare`, `agentShare`, `vatApplicable`, `referralShare`, `status` (expected → invoiced → paid).

### inventory / inventory_sources
Property listings. Each item has area, beds, price, property type, availability. Sources are real estate portal URLs (e.g. Bayut, Property Finder) scraped by the Python microservice.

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
| `finance` | Commissions, expenses, invoices | Clients (read), Deals (read), Finance, Reports (revenue) |
| `hr` | Team management, leave, performance | Team, Leave, Performance, Complaints, Org Structure |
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
| `/dashboard` | `NewDashboard.tsx` | Home screen. Tabs: home, tasks, leads, meetings, addons, games. Shows ARIA chat widget. Currently generic — NOT department-aware. |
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

### Pages that exist but are NOT in main nav (legacy/experimental):
`AdminDashboard.tsx`, `Analytics.tsx`, `BehaviorAnalytics.tsx`, `BranchManagement.tsx`, `Department.tsx`, `Gamification.tsx`, `GrowthTracker.tsx`, `ManagerEvaluation.tsx`, `OKRs.tsx`, `PeerFeedback.tsx`, `SilentPerformers.tsx`, `TaskPatterns.tsx`, `WellnessDashboard.tsx`, `Workload.tsx`, `Workboard.tsx`, `EmployeeSurveys.tsx`

---

## 7. BACKEND API — KEY ROUTE GROUPS

All routes authenticated via JWT (`authenticateToken` middleware). Token sent as `Authorization: Bearer <token>`.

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
  POST /api/users             ← creates team member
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
  GET  /api/anonymous-reports           ← requires Admin, Branch Manager, or HR dept coordinator
  POST /api/anonymous-reports           ← any authenticated user (anonymous submission)
  PUT  /api/anonymous-reports/:id

Inventory:
  GET  /api/inventory
  POST /api/inventory
  PUT  /api/inventory/:id
  DELETE /api/inventory/:id
  GET  /api/inventory-sources
  POST /api/inventory-sources

AI / ARIA:
  POST /api/aria360/chat                ← main ARIA conversation
  GET  /api/aria360/alerts              ← proactive alerts
  GET  /api/aria360/approvals           ← pending approvals
  GET  /api/aria360/complaints          ← complaint summary for ARIA
  POST /api/aria/send-email             ← AI-drafted email sending
  POST /api/lead-research/:id           ← deep lead research via Tavily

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

`server/aria360Service.ts` is the core intelligence engine. It handles:

**Intent Classification (AI-first):**
1. User sends a message via the chat widget on the dashboard
2. OpenAI classifies intent: `create_task | send_email | query_lead_info | query_email_history | schedule_meeting | get_complaints | generate_report | search_inventory | general_question | ...`
3. Keywords serve as fallback if OpenAI call fails

**Context injection:** Every ARIA conversation includes:
- User profile (name, role, department, bio, skills)
- Organization info
- Recent tasks (due soon, overdue)
- Upcoming meetings
- Recent leads (hot ones)
- Recent email threads
- Current active deals
- Team info (if manager/coordinator)

**Tool functions available to ARIA:**
- `create_task` — creates a task and assigns it
- `send_email` — drafts and sends an email to a client
- `schedule_meeting` — creates a meeting
- `get_complaints` — retrieves HR complaints (managers only)
- `query_lead_info` — looks up a lead's full profile + history
- `query_email_history` — summarizes email threads with a specific person
- `search_inventory` — finds matching properties from the inventory
- `generate_report` — produces pipeline/revenue summaries

### 8.2 Lead Research Engine

`server/routes.ts` → `/api/lead-research/:id`
`Python microservice` at port 8099

Process:
1. Gets lead's name, email, phone from CRM
2. Sends search queries to **Tavily API** (web search)
3. Scrapes top result pages with **BeautifulSoup** (Python)
4. Feeds scraped content to **GPT-4o-mini** for identity verification and structured extraction
5. Returns: verified identity, professional background, social profiles, news mentions

### 8.3 AI Property Matching

When a lead is qualified with budget/area/beds preferences, ARIA scores all inventory items:
- Budget fit (is listing price within range)
- Area match (preferred neighborhoods)
- Bed count match
- Property type match
- Finance type match

Produces a ranked list with scores 0–100. Used by ARIA when composing outreach emails.

### 8.4 Email Intelligence (ARIA Auto-Reply)

When enabled, ARIA monitors inbound emails (synced via IMAP every 5 min):
1. Checks if any inbound email has been unanswered for X minutes (configurable)
2. Gathers full context: CRM profile, deal history, email thread, workboard research, matched properties
3. Sends GPT-4o-mini generated reply via Mailgun
4. Detects intent changes (new preferences, sentiment, specific requests) and updates lead qualification

### 8.5 Email Drafting

When a user asks Amani to "send an email to [client]", ARIA:
1. Resolves the client name against CRM + email history
2. Pulls their deal/lead context
3. Matches suitable properties from inventory
4. Generates a personalized email draft
5. Sends via Mailgun with proper In-Reply-To/References headers for threading

---

## 9. CURRENT DEPARTMENT ACCESS CONTROL STATE

### Route Protection (ProtectedRoute in App.tsx)
Most routes use `<ProtectedRoute>` with no `allowedRoles` = any authenticated user.
Some routes have role restrictions:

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

### Backend API Access Control
The API independently enforces access:
- `/api/anonymous-reports` GET — checks if user is Admin/Branch Manager OR their department `functions` includes `hr`
- `/api/aria360/complaints` GET — checks role includes Coordinator or above
- Most other routes: authenticated only, organization-scoped (users only see their org's data)

### Known Gap (To Be Resolved)
The frontend sidebar controls what coordinators SEE in the nav, but the backend doesn't yet enforce department-function-based filtering for all routes. For example, a Sales coordinator can currently navigate directly to `/finance` via URL even though it's not in their sidebar. The ProtectedRoute only checks `role`, not `dept.functions`. **This is acceptable for now** (internal tool, trusted employees) but is flagged for Phase 4 hardening.

---

## 10. WHAT IS BUILT VS WHAT IS MISSING

### ✅ Fully Built
- Multi-branch organizational structure with visual org chart canvas
- Department system with function-based nav routing
- Full CRM (clients, email history, email composer)
- Lead pipeline with industry tabs and AI qualification
- Deal pipeline with 3 industry types and strict stage progression
- Commission tracking (expected → invoiced → paid)
- Expense tracking with categories
- Task management (assign, subtasks, attachments, due dates)
- Calendar / meetings (ICS, Google Calendar sync, timezones)
- Leave management (request + approval workflow)
- Anonymous complaints system
- IMAP email sync (inbox + spam) with threading
- AI auto-reply system (ARIA)
- Property inventory with AI matching
- Lead research (Tavily + Python scraper)
- Team directory with branch/department filters
- Performance tracking page
- Reports page (CRM pipeline + team performance)

### 🔧 Partially Built / Needs Improvement
- **Dashboard** — exists but is generic; does not adapt to user's department function. Same dashboard for Admin, Finance coordinator, HR coordinator, and Sales agent. All users see ARIA chat, tabs for tasks/leads/meetings, and addon integrations.
- **Finance page** — solid for expense/commission tracking but lacks a revenue summary view (total commissions received this month, pending invoices, deal values in pipeline).
- **Reports page** — has a "Performance" tab (task analytics) and "CRM Pipeline" tab. Finance coordinators don't need the Performance tab; they need a Revenue report tab.
- **Org Structure** — newly built for multi-branch; HQ-level departments exist but cross-branch coordinator data visibility is not yet implemented.

### ❌ Not Yet Built (Planned for Phase 3/4)
- **Department-specific dashboards** — Finance sees revenue/commission summary cards; HR sees team health cards (leave pending, complaints open, headcount); Sales sees pipeline + hot leads; Operations sees workload + task completion rate.
- **Role-aware Reports** — Finance coordinators see Revenue Report (commissions, deal values), not employee performance analytics.
- **Department-scoped data filtering** — HR coordinator should only see leave/complaints for their branch; Finance coordinator should see deals/commissions for their branch.
- **Performance review workflow** — manager evaluates employee, employee self-evaluates, HR sees aggregate.
- **Leave approval routing** — currently any manager can approve; should route to the coordinator of the HR department.

---

## 11. THE INDUSTRY SYSTEM

Each branch has an `industry` field. When a lead or deal is created, it is tagged with an industry. This drives the deal pipeline:

| Industry | Deal Type | Stage Flow |
|---|---|---|
| `real_estate` | Secondary Market | offer_made → ... → commission_received |
| `real_estate` | Off-Plan | unit_reserved → ... → commission_paid |
| `real_estate` | Rental | viewing_scheduled → ... → commission_received |
| `car_rental` | Rental | inquiry → quote_sent → booking_confirmed → vehicle_delivered → returned → payment_received |
| `travel_tour` | Booking | inquiry → itinerary_sent → booking_confirmed → deposit_paid → travel_completed → feedback |

The `INDUSTRY_CONFIG` object in `shared/schema.ts` defines all stages, labels, and colors for each industry/deal type combination.

---

## 12. WHAT CLAUDE CODE NEEDS TO RESEARCH AND DEFINE

Given the above, these are the open design questions for each department:

### A. Finance Department Interface
- What exactly should the Finance coordinator see on their **Dashboard**? (Revenue summary? Commission pipeline? Expense burn?)
- The current Finance page (expenses + commissions) — is that sufficient or do they need invoice generation, payment reconciliation?
- Should Finance have read-only access to Deals or full edit access?
- Should Finance be able to see which agent is responsible for which deal's commission?

### B. HR Department Interface
- What should the HR coordinator's **Dashboard** show? (Headcount, leave balance overview, pending requests, open complaints?)
- Should HR see full employee profiles including salary (if we add that)?
- Leave approval flow — should requests auto-route to HR department coordinator?
- Should Performance reviews be triggered by HR or by the direct manager?

### C. Sales Department Interface
- Should Sales coordinators see a **personal** pipeline (their own leads/deals) or a **team** pipeline (everyone in their department)?
- Should they see commission data for their deals?
- Inventory — should they be able to add/edit listings or just browse?

### D. Operations Department Interface
- What does Operations do in the context of a real estate brokerage? (Admin tasks? Document management? Office coordination?)
- Should they have a workload/capacity view across the team?

### E. Universal Dashboard
- Should the dashboard home card layout change per department?
- Should the ARIA (Amani) AI assistant be available to all users or only certain roles?

---

## 13. FILE STRUCTURE REFERENCE

```
/
├── client/src/
│   ├── App.tsx                        ← Route definitions + ProtectedRoute config
│   ├── components/Layout/
│   │   ├── NewSidebar.tsx             ← THE sidebar (only one, others deleted)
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
│   ├── index.ts                       ← Server entry, starts everything
│   ├── routes.ts                      ← ALL API routes (~13,000 lines)
│   ├── leadRoutes.ts                  ← Lead-specific routes
│   ├── storage.ts                     ← Database access layer (Drizzle queries)
│   ├── aria360Service.ts              ← Core AI engine (~15,000 lines)
│   ├── ariaAutoReplyService.ts        ← Email auto-reply scheduler
│   ├── imapService.ts                 ← IMAP inbox sync
│   ├── aiService.ts                   ← Secondary AI utilities
│   ├── db-migrations.ts               ← Raw SQL migrations (run on startup)
│   └── automationEngine.ts           ← Cron scheduler for task automation
│
├── shared/
│   └── schema.ts                      ← Drizzle table definitions + TypeScript types
│                                         INDUSTRY_CONFIG, DEPT_FUNCTIONS, STAGE_PROBABILITY
│
└── scraper/
    └── main.py                        ← Python FastAPI scraper microservice
```

---

## 14. ADMIN CREDENTIALS (DEVELOPMENT)

```
Email:    admin@albaselrealestate.ae
Password: Admin@123
```

The admin account and the "ABRE" / "Al Basel Real Estate Brokers" organization are auto-seeded on first startup. There is no registration flow for new organizations — this is intentional (single-org internal tool).

---

*End of documentation. Generated May 2026 for Phase 3 handoff.*
