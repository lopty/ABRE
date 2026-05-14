# ABRE — Full System Documentation
**Al Basel Real Estate Brokers — Internal Team Management Platform**
*Version: Phase 3 (Multi-Branch / Department-Based Access Control)*
*Last updated: May 2026 — incorporates full UAE regulatory + vertical research*

---

## 1. WHAT ABRE IS

ABRE is a **private internal tool** — not a SaaS product — built exclusively for Al Basel Real Estate Brokers. It is a full-stack team management and CRM platform covering four business verticals under one group:

| Division | Industry Key | What they do |
|---|---|---|
| **Real Estate** | `real_estate` | Secondary market sales, off-plan sales, rentals |
| **Car Rental** | `car_rental` | Fleet-based vehicle rental (daily, weekly, monthly) |
| **Travel & Tours** | `travel_tour` | Visa services, holiday packages, UAE inbound tours |
| **Holding / Consultancy** | `holding` | Group HQ, consolidated P&L, business setup / PRO services |

**The core competitive advantage:** One unified CRM. A client who rents a car is a relocation lead. A property buyer from abroad needs a UAE visa. A travel client on a property tour needs a car. The system tracks every touchpoint across all four divisions under the same client record.

**There are no subscriptions, no public users, no public-facing features.** All subscription checks are stubbed to return "enterprise active."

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

**Key libraries:** `drizzle-orm`, `@tanstack/react-query`, `@phosphor-icons/react`, `lucide-react`, `date-fns-tz`, `react-hot-toast`

---

## 3. DATABASE SCHEMA (KEY TABLES — CURRENT STATE)

### organizations
Single record. Branding, email signature, AI settings, business hours.

### branches
Each branch represents a division or office. Key fields:
- `name` — e.g. "Dubai Marina Branch", "Car Rental Division"
- `industry` — `real_estate | car_rental | travel_tour | holding | general`
- `parentId` — supports nested hierarchies (e.g. a sub-branch under Holding)
- `workSchedule` — per-day working hours JSON

### departments
Divisions within a branch. Key fields:
- `name` — e.g. "Sales Team", "Finance", "Human Resources"
- `functions` — TEXT ARRAY: `sales | finance | hr | operations`
- `coordinatorIds` — TEXT ARRAY of user IDs
- `branchId` — NULL = company-wide HQ department
- `organizationId`

### users
All team members:
- `role` — `Admin | Organization Owner | Branch Manager | Finance Manager | HR Manager | Coordinator | Employee | Intern`
- `branchId`, `departmentId`, `jobTitle`
- `bio`, `skills`, `hobbies` — ARIA context
- `timezone` — default: Asia/Dubai
- IMAP fields for email sync
- **⚠️ MISSING:** `reraCardNumber`, `reraCardExpiry`, `emiratesId`, `emiratesIdExpiry`, `visaExpiry`

### leads
Sales pipeline contacts:
- `stage` — `new | contacted | no_answer | follow_up | qualified | not_interested`
- `temperature` — `hot | warm | cold`
- `industry` — which division the lead is for
- `source` — **⚠️ free text currently, needs UAE picklist** (see Section 10.4)
- `budget`, `intent`, `area`, `lifestyle` — AI-extracted qualification fields

### deals
Active business deals. Three types with distinct stage flows:

**Real Estate — Secondary Market:**
`offer_made → negotiation → offer_accepted → contract_a_signed → mou_signed → deposit_collected → dld_transfer → commission_received`

**Real Estate — Off-Plan:**
`unit_reserved → booking_form_signed → oqood_issued → spa_signed → installment_tracking → handover → commission_paid`

**Real Estate — Rental:**
`viewing_scheduled → offer_submitted → offer_accepted → tenancy_contract_signed → commission_received`

**⚠️ MISSING:** RERA form fields, NOC, DLD transfer, Ejari, co-brokerage (see Section 10.3)

**Car Rental / Travel / Consultancy deals** currently use the same `deals` table with generic fields — this is the wrong data model (see Sections 12, 13, 14 for correct models).

### commissions
- `totalCommission`, `companyShare`, `agentShare`, `vatApplicable`, `referralShare`, `status`
- **⚠️ MISSING:** `vatAmount`, `grossCommission`, `netToCompany`, `commissionType`, `isCoBrokerage`, co-broker fields (see Section 10.2)

### inventory / inventory_sources
Property listings with area, beds, price, type. Scraped from portals via Python microservice.
**⚠️ MISSING:** Off-plan project entity (developer, project, unit, payment plan, OQOOD)

### crm_clients
Unified client records across all divisions. Email history via IMAP. **This is the strategic core of ABRE.**

### tasks, meetings, time_off_requests, anonymous_reports, email_messages
Standard operational tables — well built.

---

## 4. ORGANIZATIONAL HIERARCHY

```
Al Basel Real Estate Brokers (Organization)
│
├── Holding & Consultancy Division   [industry: holding]   ← Group HQ
│   ├── Dept: Group Finance          [functions: finance]
│   └── Dept: Group HR               [functions: hr]
│
├── Real Estate Branch               [industry: real_estate]
│   ├── Dept: Sales                  [functions: sales]
│   ├── Dept: Finance                [functions: finance]
│   └── Dept: HR / Admin             [functions: hr, operations]
│
├── Car Rental Branch                [industry: car_rental]
│   ├── Dept: Fleet Operations       [functions: operations]
│   └── Dept: Sales / Bookings       [functions: sales]
│
└── Travel & Tours Branch            [industry: travel_tour]
    ├── Dept: Sales                  [functions: sales]
    └── Dept: Operations / Visa      [functions: operations]
```

### Role Hierarchy
| Role | Scope |
|---|---|
| **Admin / Organization Owner** | Everything across all branches |
| **Branch Manager** | Their branch + all departments within |
| **Finance Manager** | Finance across all branches |
| **HR Manager** | People pillar across all branches |
| **Coordinator** | Their department only (nav driven by dept functions) |
| **Employee / Intern** | Personal scope — own tasks, clients, leave |

### Department Function → Access
| Function | Responsibility | Key Pages |
|---|---|---|
| `sales` | CRM, leads, deals, inventory | Clients, Leads, Deals, Inventory, Reports |
| `finance` | Commissions, expenses, VAT, invoices | Clients(r/o), Deals(r/o), Finance, Reports |
| `hr` | Team, leave, RERA compliance, complaints | Team, Leave, Performance, Complaints, Org |
| `operations` | Tasks, calendar, booking operations | Tasks, Calendar, Workboard |

**Universal baseline (all roles):** Dashboard, Clients, Tasks, Calendar, Inventory, Leave

---

## 5. NAVIGATION SYSTEM

Single sidebar: `client/src/components/Layout/NewSidebar.tsx`

**Role-based nav** (Admin, Branch Manager, Finance Manager, HR Manager) — hard-coded nav arrays.

**Dept-function nav** (Coordinator) — reads `user.departmentId` → fetches dept `functions` → calls `navForDeptFunctions(fns)`.

**Employee/Intern nav** — static `EMPLOYEE_NAV` baseline.

Current nav per function:
- **Sales:** Dashboard → Customers (Clients+Leads+Deals) → Work (Tasks+Calendar) → Finance → Inventory
- **Finance:** Dashboard → Customers (Clients+Deals) → Work → Finance (Finance+Reports) → Inventory
- **HR:** Dashboard → Clients → Work → People (Team+Leave+Performance+Complaints) → Org Structure → Inventory
- **Operations:** Dashboard → Clients → Work (Tasks+Calendar) → Inventory

---

## 6. FRONTEND PAGES (CURRENT)

| Route | File | What it does | Status |
|---|---|---|---|
| `/dashboard` | `NewDashboard.tsx` | Home tabs: tasks, leads, meetings, ARIA chat | ⚠️ Generic — not dept-aware |
| `/crm` | `CRM.tsx` | Client management, email history | ✅ |
| `/leads` | `Leads.tsx` | Lead pipeline, industry tabs | ✅ |
| `/deals` | `Deals.tsx` | Deal kanban, 3 industry types | ✅ |
| `/tasks` | `Tasks.tsx` | Task management, subtasks, attachments | ✅ |
| `/calendar` | `CalendarWorkspace.tsx` | Meeting calendar, ICS, Google/Outlook sync | ✅ |
| `/finance` | `Finance.tsx` | Expenses + commissions | ✅ |
| `/reports` | `Reports.tsx` | Performance + CRM pipeline tabs | ⚠️ Finance needs revenue-only view |
| `/analytics` | `Analytics.tsx` | Task analytics, anomaly detection | ✅ Admin/Manager |
| `/performance` | `Performance.tsx` | Employee evaluations | ✅ |
| `/users` | `Users.tsx` | Team directory | ✅ |
| `/leave` | `Leave.tsx` | Leave requests + approval | ✅ |
| `/all-complaints` | `AllComplaints.tsx` | Anonymous complaints viewer | ✅ HR/Admin |
| `/organization` | `OrgStructureCanvas.tsx` | Visual org chart | ✅ |
| `/organization-settings` | `OrganizationSettings.tsx` | Branding + AI settings | ✅ Admin |
| `/aria-knowledge` | `AriaKnowledgeBase.tsx` | Inventory + AI knowledge base | ✅ Universal |
| `/profile` | `Profile.tsx` | Profile, IMAP, integrations | ✅ |

---

## 7. BACKEND API — KEY ROUTE GROUPS

All routes: JWT authenticated, org-scoped.

```
Auth:          POST /api/auth/login|register|forgot-password|reset-password
Organization:  GET/PUT /api/organization, /api/branches, /api/departments
Users/Team:    GET/POST/PUT /api/users, /api/profile
CRM:           GET/POST/PUT /api/crm/clients/:id, GET /api/crm/stats
Leads:         GET/POST/PUT/DELETE /api/leads
Deals:         GET/POST/PUT /api/deals
Commissions:   GET/POST/PUT /api/commissions
Finance:       GET/POST/PUT/DELETE /api/expenses
Tasks:         GET/POST/PUT/DELETE /api/tasks, /api/subtasks
Meetings:      GET/POST/PUT /api/meetings
Leave:         GET/POST /api/time-off-requests, PUT /:id/status
Complaints:    GET/POST/PUT /api/anonymous-reports
Inventory:     GET/POST/PUT/DELETE /api/inventory, /api/inventory-sources
AI/ARIA:       POST /api/aria360/chat, POST /api/aria/send-email
               POST /api/lead-research/:id
Reports:       GET /api/reports/pipeline, /api/crm/stats
```

---

## 8. AI SYSTEM — HOW IT WORKS

**Amani** (UI name) / **ARIA** (system name) — powered by OpenAI GPT-4o-mini.

### 8.1 ARIA 360 — Virtual Manager
Core engine: `server/aria360Service.ts`

**Intent Classification:**
1. User sends message in chat widget
2. OpenAI classifies: `create_task | send_email | query_lead_info | query_email_history | schedule_meeting | search_inventory | generate_report | general_question | ...`
3. Keyword fallback if OpenAI fails

**Context injected per conversation:**
User profile (role, dept, bio, skills) + org info + recent tasks + upcoming meetings + hot leads + email threads + active deals + team info

**Tool functions:**
`create_task`, `send_email`, `schedule_meeting`, `get_complaints`, `query_lead_info`, `query_email_history`, `search_inventory`, `generate_report`

### 8.2 Lead Research Engine
`/api/lead-research/:id` → Python scraper (port 8099) → Tavily search → BeautifulSoup scrape → GPT-4o-mini identity verification → structured profile output

### 8.3 AI Property Matching
Scores inventory against lead's budget/area/beds preferences (0–100). Used by ARIA in email drafting.

### 8.4 Email Auto-Reply (ARIA)
Monitors IMAP every 5 min. Unanswered emails past threshold → GPT-4o-mini reply using full client context + matched properties. Detects preference changes, updates lead qualification.

---

## 9. CURRENT ROUTE PROTECTION

| Route | Allowed Roles |
|---|---|
| `/finance` | Admin, Manager, Branch Manager, Finance Manager, Coordinator |
| `/reports` | Admin, Manager, Branch Manager, Coordinator, Finance Manager |
| `/organization` | Admin, Organization Owner, Branch Manager, Manager, Coordinator |
| `/users` | Admin, Manager, Branch Manager, Coordinator, HR Manager |
| `/all-complaints` | Admin, Branch Manager, Coordinator, Organization Owner, HR Manager |
| `/aria-knowledge` | All authenticated users |
| All others | All authenticated users |

**Known gap:** ProtectedRoute checks `role` only, not `dept.functions`. Acceptable for now (internal trusted staff). Phase 4: backend dept-function scoping.

---

## 10. REAL ESTATE DIVISION — UAE REGULATORY GAPS

### 10.1 RERA Agent Compliance (CRITICAL)
Every Dubai agent must hold a valid RERA broker card (DLD-issued). If expired at time of deal closure, commission is legally unenforceable.

**Fields to add to `users` table:**
```
reraCardNumber       TEXT        — DLD broker card ID
reraCardExpiry       DATE        — annual renewal deadline
emiratesId           TEXT        — Emirates ID number
emiratesIdExpiry     DATE        — Emirates ID expiry
visaExpiry           DATE        — UAE residency visa expiry
```
**Alert system:** Dashboard card for HR coordinators. 60/30/7-day reminders. ARIA awareness.

### 10.2 Commission VAT + Co-Brokerage (HIGH)
UAE commissions subject to 5% VAT. Common structure: buyer pays 2% to buyer's agent, seller pays 2% to listing agent.

**Fields to add to `commissions` table:**
```
vatAmount            DECIMAL     — 5% VAT in AED
grossCommission      DECIMAL     — pre-VAT total
netToCompany         DECIMAL     — after VAT + splits
commissionType       TEXT        — listing_agent | buyers_agent | co_brokerage | developer_deal | rental
isCoBrokerage        BOOLEAN
coBrokerAgency       TEXT
coBrokerAgentName    TEXT
coBrokerPct          DECIMAL     — their split %
developerName        TEXT        — for off-plan
```

### 10.3 RERA Legal Forms on Deals (HIGH)
| Form | What it is | Legally binding at |
|---|---|---|
| **Form A** | Seller's listing agreement | Before marketing |
| **Form B** | Buyer's representation agreement | Before showing property |
| **Form F** | MOU — commission obligation triggers here | Offer accepted |
| **NOC** | Developer's no-objection for transfer | Before DLD |
| **DLD Transfer** | Title deed transfer reference | Deal completion |
| **Ejari** | Tenancy registration | Rental only, mandatory |

**Fields to add to `deals` table:**
```
formANumber, formADate
formBNumber, formBDate
formFNumber, formFDate
nocStatus            TEXT        — not_required | pending | received
nocDate              DATE
dldTransferNumber    TEXT
dldTransferDate      DATE
ejariNumber          TEXT        — rental only
ejariDate            DATE
```

### 10.4 Lead Source Picklist (MEDIUM)
Replace free-text `source` with controlled dropdown:
`bayut | property_finder | dubizzle | instagram | facebook | whatsapp | walk_in | referral | developer | existing_client | phone_call | email | tiktok | google_ads | other`

### 10.5 Off-Plan Project Entity (MEDIUM)
Needs separate tables from resale inventory:

**`developers` table:** `id, name, country, website, contactEmail`

**`projects` table:** `id, developerId, name, location, area, completionDate, totalUnits, availableUnits, priceFrom, priceTo, commissionPct (2–8%), paymentPlan (JSONB milestones), brochureUrl`

**`project_units` table:** `id, projectId, unitNumber, floor, type, sizesqft, priceAed, status (available/reserved/sold), oqoodNumber, buyerName, dealId`

---

## 11. REAL ESTATE — DEPARTMENT DASHBOARDS

### Sales Dashboard
**Cards:** My Active Leads | My Deal Pipeline Value (AED) | Hot Leads Count | Deals Closing Soon
**Body:** Pipeline mini-kanban (last 5 deals) | Today's tasks | Upcoming viewings/meetings | Unread client emails
**Bottom:** ARIA chat | Inventory quick search

### Finance Dashboard
**Cards:** Revenue MTD (commissions received, AED) | Pending Commissions (AED) | VAT Liability MTD (AED) | Expenses MTD (AED)
**Body:** Commission pipeline table (deal + agent + amount + status) | Recent expenses | Deals missing Form F or DLD number ⚠️
**Bottom:** ARIA chat | Quick: Add commission / Add expense

### HR Dashboard
**Cards:** Total Headcount | Pending Leave Requests | Open Complaints | Compliance Alerts (expiring RERA/ID/Visa)
**Body:** Expiry table (Agent | RERA expiry | Emirates ID expiry | Visa expiry) — color-coded red/amber | Leave calendar | Recent complaints (anonymized)
**Bottom:** ARIA chat | Quick: View team / Add member

### Operations Dashboard
**Cards:** Tasks Due Today | Overdue Tasks | Meetings Today | Completed This Week
**Body:** Today's task list with assignee + priority | Upcoming meetings (next 5) | Team workload summary
**Bottom:** ARIA chat

### Employee Dashboard
**Cards:** My Tasks Due Today | Upcoming Meetings (3 days) | Leave Balance | My Active Clients
**Body:** Today's task list | Recent client emails | Next meeting
**Bottom:** ARIA chat

---

## 12. CAR RENTAL DIVISION — FULL SPECIFICATION

### 12.1 What's Different
Car rental is **fleet-based, not listing-based**. A deal ties a specific customer to a specific vehicle for a date range. Availability is real-time. The current deals table is the wrong model.

### 12.2 New Data Model

**`vehicles` table (replaces inventory for car rental):**
```
id, branchId, organizationId
make                 TEXT        — Toyota, Nissan, etc.
model                TEXT        — Camry, Patrol, etc.
year                 INTEGER
color                TEXT
plateNumber          TEXT        — UAE plate, unique per vehicle
chassisNumber        TEXT        — VIN
engineNumber         TEXT
category             TEXT        — economy | standard | suv | luxury | van
dailyRate            DECIMAL     — AED per day
weeklyRate           DECIMAL     — AED per 7 days
monthlyRate          DECIMAL     — AED per 30 days
status               TEXT        — available | rented | maintenance | reserved
mulkiyaNumber        TEXT        — UAE vehicle registration card number
mulkiyaExpiry        DATE        — annual renewal
insuranceProvider    TEXT
insurancePolicyNo    TEXT
insuranceExpiry      DATE
lastServiceDate      DATE
nextServiceDate      DATE
odometerKm           INTEGER     — current odometer reading
notes                TEXT
createdAt, updatedAt
```

**`car_bookings` table (replaces deals for car rental):**
```
id, branchId, organizationId
crmClientId          UUID        — links to unified CRM client
vehicleId            UUID        — specific vehicle reserved
assignedAgentId      UUID        — who took the booking

bookingReference     TEXT        — unique booking code
status               TEXT        — inquiry | confirmed | active | returned | cancelled | no_show

startDate            DATE
endDate              DATE
actualReturnDate     DATE        — may differ from endDate
pickupLocation       TEXT
dropoffLocation      TEXT
purpose              TEXT        — tourism | long_term | corporate | replacement

dailyRateApplied     DECIMAL     — rate locked at booking time
totalDays            INTEGER
baseAmount           DECIMAL     — AED (days × rate)
depositAmount        DECIMAL     — security deposit collected
depositReturned      BOOLEAN
depositReturnDate    DATE

-- UAE-specific charges
salikCharges         DECIMAL     — Salik toll accumulated during rental
trafficFines         DECIMAL     — traffic fines issued during rental period
fuelChargeAed        DECIMAL     — if returned below agreed fuel level
additionalKmCharge   DECIMAL     — if mileage limit exceeded
damageCharge         DECIMAL     — assessed at return

totalAmount          DECIMAL     — final total including all charges
vatAmount            DECIMAL     — 5% VAT
paidAmount           DECIMAL
paymentMethod        TEXT        — cash | card | transfer | corporate

-- Vehicle condition at handover
pickupConditionNotes TEXT
returnConditionNotes TEXT
pickupOdometerKm     INTEGER
returnOdometerKm     INTEGER
pickupPhotosJson     JSONB       — array of photo URLs
returnPhotosJson     JSONB

-- Document tracking (UAE mandatory)
drivingLicenceNo     TEXT        — customer's UAE or international licence
drivingLicenceExpiry DATE
passportNumber       TEXT        — for tourists
emiratesIdNumber     TEXT        — for residents

source               TEXT        — walk_in | website | whatsapp | phone | corporate | referral
notes                TEXT
createdAt, updatedAt, createdByUserId
```

**`vehicle_traffic_fines` table:**
```
id, vehicleId, bookingId, organizationId
fineReference        TEXT        — RTA/police fine reference number
fineDate             DATE
fineAmount           DECIMAL
fineReason           TEXT        — speeding | parking | red_light | etc.
status               TEXT        — pending_assignment | assigned_to_client | paid | disputed
assignedToClientId   UUID        — the renter at time of fine
paidDate             DATE
notes                TEXT
```

**`vehicle_maintenance_log` table:**
```
id, vehicleId, organizationId
type                 TEXT        — service | repair | tyre | inspection | mulkiya_renewal | insurance_renewal
date                 DATE
odometerKm           INTEGER
cost                 DECIMAL
serviceProvider      TEXT
description          TEXT
nextServiceKm        INTEGER
nextServiceDate      DATE
```

### 12.3 Car Rental Deal Pipeline
```
inquiry → quote_sent → confirmed → active (keys handed over) → returned → completed
```
With parallel states: `cancelled`, `no_show`, `overdue_return`

### 12.4 Car Rental Dashboard (Operations/Sales Coordinator)
**Cards:** Fleet Available Now | Active Rentals | Returning Today | Revenue MTD (AED)
**Body:**
- Fleet status board: visual grid of all vehicles (green=available, amber=returning today, red=rented, grey=maintenance)
- Bookings timeline: today's pickups + returns
- Overdue returns (vehicle not returned on time) — highlighted red
- Upcoming Mulkiya/insurance expiry alerts
**Bottom:** ARIA chat | Quick: New booking / Check availability

### 12.5 UAE-Specific Car Rental Compliance
- **Mulkiya (registration card):** Must be renewed annually. Alert 30 days before expiry.
- **Insurance:** Must be valid throughout rental period. Alert 30 days before vehicle insurance expiry.
- **Salik:** Dubai's road toll system. Charges accumulate per trip through toll gates. Must be assigned to the active booking and reconciled at return.
- **Traffic fines:** Linked to plate number + date. System should support assigning fines to the renter who had the vehicle at time of fine.
- **Minimum driver age:** 21 (standard), 25 (luxury) — validate at booking.

---

## 13. TRAVEL & TOURS DIVISION — FULL SPECIFICATION

### 13.1 What's Different
Travel has three completely different deal types that need separate pipelines. The critical missing piece is **supplier cost vs selling price** — a travel agency buys at wholesale and sells at markup. Without both numbers, there's no margin visibility.

### 13.2 Three Deal Types

**Type A — Visa Services (document-driven):**
The outcome is a visa approval number (ICA approval, UAE visa, etc.). No flights/hotels involved.
```
inquiry → documents_collected → application_submitted → processing → approved | rejected
```

**Type B — Holiday Packages (component-based):**
The most complex type. A package is built from components (flights, hotels, transfers, activities) each with a supplier cost and a selling price. Margin = sum(selling) - sum(cost).
```
inquiry → itinerary_sent → deposit_paid → booking_confirmed → balance_due → travel_completed → feedback
```

**Type C — Inbound UAE Tours (high-volume, same-day):**
Simple, fast bookings. Client arriving in Dubai needs city tour, desert safari, dhow cruise, etc. Often same-day.
```
inquiry → confirmed → completed → reviewed
```

### 13.3 New Data Model

**`travel_bookings` table:**
```
id, branchId, organizationId
crmClientId          UUID        — unified CRM client
assignedAgentId      UUID
bookingReference     TEXT

bookingType          TEXT        — visa_service | holiday_package | inbound_tour

status               TEXT        — (varies by type, see pipelines above)
travelDateFrom       DATE
travelDateTo         DATE
adultsCount          INTEGER
childrenCount        INTEGER
infantsCount         INTEGER

-- Financials
totalSellingPrice    DECIMAL     — what client pays (AED)
totalCostPrice       DECIMAL     — what agency paid suppliers (AED)
grossMargin          DECIMAL     — sellingPrice - costPrice
vatAmount            DECIMAL     — 5% on service fee component
depositPaid          DECIMAL
balanceDue           DECIMAL
paymentStatus        TEXT        — unpaid | partial | paid

source               TEXT        — walk_in | whatsapp | instagram | referral | corporate | hotel | etc.
notes                TEXT
specialRequests      TEXT
createdAt, updatedAt, createdByUserId
```

**`booking_components` table (for holiday packages):**
```
id, bookingId, organizationId
componentType        TEXT        — flight | hotel | transfer | tour | visa | insurance | other
description          TEXT        — e.g. "Emirates EK001 DXB-LHR 12 Jun", "Marriott Dubai 3 nights"
supplierId           UUID
supplierReference    TEXT        — supplier's booking reference
supplierCostAed      DECIMAL     — what we paid the supplier
sellingPriceAed      DECIMAL     — what we charge the client
marginAed            DECIMAL     — computed: selling - cost
checkInDate          DATE
checkOutDate         DATE
status               TEXT        — pending | confirmed | cancelled | amended
confirmationNumber   TEXT        — supplier's confirmation number
notes                TEXT
```

**`suppliers` table:**
```
id, organizationId
name                 TEXT        — hotel name, airline, tour operator
category             TEXT        — hotel | airline | transfer | tour_operator | insurance | visa_agent
contactName          TEXT
contactEmail         TEXT
contactPhone         TEXT
website              TEXT
defaultPaymentTerms  TEXT
notes                TEXT
```

**`visa_applications` table (for Type A bookings):**
```
id, bookingId, organizationId, crmClientId
visaType             TEXT        — tourist | transit | work | student | family
destinationCountry   TEXT
passportNumber       TEXT
passportExpiry       DATE
applicationDate      DATE
submittedDate        DATE
expectedDecisionDate DATE
status               TEXT        — collecting_docs | submitted | processing | approved | rejected | cancelled
icaApplicationNumber TEXT        — UAE ICA reference (for UAE visas)
visaNumber           TEXT        — issued visa number
visaExpiry           DATE
documentsJson        JSONB       — list of required/received docs
rejectionReason      TEXT
notes                TEXT
```

### 13.4 Travel Dashboard (Sales Coordinator)
**Cards:** Active Bookings | Revenue MTD (AED) | Gross Margin MTD (AED) | Pending Visa Applications
**Body:**
- Upcoming departures (next 7 days) — client name, destination, type, pax count
- Pending supplier confirmations (bookings awaiting confirmation from suppliers)
- Visa applications in processing — days elapsed + expected decision date
- Low-margin alerts (packages where margin < threshold)
**Bottom:** ARIA chat | Quick: New booking / New visa application

---

## 14. HOLDING & CONSULTANCY DIVISION — FULL SPECIFICATION

### 14.1 Two Functions in One Division

**Internal — Group HQ:**
The holding company sees consolidated performance across all three operating divisions. Finance, HR, and compliance roll up here.
- Consolidated P&L view (revenue + expenses + VAT across real estate, car rental, travel)
- Group headcount and org structure
- RERA compliance across all agents
- Cross-division client intelligence (a client who appears in multiple divisions)

**External — Business Setup / PRO Services:**
A natural UAE adjacency to real estate brokerage. Clients buying property from abroad often need:
- UAE company formation
- Trade licence applications and renewals
- Emirate-specific free zone registration
- PRO services (document attestation, ministry submissions, typist services)
- Residency visa processing for corporate clients

### 14.2 Consultancy Deal Pipeline

**Company Formation:**
```
inquiry → proposal_sent → engagement_signed → documents_collected → licence_applied → approved → delivered
```

**Trade Licence Renewal:**
```
inquiry → documents_collected → submitted → processed → delivered
```

**PRO Service (document processing):**
```
inquiry → confirmed → documents_received → submitted → completed
```

**Residency Visa (corporate):**
```
inquiry → documents_collected → medical_fitness → emirates_id_apply → visa_stamped → delivered
```

### 14.3 New Data Model

**`consultancy_engagements` table:**
```
id, branchId, organizationId
crmClientId          UUID
assignedAgentId      UUID
engagementReference  TEXT

serviceType          TEXT        — company_formation | licence_renewal | pro_service | residency_visa | attestation | other
status               TEXT        — (varies by type, pipeline above)

companyName          TEXT        — the business being set up/served (may differ from client name)
licenceType          TEXT        — mainland | freezone | offshore
freeZoneName         TEXT        — if applicable (DMCC, JAFZA, etc.)
activityDescription  TEXT        — business activity for licence

-- Financials
serviceFeaAed        DECIMAL     — our professional fee
governmentFeesAed    DECIMAL     — DED/freezone/ministry fees paid on client's behalf
totalChargedAed      DECIMAL     — total invoiced to client
vatAmount            DECIMAL
paidAmount           DECIMAL
paymentStatus        TEXT        — unpaid | partial | paid

-- Key dates
startDate            DATE
targetCompletionDate DATE
actualCompletionDate DATE

-- Regulatory outputs
licenceNumber        TEXT        — issued trade licence number
licenceExpiry        DATE
establishmentCard    TEXT
immigrationFileNo    TEXT        — for visa-related engagements

documentsJson        JSONB       — checklist of required/received documents
notes                TEXT
createdAt, updatedAt, createdByUserId
```

### 14.4 Holding Dashboard (Admin / Group Level)
**Cards:** Group Revenue MTD (sum across all divisions) | Group VAT Liability MTD | Active Engagements | Headcount (all branches)
**Body:**
- Division revenue breakdown: Real Estate | Car Rental | Travel & Tours | Consultancy — bar/pie comparison
- Cross-division client flags: clients active in 2+ divisions (cross-sell opportunities)
- Group compliance alerts: RERA cards + visa expiries across ALL agents
- Active consultancy engagements (service type + status + client name)
**Bottom:** ARIA chat

### 14.5 Cross-Division Intelligence (The Strategic Differentiator)
Because all divisions share one CRM:

| Client signal | Cross-sell opportunity |
|---|---|
| Car rental client — long-term (>30 days) | Likely relocating → Real estate lead |
| Real estate buyer (from abroad) | Needs UAE visa + residency → Consultancy lead |
| Travel client visiting for property tour | Needs car during stay → Car rental lead |
| Company formation client | Needs office space → Real estate lead |
| Property tenant (repeat) | May want to buy → Real estate sales lead |

**Implementation:** `crm_clients` needs a `divisionActivity` computed view showing which divisions have deals/bookings for each client. Dashboard for Admin/Holding shows clients with activity in 2+ divisions.

---

## 15. UNIFIED CRM — THE CORE

**This is what makes ABRE different from four separate tools.**

Every booking, deal, lead, and engagement across all four divisions must link back to a `crm_clients` record. The client profile page should show:

```
[Client Name]
──────────────────────────────────────────
📋 CRM Profile       email, phone, nationality, notes
──────────────────────────────────────────
🏠 Real Estate       [2 deals] [1 active lead]   → link to deals
🚗 Car Rental        [1 active booking]           → link to booking
✈️  Travel & Tours    [Past: Package Oct 2024]    → link to booking
🏢 Consultancy       [Company formation - done]   → link to engagement
──────────────────────────────────────────
📧 Email History     [last 5 emails]
📅 Meetings          [next meeting: 20 May]
📝 Tasks             [follow up on Form F]
```

ARIA/Amani must have full cross-division context when discussing any client. If asked "tell me about Ahmed Al Mansouri", ARIA should summarise their real estate deal AND their car rental AND flag the consultancy cross-sell opportunity.

---

## 16. BUILD PRIORITY ORDER

### Phase 3A — Department Dashboards (NOW)
- [ ] Dept-aware Dashboard (different cards per dept function)
- All data already exists in backend APIs — pure frontend work

### Phase 3B — UAE Compliance (Real Estate Priority)
- [ ] RERA fields on user profiles + expiry alerts
- [ ] RERA form fields on deal records (Form A/B/F, NOC, DLD, Ejari)
- [ ] Lead source picklist (UAE channels)
- [ ] VAT + co-brokerage on commission engine

### Phase 3C — Car Rental Module
- [ ] `vehicles` table + fleet management page
- [ ] `car_bookings` table + booking flow
- [ ] Fleet status dashboard (visual availability board)
- [ ] Salik/fine tracking
- [ ] Mulkiya/insurance expiry alerts

### Phase 3D — Travel & Tours Module
- [ ] `suppliers` table
- [ ] `travel_bookings` + `booking_components` + margin tracking
- [ ] `visa_applications` pipeline
- [ ] Travel dashboard

### Phase 3E — Holding / Consultancy Module
- [ ] `consultancy_engagements` table + pipeline
- [ ] Group consolidated dashboard
- [ ] Cross-division client intelligence view

### Phase 3F — Off-Plan Real Estate
- [ ] `developers` + `projects` + `project_units` tables
- [ ] Off-plan inventory UI

### Phase 4 — Communication & Intelligence
- [ ] WhatsApp Business API (largest impact, requires Meta BSP)
- [ ] Backend dept-function scoped data filtering
- [ ] Leave approval routing to HR coordinator

---

## 17. FILE STRUCTURE REFERENCE

```
/
├── client/src/
│   ├── App.tsx                        ← Route definitions + ProtectedRoute
│   ├── components/Layout/
│   │   ├── NewSidebar.tsx             ← THE sidebar (only one)
│   │   ├── NewAppLayout.tsx           ← Shell layout
│   │   └── AriaInput.tsx             ← ARIA/Amani chat widget
│   ├── contexts/AuthContext.tsx       ← useAuth() — user, role, org
│   ├── hooks/useApiOptimized.ts       ← React Query wrapper
│   └── pages/
│       ├── NewDashboard.tsx           ← Generic dashboard → needs dept-awareness
│       ├── Finance.tsx                ← Expenses + commissions
│       ├── Reports.tsx                ← CRM pipeline + performance
│       ├── Deals.tsx                  ← Industry-tabbed deal kanban
│       ├── Leads.tsx                  ← Lead pipeline
│       ├── CRM.tsx                    ← Client management
│       ├── Users.tsx                  ← Team directory
│       ├── Leave.tsx                  ← Leave management
│       ├── AllComplaints.tsx          ← HR complaints viewer
│       ├── Performance.tsx            ← Employee evaluations
│       ├── OrgStructureCanvas.tsx     ← Visual org chart
│       └── AriaKnowledgeBase.tsx      ← Inventory + AI knowledge
│
├── server/
│   ├── index.ts                       ← Entry point
│   ├── routes.ts                      ← All API routes (~13,000 lines)
│   ├── storage.ts                     ← Drizzle query layer
│   ├── aria360Service.ts              ← Core AI engine
│   ├── ariaAutoReplyService.ts        ← Email auto-reply
│   ├── imapService.ts                 ← IMAP sync
│   ├── db-migrations.ts               ← Raw SQL migrations (run on startup)
│   └── automationEngine.ts           ← Cron task automation
│
├── shared/
│   └── schema.ts                      ← All Drizzle tables + types
│                                         INDUSTRY_CONFIG, DEPT_FUNCTIONS, STAGE_PROBABILITY
│
└── scraper/main.py                    ← Python FastAPI scraper (port 8099)
```

---

## 18. ADMIN CREDENTIALS

```
Email:    admin@albaselrealestate.ae
Password: Admin@123
```

Single org, auto-seeded on first startup. No registration flow.

---

*End of documentation. Phase 3 full-stack reference incorporating UAE regulatory + all-vertical research.*
*Real Estate · Car Rental · Travel & Tours · Holding & Consultancy*
