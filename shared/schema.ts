import { pgTable, text, uuid, boolean, integer, decimal, timestamp, varchar, jsonb, uniqueIndex, index, serial, date } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Organizations table
export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  phoneNumber: text("phone_number"), // Contact phone number
  countryCode: text("country_code"), // Phone country code (e.g., "+1", "+44")
  country: text("country"), // Auto-detected country from country code
  website: text("website"), // Company website (optional)
  logo: text("logo").default(""),
  logoData: text("logo_data"), // Base64 encoded logo for PDF generation
  primaryColor: text("primary_color").default("#2563eb"), // Hex color for branding
  plan: text("plan").default("free"), // Subscription plan: free, pro, business, enterprise
  billingCycle: text("billing_cycle").default("monthly"), // monthly, quarterly, yearly
  subscriptionStatus: text("subscription_status").default("active"), // active, cancelled, suspended, past_due
  subscriptionId: text("stripe_subscription_id"), // Stripe subscription ID
  customerId: text("stripe_customer_id"), // Stripe customer ID
  currentPeriodStart: timestamp("current_period_start"),
  currentPeriodEnd: timestamp("current_period_end"),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").default(false),
  memberLimit: integer("member_limit").default(5), // Member limit based on plan
  enabledAgents: jsonb("enabled_agents").default("[]"), // Array of enabled agent IDs like ["priority-intelligence", "task-automation"]
  trialStartDate: timestamp("trial_start_date"), // When the 3-day trial started (for free plans)
  trialEndDate: timestamp("trial_end_date"), // When the 3-day trial ends (for free plans)
  isTrialActive: boolean("is_trial_active").default(true), // Whether organization is in trial period
  preferredCurrency: text("preferred_currency").default("USD"), // Organization's preferred currency for storing all financial data
  companyDisplayName: text("company_display_name"), // Full company name for email signatures (e.g., "Al Basel Real Estate Brokers")
  companyAddress: text("company_address"), // Physical address for email signature
  companyPhone: text("company_phone"), // Phone number for email signature
  companyWebsite: text("company_website"), // Website URL for email signature
  socialLinkedin: text("social_linkedin"), // LinkedIn profile URL
  socialInstagram: text("social_instagram"), // Instagram profile URL
  socialFacebook: text("social_facebook"), // Facebook page URL
  socialTwitter: text("social_twitter"), // X/Twitter profile URL
  socialYoutube: text("social_youtube"), // YouTube channel URL
  emailSignatureEnabled: boolean("email_signature_enabled").default(false), // Whether to include signature in outgoing emails
  ariaAutoReplyEnabled: boolean("aria_auto_reply_enabled").default(false), // Whether ARIA should auto-reply to emails when team is unavailable
  ariaAutoReplyAfterMinutes: integer("aria_auto_reply_after_minutes").default(30), // Minutes to wait before auto-replying
  businessHoursStart: text("business_hours_start").default("09:00"), // Business hours start (HH:MM)
  businessHoursEnd: text("business_hours_end").default("18:00"), // Business hours end (HH:MM)
  businessTimezone: text("business_timezone").default("Asia/Dubai"), // Timezone for business hours
  businessDays: jsonb("business_days").default('["monday","tuesday","wednesday","thursday","friday"]'), // Working days
  // Meta Ads Integration
  metaPageAccessToken:       text("meta_page_access_token"),
  metaWebhookVerifyToken:    text("meta_webhook_verify_token").default("abre_meta_verify"),
  metaWhatsappPhoneNumberId: text("meta_whatsapp_phone_number_id"),
  metaPageId:                text("meta_page_id"),
  metaDefaultAssigneeId:     uuid("meta_default_assignee_id"),
  metaLeadgenEnabled:        boolean("meta_leadgen_enabled").default(false),
  metaWhatsappEnabled:       boolean("meta_whatsapp_enabled").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Branches table
export const branches = pgTable("branches", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  parentId: uuid("parent_id"),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  industry: text("industry").default("general"), // 'real_estate' | 'car_rental' | 'travel_tour' | 'holding' | 'general'
  logo: text("logo").default(""),
  primaryColor: text("primary_color").default("#2563eb"),
  website: text("website").default(""),
  phone: text("phone").default(""),
  address: text("address").default(""),
  workSchedule: jsonb("work_schedule"), // Per-day schedule: { monday: { start: "09:00", end: "17:00", isWorkDay: true }, ... }
  // Branch-level branding & signature
  companyDisplayName: text("company_display_name").default(""),
  emailSignatureEnabled: boolean("email_signature_enabled").default(false),
  socialLinkedin: text("social_linkedin").default(""),
  socialInstagram: text("social_instagram").default(""),
  socialFacebook: text("social_facebook").default(""),
  socialTwitter: text("social_twitter").default(""),
  socialYoutube: text("social_youtube").default(""),
  // ARIA auto-reply settings
  ariaAutoReplyEnabled: boolean("aria_auto_reply_enabled").default(false),
  ariaAutoReplyAfterMinutes: integer("aria_auto_reply_after_minutes").default(30),
  businessHoursStart: text("business_hours_start").default("09:00"),
  businessHoursEnd: text("business_hours_end").default("18:00"),
  businessTimezone: text("business_timezone").default("Asia/Dubai"),
  businessDays: text("business_days").array().default(['monday','tuesday','wednesday','thursday','friday']),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Department function types — what a department is responsible for
// 'sales'   → CRM, Leads, Deals, Inventory
// 'finance' → Commissions, Reports
// 'hr'      → Team Members, Org Structure
// 'operations' → Tasks, Calendar, Workboard (default / catch-all)
export const DEPT_FUNCTIONS = ['sales', 'finance', 'hr', 'operations'] as const;
export type DeptFunction = typeof DEPT_FUNCTIONS[number];

export const DEPT_FUNCTION_LABELS: Record<DeptFunction, string> = {
  sales: 'Sales',
  finance: 'Finance',
  hr: 'HR',
  operations: 'Operations',
};

export const DEPT_FUNCTION_COLORS: Record<DeptFunction, string> = {
  sales: '#10b981',
  finance: '#f59e0b',
  hr: '#6366f1',
  operations: '#3b82f6',
};

// Pages/routes each function grants access to (used for frontend gating)
export const DEPT_FUNCTION_PAGES: Record<DeptFunction, string[]> = {
  sales: ['/leads', '/deals', '/crm', '/inventory', '/reports'],
  finance: ['/commissions', '/reports', '/expenses'],
  hr: ['/team', '/org-structure', '/time-off'],
  operations: ['/tasks', '/calendar', '/workboard'],
};

// Departments table
export const departments = pgTable("departments", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  type: text("type").notNull().default("operations"), // legacy — kept for compatibility
  functions: text("functions").array().default([]),   // DeptFunction[] e.g. ['sales','finance']
  coordinatorIds: text("coordinator_ids").array().default([]), // multiple coordinators allowed
  branchId: uuid("branch_id").references(() => branches.id, { onDelete: "cascade" }), // null = company-wide HQ department
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Users table
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull(), // 'Admin', 'Branch Manager', 'Coordinator', 'Employee', 'Intern'
  jobTitle: text("job_title"), // e.g., "Digital Marketing Specialist", "Senior Developer"
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }),
  branchId: uuid("branch_id").references(() => branches.id),
  departmentId: uuid("department_id").references(() => departments.id),
  avatar: text("avatar").default(""),
  bio: text("bio"), // Personal bio for ARIA to learn about the employee
  skills: text("skills"), // Professional skills and expertise
  hobbies: text("hobbies"), // Personal hobbies and interests
  country: text("country"), // Country of residence
  city: text("city"), // City/Address location
  timezone: text("timezone").default("Asia/Dubai"), // IANA timezone (e.g. Asia/Dubai, Europe/London)
  animationPreference: text("animation_preference").default("bubbles"), // 'none', 'bubbles', 'sparkles', 'waves', 'lightning', 'hearts', 'stars'
  isOrganizationAccount: boolean("is_organization_account").default(false), // True for enterprise admin
  isActive: boolean("is_active").default(true), // Admin can be inactive in employee lists but still function
  lastLogin: timestamp("last_login"),
  resetToken: text("reset_token"),
  resetTokenExpiry: timestamp("reset_token_expiry"),
  emailVerified: boolean("email_verified").default(false),
  emailVerificationToken: text("email_verification_token"),
  emailVerificationExpiry: timestamp("email_verification_expiry"),
  reraCardNumber: text("rera_card_number"),
  reraCardExpiry: text("rera_card_expiry"),
  emiratesId: text("emirates_id"),
  emiratesIdExpiry: text("emirates_id_expiry"),
  visaExpiry: text("visa_expiry"),
  // Personal email signature settings
  personalSigEnabled: boolean("personal_sig_enabled").default(false),
  personalSigCompanyName: text("personal_sig_company_name").default(""),
  personalSigSocialLinkedin: text("personal_sig_social_linkedin").default(""),
  personalSigSocialInstagram: text("personal_sig_social_instagram").default(""),
  personalSigSocialFacebook: text("personal_sig_social_facebook").default(""),
  personalSigSocialTwitter: text("personal_sig_social_twitter").default(""),
  personalSigSocialYoutube: text("personal_sig_social_youtube").default(""),
  // Personal ARIA auto-reply settings
  personalAriaAutoReplyEnabled: boolean("personal_aria_auto_reply_enabled").default(false),
  personalAriaAutoReplyMinutes: integer("personal_aria_auto_reply_minutes").default(30),
  personalAriaBizHoursStart: text("personal_aria_biz_hours_start").default("09:00"),
  personalAriaBizHoursEnd: text("personal_aria_biz_hours_end").default("18:00"),
  personalAriaBizTimezone: text("personal_aria_biz_timezone").default("Asia/Dubai"),
  personalAriaBizDays: text("personal_aria_biz_days").array().default(['monday','tuesday','wednesday','thursday','friday']),
  whatsappPhone: text("whatsapp_phone"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Tasks table
export const tasks = pgTable("tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  assigneeId: uuid("assignee_id").references(() => users.id, { onDelete: "cascade" }), // Can be null for department-level tasks
  assignerId: uuid("assigner_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  departmentId: uuid("department_id").references(() => departments.id, { onDelete: "cascade" }), // For department-level assignment
  type: text("type").notNull(),
  difficulty: text("difficulty").default("Simple"), // Simple, Medium, Hard (for operations tasks)
  salesAmount: decimal("sales_amount", { precision: 10, scale: 2 }).default("0"), // Target amount for sales tasks
  salesAchieved: decimal("sales_achieved", { precision: 10, scale: 2 }).default("0"), // Progress amount achieved by employee
  salesApproved: decimal("sales_approved", { precision: 10, scale: 2 }).default("0"), // Manager-approved amount that counts toward stats
  salesPendingApproval: decimal("sales_pending_approval", { precision: 10, scale: 2 }).default("0"), // Amount waiting for approval
  priority: text("priority").notNull(),
  status: text("status").notNull().default("Pending"),
  dueDate: timestamp("due_date").notNull(),
  rating: integer("rating").default(0),
  feedback: text("feedback").default(""),
  completedAt: timestamp("completed_at"),
  approvedAt: timestamp("approved_at"), // When sales amount was approved by management
  isSelfCreated: boolean("is_self_created").default(false), // True when user creates task for themselves
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Task Subtasks/Checkmarks table
export const taskSubtasks = pgTable("task_subtasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  taskId: uuid("task_id").references(() => tasks.id, { onDelete: "cascade" }).notNull(),
  title: text("title").notNull(),
  description: text("description").default(""),
  assigneeId: uuid("assignee_id").references(() => users.id, { onDelete: "cascade" }), // Can be null until coordinator assigns
  priority: text("priority").notNull().default("Medium"), // Low, Medium, High
  status: text("status").notNull().default("Pending"), // Pending, In Progress, Completed
  dueDate: timestamp("due_date"),
  rating: integer("rating").default(0),
  feedback: text("feedback").default(""),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Task Attachments table - for employees to attach work links/documents
export const taskAttachments = pgTable("task_attachments", {
  id: uuid("id").primaryKey().defaultRandom(),
  taskId: uuid("task_id").references(() => tasks.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  title: text("title").notNull(),
  url: text("url").notNull(),
  type: text("type").notNull().default("link"), // 'link', 'document', 'image', 'video'
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertTaskAttachmentSchema = createInsertSchema(taskAttachments).omit({
  id: true,
  createdAt: true,
});

export type TaskAttachment = typeof taskAttachments.$inferSelect;
export type InsertTaskAttachment = z.infer<typeof insertTaskAttachmentSchema>;

// Groups table
export const groups = pgTable("groups", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "cascade" }).notNull(),
  type: text("type").notNull().default("custom"),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Group members table
export const groupMembers = pgTable("group_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  groupId: uuid("group_id").references(() => groups.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  joinedAt: timestamp("joined_at").defaultNow(),
});

// Messages table
export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  senderId: uuid("sender_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  receiverId: uuid("receiver_id").references(() => users.id, { onDelete: "cascade" }),
  groupId: uuid("group_id").references(() => groups.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  messageType: text("message_type").default("text"), // text, image, video, document, gif
  fileName: text("file_name"),
  fileSize: integer("file_size"),
  mimeType: text("mime_type"),
  fileData: text("file_data"), // Base64 encoded file data
  thumbnail: text("thumbnail"), // Base64 encoded thumbnail for videos/images
  read: boolean("read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Additional tables for extended features
export const meetings = pgTable("meetings", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time").notNull(),
  timezone: text("timezone").default("UTC"), // Timezone for the meeting
  reminder: integer("reminder").default(15), // Reminder in minutes before meeting
  type: text("type").notNull().default("meeting"), // 'meeting', 'video', 'call', 'appointment', 'external', 'client_meeting'
  location: text("location"),
  isExternal: boolean("is_external").default(false), // True if meeting includes external participants
  clientCompany: text("client_company"), // Company name for external meetings
  meetingPurpose: text("meeting_purpose"), // 'sales', 'support', 'collaboration', 'training', 'review', 'other'
  status: text("status").notNull().default("scheduled"), // 'scheduled', 'in_progress', 'completed', 'cancelled', 'rescheduled'
  externalEventId: text("external_event_id"), // Google Calendar or Outlook event ID for sync
  externalCalendarType: text("external_calendar_type"), // 'google' or 'outlook'
  organizerId: uuid("organizer_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Meeting attendees table - supports both internal users and external participants
export const meetingAttendees = pgTable("meeting_attendees", {
  id: uuid("id").primaryKey().defaultRandom(),
  meetingId: uuid("meeting_id").references(() => meetings.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }), // Null for external participants
  externalName: text("external_name"), // Name for external participants
  externalEmail: text("external_email"), // Email for external participants
  externalCompany: text("external_company"), // Company/organization for external participants
  attendeeType: text("attendee_type").notNull().default("internal"), // 'internal' or 'external'
  status: text("status").notNull().default("invited"), // 'invited', 'confirmed', 'declined', 'attended', 'no_show'
  createdAt: timestamp("created_at").defaultNow(),
});

// Meeting records table - for tracking meeting outcomes and follow-ups
export const meetingRecords = pgTable("meeting_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  meetingId: uuid("meeting_id").references(() => meetings.id, { onDelete: "cascade" }).notNull(),
  recordedBy: uuid("recorded_by").references(() => users.id, { onDelete: "cascade" }).notNull(),
  summary: text("summary"), // Meeting summary/notes
  outcomes: text("outcomes"), // Key outcomes and decisions
  actionItems: text("action_items"), // Action items as JSON string
  attendanceNotes: text("attendance_notes"), // Who attended, who didn't
  followUpRequired: boolean("follow_up_required").default(false),
  followUpDate: timestamp("follow_up_date"),
  attachments: text("attachments"), // File attachments as JSON string
  visibility: text("visibility").notNull().default("managers"), // 'public', 'managers', 'organizer_only'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Gamification Tables
export const challenges = pgTable("challenges", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(), // 'operational', 'sales', 'performance', 'collaboration', 'timeliness'
  type: text("type").notNull(), // 'daily', 'weekly', 'monthly', 'one-time'
  level: text("level").notNull(), // 'beginner', 'intermediate', 'advanced'
  targetValue: integer("target_value").notNull(), // e.g., 5 for "complete 5 tasks"
  metric: text("metric").notNull(), // 'tasks_completed', 'sales_amount', 'rating_average', etc.
  timeframe: text("timeframe").notNull(), // 'day', 'week', 'month', 'all_time'
  points: integer("points").notNull().default(0),
  isActive: boolean("is_active").default(true),
  isSystemGenerated: boolean("is_system_generated").default(true),
  scope: text("scope").notNull().default("organization"), // 'organization', 'branch', 'department'
  branchId: uuid("branch_id").references(() => branches.id), // for branch-specific challenges
  departmentId: uuid("department_id").references(() => departments.id), // for department-specific challenges
  createdBy: uuid("created_by").references(() => users.id),
  createdByRole: text("created_by_role"), // 'Admin', 'Branch Manager', 'Coordinator'
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const challengeRewards = pgTable("challenge_rewards", {
  id: uuid("id").primaryKey().defaultRandom(),
  challengeId: uuid("challenge_id").references(() => challenges.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  type: text("type").notNull(), // 'monetary', 'time_off', 'recognition', 'gift', 'custom'
  value: text("value").notNull(), // e.g., "$50", "1 day off", "Certificate"
  pointsRequired: integer("points_required").notNull().default(100),
  isActive: boolean("is_active").default(true),
  scope: text("scope").notNull().default("organization"), // 'organization', 'branch', 'department'
  branchId: uuid("branch_id").references(() => branches.id), // for branch-specific rewards
  departmentId: uuid("department_id").references(() => departments.id), // for department-specific rewards
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "cascade" }).notNull(),
  createdByRole: text("created_by_role").notNull(), // 'Admin', 'Branch Manager', 'Coordinator'
  canBeClaimedByCreator: boolean("can_be_claimed_by_creator").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Reward Claims table for approval workflow
export const rewardClaims = pgTable("reward_claims", {
  id: uuid("id").primaryKey().defaultRandom(),
  rewardId: uuid("reward_id").references(() => challengeRewards.id, { onDelete: "cascade" }).notNull(),
  claimedBy: uuid("claimed_by").references(() => users.id, { onDelete: "cascade" }).notNull(),
  claimedByRole: text("claimed_by_role").notNull(),
  pointsUsed: integer("points_used").notNull(),
  status: text("status").notNull().default("pending"), // 'pending', 'approved', 'rejected'
  approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }),
  approvedByRole: text("approved_by_role"),
  approvalNotes: text("approval_notes"),
  rejectionReason: text("rejection_reason"),
  claimedAt: timestamp("claimed_at").defaultNow(),
  reviewedAt: timestamp("reviewed_at"),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  branchId: uuid("branch_id").references(() => branches.id), // for tracking approval scope
  departmentId: uuid("department_id").references(() => departments.id), // for tracking approval scope
});

export const userChallenges = pgTable("user_challenges", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  challengeId: uuid("challenge_id").references(() => challenges.id, { onDelete: "cascade" }).notNull(),
  rewardId: uuid("reward_id").references(() => challengeRewards.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("active"), // 'active', 'completed', 'claimed', 'expired'
  progress: integer("progress").default(0),
  completedAt: timestamp("completed_at"),
  claimedAt: timestamp("claimed_at"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const userPoints = pgTable("user_points", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  points: integer("points").notNull().default(0),
  source: text("source").notNull(), // 'challenge', 'task', 'game', 'bonus'
  sourceId: uuid("source_id"), // challenge_id, task_id, etc.
  reason: text("reason").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const gameScores = pgTable("game_scores", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  gameType: text("game_type").notNull(), // 'memory', 'puzzle', 'quiz', 'typing', 'word_scramble'
  score: integer("score").notNull(),
  level: integer("level").default(1),
  timeSpent: integer("time_spent"), // in seconds
  pointsEarned: integer("points_earned").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// Auto-Priority Engine Tables
export const taskPriorityScores = pgTable("task_priority_scores", {
  id: uuid("id").primaryKey().defaultRandom(),
  taskId: uuid("task_id").references(() => tasks.id, { onDelete: "cascade" }).notNull(),
  urgencyWeight: decimal("urgency_weight", { precision: 5, scale: 2 }).default("1.0"), // Based on deadline proximity
  impactScore: decimal("impact_score", { precision: 5, scale: 2 }).default("1.0"), // Based on task type and business value
  effortEstimate: integer("effort_estimate").default(3), // 1-5 scale (hours/complexity)
  userCapacityFactor: decimal("user_capacity_factor", { precision: 5, scale: 2 }).default("1.0"), // User's current workload
  deadlinePressure: decimal("deadline_pressure", { precision: 5, scale: 2 }).default("1.0"), // Time pressure factor
  dependencyScore: decimal("dependency_score", { precision: 5, scale: 2 }).default("1.0"), // How many tasks depend on this
  finalPriorityScore: decimal("final_priority_score", { precision: 8, scale: 2 }).default("1.0"), // Calculated composite score
  calculatedAt: timestamp("calculated_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const autoAssignmentLogs = pgTable("auto_assignment_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  taskId: uuid("task_id").references(() => tasks.id, { onDelete: "cascade" }).notNull(),
  fromUserId: uuid("from_user_id").references(() => users.id, { onDelete: "cascade" }),
  toUserId: uuid("to_user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  reason: text("reason").notNull(), // 'workload_balance', 'priority_optimization', 'capacity_increase'
  confidenceScore: decimal("confidence_score", { precision: 5, scale: 2 }).default("0.5"), // 0-1 confidence in assignment
  managerApproved: boolean("manager_approved").default(false),
  approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("pending"), // 'pending', 'approved', 'rejected', 'auto_applied'
  appliedAt: timestamp("applied_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schemas
export const insertOrganizationSchema = createInsertSchema(organizations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastLogin: true,
});

export const insertBranchSchema = createInsertSchema(branches).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertDepartmentSchema = createInsertSchema(departments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertTaskSchema = createInsertSchema(tasks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
}).extend({
  salesAmount: z.coerce.string().optional(),
  dueDate: z.coerce.date(),
});

export const insertTaskSubtaskSchema = createInsertSchema(taskSubtasks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
});

export const insertGroupSchema = createInsertSchema(groups).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertMeetingSchema = createInsertSchema(meetings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});



export const insertMeetingAttendeeSchema = createInsertSchema(meetingAttendees).omit({
  id: true,
  createdAt: true,
});

export const insertMeetingRecordSchema = createInsertSchema(meetingRecords).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertChallengeSchema = createInsertSchema(challenges).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertChallengeRewardSchema = createInsertSchema(challengeRewards).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  branchId: z.string().uuid().optional().nullable(),
  departmentId: z.string().uuid().optional().nullable(),
});

export const insertRewardClaimSchema = createInsertSchema(rewardClaims).omit({
  id: true,
  claimedAt: true,
});

export const insertUserChallengeSchema = createInsertSchema(userChallenges).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertUserPointsSchema = createInsertSchema(userPoints).omit({
  id: true,
  createdAt: true,
});

export const insertGameScoreSchema = createInsertSchema(gameScores).omit({
  id: true,
  createdAt: true,
});

// Behavior analytics tables
export const behaviorPatterns = pgTable("behavior_patterns", {
  id: uuid("id").primaryKey().notNull().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").notNull().references(() => users.id),
  patternType: varchar("pattern_type", { length: 50 }).notNull(), // productivity, collaboration, timing, quality, workload
  pattern: varchar("pattern", { length: 100 }).notNull(), // specific pattern identifier
  confidence: decimal("confidence", { precision: 3, scale: 2 }).notNull(), // 0.00-1.00
  impact: varchar("impact", { length: 20 }).notNull(), // positive, negative, neutral
  frequency: integer("frequency").notNull().default(0),
  lastObserved: timestamp("last_observed").defaultNow(),
  recommendations: jsonb("recommendations"), // Array of recommendation strings
  data: jsonb("data"), // Supporting pattern data
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const productivityTrends = pgTable("productivity_trends", {
  id: uuid("id").primaryKey().notNull().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").notNull().references(() => users.id),
  timeframe: varchar("timeframe", { length: 20 }).notNull(), // daily, weekly, monthly
  metric: varchar("metric", { length: 50 }).notNull(), // completion_rate, task_velocity, quality_score, deadline_adherence
  trend: varchar("trend", { length: 20 }).notNull(), // improving, declining, stable
  changePercentage: decimal("change_percentage", { precision: 5, scale: 2 }).notNull(),
  currentValue: decimal("current_value", { precision: 10, scale: 2 }).notNull(),
  previousValue: decimal("previous_value", { precision: 10, scale: 2 }).notNull(),
  benchmarkValue: decimal("benchmark_value", { precision: 10, scale: 2 }),
  calculatedAt: timestamp("calculated_at").defaultNow(),
  periodStart: timestamp("period_start").notNull(),
  periodEnd: timestamp("period_end").notNull(),
});

export const behaviorInsights = pgTable("behavior_insights", {
  id: uuid("id").primaryKey().notNull().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").notNull().references(() => users.id),
  type: varchar("type", { length: 20 }).notNull(), // strength, opportunity, risk, anomaly, burnout_warning
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description").notNull(),
  severity: varchar("severity", { length: 20 }).notNull(), // low, medium, high, critical
  actionable: boolean("actionable").notNull().default(true),
  recommendations: jsonb("recommendations"), // Array of recommendation strings
  supportingData: jsonb("supporting_data"), // Data that supports this insight
  status: varchar("status", { length: 20 }).notNull().default("active"), // active, acknowledged, resolved
  acknowledgedAt: timestamp("acknowledged_at"),
  resolvedAt: timestamp("resolved_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Wellness Metrics - Core burnout prevention data
export const wellnessMetrics = pgTable("wellness_metrics", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  date: timestamp("date").notNull(),
  
  // Work Pattern Metrics
  workHours: decimal("work_hours", { precision: 4, scale: 2 }).default("0"), // Hours worked that day
  overtimeHours: decimal("overtime_hours", { precision: 4, scale: 2 }).default("0"), // Hours beyond normal schedule
  tasksCompleted: integer("tasks_completed").default(0),
  tasksOverdue: integer("tasks_overdue").default(0),
  avgTaskCompletionTime: decimal("avg_task_completion_time", { precision: 6, scale: 2 }).default("0"), // Hours
  
  // Communication & Collaboration Metrics
  messagesReceived: integer("messages_received").default(0),
  messagesResponded: integer("messages_responded").default(0),
  avgResponseTime: decimal("avg_response_time", { precision: 6, scale: 2 }).default("0"), // Hours
  meetingsAttended: integer("meetings_attended").default(0),
  meetingHours: decimal("meeting_hours", { precision: 4, scale: 2 }).default("0"),
  
  // Stress Indicators
  highPriorityTasks: integer("high_priority_tasks").default(0),
  missedDeadlines: integer("missed_deadlines").default(0),
  taskReassignments: integer("task_reassignments").default(0),
  lateNightActivity: decimal("late_night_activity", { precision: 4, scale: 2 }).default("0"), // Hours after 8 PM
  weekendActivity: decimal("weekend_activity", { precision: 4, scale: 2 }).default("0"), // Hours on weekends
  
  // Well-being Scores (0-100)
  stressLevel: integer("stress_level").default(50), // Self-reported or calculated
  energyLevel: integer("energy_level").default(50),
  workSatisfaction: integer("work_satisfaction").default(50),
  workLifeBalance: integer("work_life_balance").default(50),
  
  // Calculated Risk Scores (0-100)
  burnoutRisk: integer("burnout_risk").default(0), // AI-calculated burnout probability
  workloadRisk: integer("workload_risk").default(0), // Based on task volume and hours
  isolationRisk: integer("isolation_risk").default(0), // Based on collaboration metrics
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Burnout Alerts - Proactive notifications and interventions
export const burnoutAlerts = pgTable("burnout_alerts", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  managerId: uuid("manager_id").references(() => users.id, { onDelete: "cascade" }),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  
  alertType: varchar("alert_type", { length: 50 }).notNull(), // workload_spike, isolation_detected, overtime_pattern, deadline_stress, communication_decline
  severity: varchar("severity", { length: 20 }).notNull(), // low, medium, high, critical
  riskScore: integer("risk_score").notNull(), // 0-100 calculated risk level
  
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description").notNull(),
  triggerData: jsonb("trigger_data"), // Metrics that triggered this alert
  
  // Intervention Suggestions
  suggestedActions: jsonb("suggested_actions"), // Array of recommended actions
  managerActions: jsonb("manager_actions"), // Specific recommendations for managers
  systemActions: jsonb("system_actions"), // Automated system responses
  
  status: varchar("status", { length: 20 }).notNull().default("active"), // active, acknowledged, resolved, escalated
  acknowledgedBy: uuid("acknowledged_by").references(() => users.id),
  acknowledgedAt: timestamp("acknowledged_at"),
  resolvedAt: timestamp("resolved_at"),
  escalatedAt: timestamp("escalated_at"),
  
  // Follow-up tracking
  interventionTaken: text("intervention_taken"),
  followUpDate: timestamp("follow_up_date"),
  followUpCompleted: boolean("follow_up_completed").default(false),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Wellness Interventions - Track actions taken to improve well-being
export const wellnessInterventions = pgTable("wellness_interventions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  triggeredBy: uuid("triggered_by").references(() => users.id, { onDelete: "cascade" }), // Manager or system
  alertId: uuid("alert_id").references(() => burnoutAlerts.id, { onDelete: "set null" }),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  
  interventionType: varchar("intervention_type", { length: 50 }).notNull(), // workload_reduction, deadline_extension, support_assignment, time_off, training, coaching
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description").notNull(),
  
  status: varchar("status", { length: 20 }).notNull().default("planned"), // planned, in_progress, completed, cancelled
  startDate: timestamp("start_date"),
  completionDate: timestamp("completion_date"),
  durationDays: integer("duration_days"),
  
  // Impact tracking
  preInterventionScore: integer("pre_intervention_score"), // Wellness metrics before
  postInterventionScore: integer("post_intervention_score"), // Wellness metrics after
  effectiveness: varchar("effectiveness", { length: 20 }), // highly_effective, moderately_effective, ineffective
  
  feedback: text("feedback"), // User feedback on intervention
  lessons: text("lessons"), // Lessons learned for future interventions
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Team Wellness Overview - Department/branch level wellness metrics
export const teamWellness = pgTable("team_wellness", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  branchId: uuid("branch_id").references(() => branches.id, { onDelete: "cascade" }),
  departmentId: uuid("department_id").references(() => departments.id, { onDelete: "cascade" }),
  
  date: timestamp("date").notNull(),
  teamSize: integer("team_size").notNull(),
  
  // Aggregated wellness scores
  avgBurnoutRisk: decimal("avg_burnout_risk", { precision: 5, scale: 2 }).default("0"),
  avgStressLevel: decimal("avg_stress_level", { precision: 5, scale: 2 }).default("0"),
  avgWorkSatisfaction: decimal("avg_work_satisfaction", { precision: 5, scale: 2 }).default("0"),
  avgWorkLifeBalance: decimal("avg_work_life_balance", { precision: 5, scale: 2 }).default("0"),
  
  // Team health indicators
  highRiskMembers: integer("high_risk_members").default(0), // Members with burnout risk > 70
  activeAlerts: integer("active_alerts").default(0),
  interventionsInProgress: integer("interventions_in_progress").default(0),
  
  // Team dynamics
  collaborationScore: decimal("collaboration_score", { precision: 5, scale: 2 }).default("0"),
  communicationHealth: decimal("communication_health", { precision: 5, scale: 2 }).default("0"),
  workloadDistribution: decimal("workload_distribution", { precision: 5, scale: 2 }).default("0"), // How evenly work is distributed
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schemas and types for wellness system
export const insertWellnessMetricsSchema = createInsertSchema(wellnessMetrics).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertBurnoutAlertSchema = createInsertSchema(burnoutAlerts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertWellnessInterventionSchema = createInsertSchema(wellnessInterventions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertTeamWellnessSchema = createInsertSchema(teamWellness).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type WellnessMetrics = typeof wellnessMetrics.$inferSelect;
export type InsertWellnessMetrics = z.infer<typeof insertWellnessMetricsSchema>;
export type BurnoutAlert = typeof burnoutAlerts.$inferSelect;
export type InsertBurnoutAlert = z.infer<typeof insertBurnoutAlertSchema>;
export type WellnessIntervention = typeof wellnessInterventions.$inferSelect;
export type InsertWellnessIntervention = z.infer<typeof insertWellnessInterventionSchema>;
export type TeamWellness = typeof teamWellness.$inferSelect;
export type InsertTeamWellness = z.infer<typeof insertTeamWellnessSchema>;

export const userBehaviorProfiles = pgTable("user_behavior_profiles", {
  id: uuid("id").primaryKey().notNull().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").notNull().references(() => users.id),
  workingHours: jsonb("working_hours"), // Preferred working hours and patterns
  taskPreferences: jsonb("task_preferences"), // Task type and complexity preferences
  collaborationStyle: jsonb("collaboration_style"), // Communication patterns
  performanceCharacteristics: jsonb("performance_characteristics"), // Consistency, reliability metrics
  // Personal information for AI personalization (permanently stored)
  skills: text("skills"), // Professional skills and expertise
  interests: text("interests"), // Professional interests and passions
  workPreferences: text("work_preferences"), // Work style preferences
  hobbies: text("hobbies"), // Personal hobbies and activities
  personalityTraits: text("personality_traits"), // Personality characteristics
  professionalBio: text("professional_bio"), // Professional background and goals
  education: text("education"), // Education and certifications
  personalDataUpdated: timestamp("personal_data_updated"), // When personal info was last updated
  lastUpdated: timestamp("last_updated").defaultNow(),
  dataPoints: integer("data_points").notNull().default(0), // Number of tasks analyzed
  confidenceScore: decimal("confidence_score", { precision: 3, scale: 2 }).default('0.00'), // Profile accuracy
});

export const insertBehaviorPatternSchema = createInsertSchema(behaviorPatterns).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertProductivityTrendSchema = createInsertSchema(productivityTrends).omit({
  id: true,
  calculatedAt: true,
});

export const insertBehaviorInsightSchema = createInsertSchema(behaviorInsights).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertUserBehaviorProfileSchema = createInsertSchema(userBehaviorProfiles).omit({
  id: true,
  lastUpdated: true,
});

// Team Add-ons Infrastructure - User-based installations
export const teamAddonInstallations = pgTable("team_addon_installations", {
  id: uuid("id").primaryKey().defaultRandom(),
  addonId: text("addon_id").notNull(), // 'pulse-tracker', 'unified-shoutouts', 'team-journal', etc.
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(), // Individual user installation
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  isActive: boolean("is_active").default(true),
  settings: jsonb("settings").default("{}"), // Add-on specific configuration
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const teamJournalEntries = pgTable("team_journal_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  date: text("date").notNull(), // YYYY-MM-DD format
  yesterday: text("yesterday").notNull(),
  today: text("today").notNull(),
  blockers: text("blockers"),
  mood: text("mood").notNull(), // 'great', 'good', 'okay', 'challenging'
  managerFeedback: text("manager_feedback"),
  feedbackBy: uuid("feedback_by").references(() => users.id, { onDelete: "set null" }),
  installationId: uuid("installation_id").references(() => teamAddonInstallations.id, { onDelete: "cascade" }).notNull(),
  requestId: uuid("request_id").references(() => teamJournalRequests.id, { onDelete: "set null" }), // Link to the request that generated this entry
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// New table for feedback requests and scheduling
export const teamJournalRequests = pgTable("team_journal_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description"),
  requestedBy: uuid("requested_by").references(() => users.id, { onDelete: "cascade" }).notNull(),
  targetDate: text("target_date").notNull(), // YYYY-MM-DD - the date this feedback is about
  dueDate: timestamp("due_date").notNull(), // When the response should be submitted by
  recipients: jsonb("recipients").notNull(), // Array of user IDs who should respond
  questions: jsonb("questions").notNull(), // Custom questions for this request
  schedule: jsonb("schedule"), // For recurring requests: {type: 'daily'|'weekly'|'monthly', frequency: number, endDate?: string}
  installationId: uuid("installation_id").references(() => teamAddonInstallations.id, { onDelete: "cascade" }).notNull(),
  status: text("status").default("active"), // 'active', 'completed', 'cancelled'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Track individual request status per user
export const teamJournalRequestStatus = pgTable("team_journal_request_status", {
  id: uuid("id").primaryKey().defaultRandom(),
  requestId: uuid("request_id").references(() => teamJournalRequests.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  status: text("status").default("pending"), // 'pending', 'completed', 'missed'
  lastReminderAt: timestamp("last_reminder_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const teamCelebrations = pgTable("team_celebrations", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: text("type").notNull(), // 'birthday', 'anniversary', 'milestone', 'appreciation', 'achievement'
  recipientId: uuid("recipient_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "cascade" }).notNull(),
  message: text("message").notNull(),
  scheduledDateTime: timestamp("scheduled_date_time"),
  executedAt: timestamp("executed_at"),
  installationId: uuid("installation_id").references(() => teamAddonInstallations.id, { onDelete: "cascade" }).notNull(),
  status: text("status").default("scheduled"), // 'scheduled', 'executed', 'cancelled'
  createdAt: timestamp("created_at").defaultNow(),
});

export const pulseSurveyResponses = pgTable("pulse_survey_responses", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  date: text("date").notNull(), // YYYY-MM-DD format
  mood: integer("mood").notNull(), // 1-5 scale
  workload: integer("workload").notNull(), // 1-5 scale
  satisfaction: integer("satisfaction").notNull(), // 1-5 scale
  comments: text("comments"),
  installationId: uuid("installation_id").references(() => teamAddonInstallations.id, { onDelete: "cascade" }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertTeamAddonInstallationSchema = createInsertSchema(teamAddonInstallations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertTeamJournalEntrySchema = createInsertSchema(teamJournalEntries).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertTeamJournalRequestSchema = createInsertSchema(teamJournalRequests).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertTeamJournalRequestStatusSchema = createInsertSchema(teamJournalRequestStatus).omit({
  id: true,
  createdAt: true,
});

export const insertTeamCelebrationSchema = createInsertSchema(teamCelebrations).omit({
  id: true,
  createdAt: true,
});

export const insertPulseSurveyResponseSchema = createInsertSchema(pulseSurveyResponses).omit({
  id: true,
  createdAt: true,
});

// Types
export type Organization = typeof organizations.$inferSelect;
export type InsertOrganization = z.infer<typeof insertOrganizationSchema>;

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type Branch = typeof branches.$inferSelect;
export type InsertBranch = z.infer<typeof insertBranchSchema>;

export type Department = typeof departments.$inferSelect;
export type InsertDepartment = z.infer<typeof insertDepartmentSchema>;

export type Task = typeof tasks.$inferSelect;
export type InsertTask = z.infer<typeof insertTaskSchema>;

export type TaskSubtask = typeof taskSubtasks.$inferSelect;
export type InsertTaskSubtask = z.infer<typeof insertTaskSubtaskSchema>;

export type Group = typeof groups.$inferSelect;
export type InsertGroup = z.infer<typeof insertGroupSchema>;

export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;

export type Meeting = typeof meetings.$inferSelect;
export type InsertMeeting = z.infer<typeof insertMeetingSchema>;

export type GroupMember = typeof groupMembers.$inferSelect;
export type MeetingAttendee = typeof meetingAttendees.$inferSelect;
export type InsertMeetingAttendee = z.infer<typeof insertMeetingAttendeeSchema>;

export type MeetingRecord = typeof meetingRecords.$inferSelect;
export type InsertMeetingRecord = z.infer<typeof insertMeetingRecordSchema>;

export type Challenge = typeof challenges.$inferSelect;
export type InsertChallenge = z.infer<typeof insertChallengeSchema>;

export type ChallengeReward = typeof challengeRewards.$inferSelect;
export type InsertChallengeReward = z.infer<typeof insertChallengeRewardSchema>;

export type RewardClaim = typeof rewardClaims.$inferSelect;
export type InsertRewardClaim = z.infer<typeof insertRewardClaimSchema>;

export type UserChallenge = typeof userChallenges.$inferSelect;
export type InsertUserChallenge = z.infer<typeof insertUserChallengeSchema>;

export type UserPoints = typeof userPoints.$inferSelect;
export type InsertUserPoints = z.infer<typeof insertUserPointsSchema>;

export type GameScore = typeof gameScores.$inferSelect;
export type InsertGameScore = z.infer<typeof insertGameScoreSchema>;

export type BehaviorPattern = typeof behaviorPatterns.$inferSelect;
export type InsertBehaviorPattern = z.infer<typeof insertBehaviorPatternSchema>;

export type ProductivityTrend = typeof productivityTrends.$inferSelect;
export type InsertProductivityTrend = z.infer<typeof insertProductivityTrendSchema>;

export type BehaviorInsight = typeof behaviorInsights.$inferSelect;
export type InsertBehaviorInsight = z.infer<typeof insertBehaviorInsightSchema>;

export type UserBehaviorProfile = typeof userBehaviorProfiles.$inferSelect;
export type InsertUserBehaviorProfile = z.infer<typeof insertUserBehaviorProfileSchema>;

export type TeamAddonInstallation = typeof teamAddonInstallations.$inferSelect;
export type InsertTeamAddonInstallation = z.infer<typeof insertTeamAddonInstallationSchema>;

export type TeamJournalEntry = typeof teamJournalEntries.$inferSelect;
export type InsertTeamJournalEntry = z.infer<typeof insertTeamJournalEntrySchema>;

export type TeamJournalRequest = typeof teamJournalRequests.$inferSelect;
export type InsertTeamJournalRequest = z.infer<typeof insertTeamJournalRequestSchema>;

export type TeamJournalRequestStatus = typeof teamJournalRequestStatus.$inferSelect;
export type InsertTeamJournalRequestStatus = z.infer<typeof insertTeamJournalRequestStatusSchema>;

export type TeamCelebration = typeof teamCelebrations.$inferSelect;
export type InsertTeamCelebration = z.infer<typeof insertTeamCelebrationSchema>;

export type PulseSurveyResponse = typeof pulseSurveyResponses.$inferSelect;
export type InsertPulseSurveyResponse = z.infer<typeof insertPulseSurveyResponseSchema>;

// ==================
// CRM STAGE CONSTANTS
// ==================

export const LEAD_STAGES = {
  new: 'new',
  contacted: 'contacted',
  no_answer: 'no_answer',
  follow_up: 'follow_up',
  qualified: 'qualified',
  not_interested: 'not_interested',
} as const;

export const LEAD_STAGE_ORDER = ['new', 'contacted', 'no_answer', 'follow_up', 'qualified', 'not_interested'] as const;

export const LEAD_STAGE_LABELS: Record<string, string> = {
  new: 'New',
  contacted: 'Contacted',
  no_answer: 'No Answer',
  follow_up: 'Follow-Up',
  qualified: 'Qualified',
  not_interested: 'Not Interested',
  new_inquiry: 'New Inquiry (Legacy)',
  won: 'Won (Legacy)',
  lost: 'Lost (Legacy)',
};

export const DEAL_TYPES = {
  secondary: 'secondary',
  offplan: 'offplan',
  rental: 'rental',
} as const;

export const DEAL_TYPE_LABELS: Record<string, string> = {
  secondary: 'Secondary Market',
  offplan: 'Off-Plan',
  rental: 'Rental',
  secondary_sale: 'Secondary Sale (Legacy)',
  secondary_rental: 'Secondary Rental (Legacy)',
};

export const DEAL_STAGES = {
  secondary: [
    'offer_made', 'negotiation', 'offer_accepted', 'contract_a_signed',
    'mou_signed', 'deposit_collected', 'dld_transfer', 'commission_received',
    'closed_won', 'closed_lost',
  ],
  offplan: [
    'unit_reserved', 'booking_form_signed', 'oqood_issued', 'spa_signed',
    'installment_tracking', 'handover', 'commission_paid', 'closed_won',
  ],
  rental: [
    'viewing_scheduled', 'offer_submitted', 'offer_accepted',
    'tenancy_contract_signed', 'commission_received', 'closed',
  ],
} as const;

export const STAGE_PROBABILITY: Record<string, Record<string, number>> = {
  secondary: {
    offer_made: 0.4,
    negotiation: 0.6,
    offer_accepted: 0.7,
    contract_a_signed: 0.75,
    mou_signed: 0.85,
    deposit_collected: 0.9,
    dld_transfer: 0.95,
    commission_received: 1.0,
    closed_won: 1.0,
    closed_lost: 0.0,
  },
  offplan: {
    unit_reserved: 0.3,
    booking_form_signed: 0.5,
    oqood_issued: 0.65,
    spa_signed: 0.75,
    installment_tracking: 0.85,
    handover: 0.95,
    commission_paid: 1.0,
    closed_won: 1.0,
  },
  rental: {
    viewing_scheduled: 0.2,
    offer_submitted: 0.5,
    offer_accepted: 0.7,
    tenancy_contract_signed: 0.9,
    commission_received: 1.0,
    closed: 1.0,
  },
};

export const DEAL_STAGE_LABELS: Record<string, string> = {
  offer_made: 'Offer Made',
  negotiation: 'Negotiation',
  offer_accepted: 'Offer Accepted',
  contract_a_signed: 'Contract A Signed',
  mou_signed: 'MOU Signed',
  deposit_collected: 'Deposit Collected',
  dld_transfer: 'DLD Transfer',
  commission_received: 'Commission Received',
  closed_won: 'Closed Won',
  closed_lost: 'Closed Lost',
  unit_reserved: 'Unit Reserved',
  booking_form_signed: 'Booking Form Signed',
  oqood_issued: 'Oqood Issued',
  spa_signed: 'SPA Signed',
  installment_tracking: 'Installment Tracking',
  handover: 'Handover',
  commission_paid: 'Commission Paid',
  viewing_scheduled: 'Viewing Scheduled',
  offer_submitted: 'Offer Submitted',
  tenancy_contract_signed: 'Tenancy Contract Signed',
  closed: 'Closed',
};

export const COMMISSION_STATUSES = {
  expected: 'expected',
  invoiced: 'invoiced',
  paid: 'paid',
} as const;

export const TEMPERATURE_VALUES = ['hot', 'warm', 'cold'] as const;

export const LOST_REASON_ENUM = {
  price_too_high: 'price_too_high',
  financing_failed: 'financing_failed',
  client_not_responsive: 'client_not_responsive',
  not_interested: 'not_interested',
  other: 'other',
} as const;

export const LOST_REASON_LABELS: Record<string, string> = {
  price_too_high: 'Price Too High',
  financing_failed: 'Financing Failed',
  client_not_responsive: 'Client Not Responsive',
  not_interested: 'Not Interested',
  other: 'Other',
};

export const LOST_REASON_VALUES = Object.values(LOST_REASON_ENUM);

export const PROPERTY_TYPE_OPTIONS: Record<string, string> = {
  apartment: 'Apartment',
  villa: 'Villa',
  townhouse: 'Townhouse',
  penthouse: 'Penthouse',
  duplex: 'Duplex',
  studio: 'Studio',
  office: 'Office',
  retail: 'Retail',
  warehouse: 'Warehouse',
  land: 'Land',
};

export const PURPOSE_OPTIONS: Record<string, string> = {
  investment: 'Investment',
  end_use: 'End Use',
  resale: 'Resale',
};

export const TIMELINE_OPTIONS: Record<string, string> = {
  '0-3m': '0–3 Months',
  '3-6m': '3–6 Months',
  '6-12m': '6–12 Months',
  '12m+': '12+ Months',
};

export const FINANCE_TYPE_OPTIONS: Record<string, string> = {
  cash: 'Cash',
  mortgage: 'Mortgage',
  installment: 'Installment Plan',
};

export const DEAL_STAGE_TRANSITIONS: Record<string, Record<string, string[]>> = {
  secondary: {
    '': ['offer_made'],
    offer_made: ['negotiation', 'closed_lost'],
    negotiation: ['offer_accepted', 'closed_lost'],
    offer_accepted: ['contract_a_signed', 'closed_lost'],
    contract_a_signed: ['mou_signed', 'closed_lost'],
    mou_signed: ['deposit_collected', 'closed_lost'],
    deposit_collected: ['dld_transfer', 'closed_lost'],
    dld_transfer: ['commission_received', 'closed_lost'],
    commission_received: ['closed_won'],
    closed_won: [],
    closed_lost: [],
  },
  offplan: {
    '': ['unit_reserved'],
    unit_reserved: ['booking_form_signed', 'closed_lost'],
    booking_form_signed: ['oqood_issued', 'closed_lost'],
    oqood_issued: ['spa_signed', 'closed_lost'],
    spa_signed: ['installment_tracking', 'closed_lost'],
    installment_tracking: ['handover', 'closed_lost'],
    handover: ['commission_paid', 'closed_lost'],
    commission_paid: ['closed_won'],
    closed_won: [],
    closed_lost: [],
  },
  rental: {
    '': ['viewing_scheduled'],
    viewing_scheduled: ['offer_submitted', 'closed_lost'],
    offer_submitted: ['offer_accepted', 'closed_lost'],
    offer_accepted: ['tenancy_contract_signed', 'closed_lost'],
    tenancy_contract_signed: ['commission_received', 'closed_lost'],
    commission_received: ['closed'],
    closed: [],
    closed_lost: [],
  },
};

// ─── MULTI-INDUSTRY CONFIG ────────────────────────────────────────────────────
// Single source of truth for each industry's deal types, stages, labels,
// transitions and win-probability weights.
// ─────────────────────────────────────────────────────────────────────────────
export type IndustryKey = 'real_estate' | 'car_rental' | 'travel_tour' | 'holding' | 'general';

export interface IndustryCfg {
  label: string;
  color: string;
  dealTypes: Record<string, string>;
  stages: Record<string, string[]>;
  stageLabels: Record<string, string>;
  transitions: Record<string, Record<string, string[]>>;
  probabilities: Record<string, Record<string, number>>;
}

export const INDUSTRY_CONFIG: Record<IndustryKey, IndustryCfg> = {

  // ── Real Estate ──────────────────────────────────────────────────────────
  real_estate: {
    label: 'Real Estate',
    color: '#8ab4f8',
    dealTypes: {
      secondary: 'Secondary Market',
      offplan:   'Off-Plan',
      rental:    'Rental',
    },
    stages: {
      secondary: ['offer_made','negotiation','offer_accepted','contract_a_signed','mou_signed','deposit_collected','dld_transfer','commission_received','closed_won','closed_lost'],
      offplan:   ['unit_reserved','booking_form_signed','oqood_issued','spa_signed','installment_tracking','handover','commission_paid','closed_won','closed_lost'],
      rental:    ['viewing_scheduled','offer_submitted','offer_accepted','tenancy_contract_signed','commission_received','closed','closed_lost'],
    },
    stageLabels: {
      offer_made: 'Offer Made', negotiation: 'Negotiation', offer_accepted: 'Offer Accepted',
      contract_a_signed: 'Contract A Signed', mou_signed: 'MOU Signed',
      deposit_collected: 'Deposit Collected', dld_transfer: 'DLD Transfer',
      commission_received: 'Commission Received', closed_won: 'Closed Won', closed_lost: 'Closed Lost',
      unit_reserved: 'Unit Reserved', booking_form_signed: 'Booking Form Signed',
      oqood_issued: 'Oqood Issued', spa_signed: 'SPA Signed',
      installment_tracking: 'Installment Tracking', handover: 'Handover',
      commission_paid: 'Commission Paid',
      viewing_scheduled: 'Viewing Scheduled', offer_submitted: 'Offer Submitted',
      tenancy_contract_signed: 'Tenancy Contract Signed', closed: 'Closed',
    },
    transitions: {
      secondary: {
        '': ['offer_made'],
        offer_made: ['negotiation','closed_lost'], negotiation: ['offer_accepted','closed_lost'],
        offer_accepted: ['contract_a_signed','closed_lost'], contract_a_signed: ['mou_signed','closed_lost'],
        mou_signed: ['deposit_collected','closed_lost'], deposit_collected: ['dld_transfer','closed_lost'],
        dld_transfer: ['commission_received','closed_lost'], commission_received: ['closed_won'],
        closed_won: [], closed_lost: [],
      },
      offplan: {
        '': ['unit_reserved'],
        unit_reserved: ['booking_form_signed','closed_lost'], booking_form_signed: ['oqood_issued','closed_lost'],
        oqood_issued: ['spa_signed','closed_lost'], spa_signed: ['installment_tracking','closed_lost'],
        installment_tracking: ['handover','closed_lost'], handover: ['commission_paid','closed_lost'],
        commission_paid: ['closed_won'], closed_won: [], closed_lost: [],
      },
      rental: {
        '': ['viewing_scheduled'],
        viewing_scheduled: ['offer_submitted','closed_lost'], offer_submitted: ['offer_accepted','closed_lost'],
        offer_accepted: ['tenancy_contract_signed','closed_lost'],
        tenancy_contract_signed: ['commission_received','closed_lost'],
        commission_received: ['closed'], closed: [], closed_lost: [],
      },
    },
    probabilities: {
      secondary: { offer_made:0.4, negotiation:0.6, offer_accepted:0.7, contract_a_signed:0.75, mou_signed:0.85, deposit_collected:0.9, dld_transfer:0.95, commission_received:1.0, closed_won:1.0, closed_lost:0.0 },
      offplan:   { unit_reserved:0.3, booking_form_signed:0.5, oqood_issued:0.65, spa_signed:0.75, installment_tracking:0.85, handover:0.95, commission_paid:1.0, closed_won:1.0 },
      rental:    { viewing_scheduled:0.2, offer_submitted:0.5, offer_accepted:0.7, tenancy_contract_signed:0.9, commission_received:1.0, closed:1.0 },
    },
  },

  // ── Car Rental ──────────────────────────────────────────────────────────
  car_rental: {
    label: 'Car Rental',
    color: '#f59e0b',
    dealTypes: {
      daily_rental:    'Daily Rental',
      monthly_rental:  'Monthly Rental',
      long_term_lease: 'Long-term Lease',
    },
    stages: {
      daily_rental:    ['inquiry','quotation_sent','reservation_confirmed','vehicle_assigned','active_rental','returned','invoice_sent','payment_received','closed_won','closed_lost'],
      monthly_rental:  ['inquiry','quotation_sent','reservation_confirmed','vehicle_assigned','active_rental','returned','invoice_sent','payment_received','closed_won','closed_lost'],
      long_term_lease: ['inquiry','quotation_sent','contract_signed','vehicle_assigned','active_lease','invoice_sent','payment_received','closed_won','closed_lost'],
    },
    stageLabels: {
      inquiry: 'Inquiry', quotation_sent: 'Quotation Sent',
      reservation_confirmed: 'Reservation Confirmed', vehicle_assigned: 'Vehicle Assigned',
      active_rental: 'Active Rental', returned: 'Returned',
      invoice_sent: 'Invoice Sent', payment_received: 'Payment Received',
      contract_signed: 'Contract Signed', active_lease: 'Active Lease',
      closed_won: 'Closed Won', closed_lost: 'Closed Lost',
    },
    transitions: {
      daily_rental: {
        '': ['inquiry'], inquiry: ['quotation_sent','closed_lost'],
        quotation_sent: ['reservation_confirmed','closed_lost'],
        reservation_confirmed: ['vehicle_assigned','closed_lost'],
        vehicle_assigned: ['active_rental','closed_lost'],
        active_rental: ['returned','closed_lost'], returned: ['invoice_sent'],
        invoice_sent: ['payment_received'], payment_received: ['closed_won'],
        closed_won: [], closed_lost: [],
      },
      monthly_rental: {
        '': ['inquiry'], inquiry: ['quotation_sent','closed_lost'],
        quotation_sent: ['reservation_confirmed','closed_lost'],
        reservation_confirmed: ['vehicle_assigned','closed_lost'],
        vehicle_assigned: ['active_rental','closed_lost'],
        active_rental: ['returned','closed_lost'], returned: ['invoice_sent'],
        invoice_sent: ['payment_received'], payment_received: ['closed_won'],
        closed_won: [], closed_lost: [],
      },
      long_term_lease: {
        '': ['inquiry'], inquiry: ['quotation_sent','closed_lost'],
        quotation_sent: ['contract_signed','closed_lost'],
        contract_signed: ['vehicle_assigned','closed_lost'],
        vehicle_assigned: ['active_lease','closed_lost'],
        active_lease: ['invoice_sent','closed_lost'],
        invoice_sent: ['payment_received'], payment_received: ['closed_won'],
        closed_won: [], closed_lost: [],
      },
    },
    probabilities: {
      daily_rental:    { inquiry:0.2, quotation_sent:0.4, reservation_confirmed:0.65, vehicle_assigned:0.8, active_rental:0.9, returned:0.95, invoice_sent:0.98, payment_received:1.0, closed_won:1.0, closed_lost:0.0 },
      monthly_rental:  { inquiry:0.2, quotation_sent:0.4, reservation_confirmed:0.65, vehicle_assigned:0.8, active_rental:0.9, returned:0.95, invoice_sent:0.98, payment_received:1.0, closed_won:1.0, closed_lost:0.0 },
      long_term_lease: { inquiry:0.2, quotation_sent:0.4, contract_signed:0.6, vehicle_assigned:0.75, active_lease:0.9, invoice_sent:0.97, payment_received:1.0, closed_won:1.0, closed_lost:0.0 },
    },
  },

  // ── Travel & Tourism ────────────────────────────────────────────────────
  travel_tour: {
    label: 'Travel & Tourism',
    color: '#10b981',
    dealTypes: {
      flight_booking: 'Flight Booking',
      hotel_booking:  'Hotel Booking',
      tour_package:   'Tour Package',
      visa_service:   'Visa Service',
    },
    stages: {
      flight_booking: ['inquiry','quotation_sent','booking_confirmed','payment_received','tickets_issued','closed_won','closed_lost'],
      hotel_booking:  ['inquiry','quotation_sent','booking_confirmed','payment_received','voucher_issued','closed_won','closed_lost'],
      tour_package:   ['inquiry','quotation_sent','booking_confirmed','deposit_paid','documents_collected','payment_received','closed_won','closed_lost'],
      visa_service:   ['inquiry','documents_collected','application_submitted','visa_approved','closed_won','closed_lost'],
    },
    stageLabels: {
      inquiry: 'Inquiry', quotation_sent: 'Quotation Sent',
      booking_confirmed: 'Booking Confirmed', payment_received: 'Payment Received',
      tickets_issued: 'Tickets Issued', voucher_issued: 'Voucher Issued',
      deposit_paid: 'Deposit Paid', documents_collected: 'Documents Collected',
      application_submitted: 'Application Submitted', visa_approved: 'Visa Approved',
      closed_won: 'Closed Won', closed_lost: 'Closed Lost',
    },
    transitions: {
      flight_booking: {
        '': ['inquiry'], inquiry: ['quotation_sent','closed_lost'],
        quotation_sent: ['booking_confirmed','closed_lost'],
        booking_confirmed: ['payment_received','closed_lost'],
        payment_received: ['tickets_issued'], tickets_issued: ['closed_won'],
        closed_won: [], closed_lost: [],
      },
      hotel_booking: {
        '': ['inquiry'], inquiry: ['quotation_sent','closed_lost'],
        quotation_sent: ['booking_confirmed','closed_lost'],
        booking_confirmed: ['payment_received','closed_lost'],
        payment_received: ['voucher_issued'], voucher_issued: ['closed_won'],
        closed_won: [], closed_lost: [],
      },
      tour_package: {
        '': ['inquiry'], inquiry: ['quotation_sent','closed_lost'],
        quotation_sent: ['booking_confirmed','closed_lost'],
        booking_confirmed: ['deposit_paid','closed_lost'],
        deposit_paid: ['documents_collected','closed_lost'],
        documents_collected: ['payment_received','closed_lost'],
        payment_received: ['closed_won'], closed_won: [], closed_lost: [],
      },
      visa_service: {
        '': ['inquiry'], inquiry: ['documents_collected','closed_lost'],
        documents_collected: ['application_submitted','closed_lost'],
        application_submitted: ['visa_approved','closed_lost'],
        visa_approved: ['closed_won'], closed_won: [], closed_lost: [],
      },
    },
    probabilities: {
      flight_booking: { inquiry:0.25, quotation_sent:0.5, booking_confirmed:0.75, payment_received:0.9, tickets_issued:1.0, closed_won:1.0, closed_lost:0.0 },
      hotel_booking:  { inquiry:0.25, quotation_sent:0.5, booking_confirmed:0.75, payment_received:0.9, voucher_issued:1.0, closed_won:1.0, closed_lost:0.0 },
      tour_package:   { inquiry:0.2, quotation_sent:0.4, booking_confirmed:0.6, deposit_paid:0.75, documents_collected:0.85, payment_received:1.0, closed_won:1.0, closed_lost:0.0 },
      visa_service:   { inquiry:0.3, documents_collected:0.55, application_submitted:0.75, visa_approved:1.0, closed_won:1.0, closed_lost:0.0 },
    },
  },

  // ── Holding / General ────────────────────────────────────────────────────
  holding: {
    label: 'Holding',
    color: '#a78bfa',
    dealTypes: {
      service_contract: 'Service Contract',
      consultancy:      'Consultancy',
      partnership:      'Partnership',
    },
    stages: {
      service_contract: ['inquiry','proposal_sent','agreement_signed','in_progress','delivered','invoice_sent','payment_received','closed_won','closed_lost'],
      consultancy:      ['inquiry','proposal_sent','agreement_signed','in_progress','delivered','invoice_sent','payment_received','closed_won','closed_lost'],
      partnership:      ['inquiry','proposal_sent','mou_signed','agreement_signed','active','closed_won','closed_lost'],
    },
    stageLabels: {
      inquiry: 'Inquiry', proposal_sent: 'Proposal Sent', agreement_signed: 'Agreement Signed',
      in_progress: 'In Progress', delivered: 'Delivered',
      invoice_sent: 'Invoice Sent', payment_received: 'Payment Received',
      mou_signed: 'MOU Signed', active: 'Active',
      closed_won: 'Closed Won', closed_lost: 'Closed Lost',
    },
    transitions: {
      service_contract: {
        '': ['inquiry'], inquiry: ['proposal_sent','closed_lost'],
        proposal_sent: ['agreement_signed','closed_lost'],
        agreement_signed: ['in_progress','closed_lost'],
        in_progress: ['delivered','closed_lost'],
        delivered: ['invoice_sent'], invoice_sent: ['payment_received'],
        payment_received: ['closed_won'], closed_won: [], closed_lost: [],
      },
      consultancy: {
        '': ['inquiry'], inquiry: ['proposal_sent','closed_lost'],
        proposal_sent: ['agreement_signed','closed_lost'],
        agreement_signed: ['in_progress','closed_lost'],
        in_progress: ['delivered','closed_lost'],
        delivered: ['invoice_sent'], invoice_sent: ['payment_received'],
        payment_received: ['closed_won'], closed_won: [], closed_lost: [],
      },
      partnership: {
        '': ['inquiry'], inquiry: ['proposal_sent','closed_lost'],
        proposal_sent: ['mou_signed','closed_lost'],
        mou_signed: ['agreement_signed','closed_lost'],
        agreement_signed: ['active','closed_lost'],
        active: ['closed_won','closed_lost'],
        closed_won: [], closed_lost: [],
      },
    },
    probabilities: {
      service_contract: { inquiry:0.15, proposal_sent:0.35, agreement_signed:0.6, in_progress:0.8, delivered:0.9, invoice_sent:0.97, payment_received:1.0, closed_won:1.0, closed_lost:0.0 },
      consultancy:      { inquiry:0.15, proposal_sent:0.35, agreement_signed:0.6, in_progress:0.8, delivered:0.9, invoice_sent:0.97, payment_received:1.0, closed_won:1.0, closed_lost:0.0 },
      partnership:      { inquiry:0.1, proposal_sent:0.3, mou_signed:0.55, agreement_signed:0.75, active:0.9, closed_won:1.0, closed_lost:0.0 },
    },
  },

  // ── General (alias for holding as fallback) ──────────────────────────────
  general: {
    label: 'General',
    color: '#6b7280',
    dealTypes: {
      service_contract: 'Service Contract',
      consultancy:      'Consultancy',
      other:            'Other',
    },
    stages: {
      service_contract: ['inquiry','proposal_sent','agreement_signed','in_progress','delivered','invoice_sent','payment_received','closed_won','closed_lost'],
      consultancy:      ['inquiry','proposal_sent','agreement_signed','in_progress','delivered','invoice_sent','payment_received','closed_won','closed_lost'],
      other:            ['inquiry','proposal_sent','in_progress','delivered','closed_won','closed_lost'],
    },
    stageLabels: {
      inquiry: 'Inquiry', proposal_sent: 'Proposal Sent', agreement_signed: 'Agreement Signed',
      in_progress: 'In Progress', delivered: 'Delivered',
      invoice_sent: 'Invoice Sent', payment_received: 'Payment Received',
      closed_won: 'Closed Won', closed_lost: 'Closed Lost',
    },
    transitions: {
      service_contract: {
        '': ['inquiry'], inquiry: ['proposal_sent','closed_lost'],
        proposal_sent: ['agreement_signed','closed_lost'],
        agreement_signed: ['in_progress','closed_lost'],
        in_progress: ['delivered','closed_lost'],
        delivered: ['invoice_sent'], invoice_sent: ['payment_received'],
        payment_received: ['closed_won'], closed_won: [], closed_lost: [],
      },
      consultancy: {
        '': ['inquiry'], inquiry: ['proposal_sent','closed_lost'],
        proposal_sent: ['agreement_signed','closed_lost'],
        agreement_signed: ['in_progress','closed_lost'],
        in_progress: ['delivered','closed_lost'],
        delivered: ['invoice_sent'], invoice_sent: ['payment_received'],
        payment_received: ['closed_won'], closed_won: [], closed_lost: [],
      },
      other: {
        '': ['inquiry'], inquiry: ['proposal_sent','closed_lost'],
        proposal_sent: ['in_progress','closed_lost'],
        in_progress: ['delivered','closed_lost'],
        delivered: ['closed_won'], closed_won: [], closed_lost: [],
      },
    },
    probabilities: {
      service_contract: { inquiry:0.15, proposal_sent:0.35, agreement_signed:0.6, in_progress:0.8, delivered:0.9, invoice_sent:0.97, payment_received:1.0, closed_won:1.0, closed_lost:0.0 },
      consultancy:      { inquiry:0.15, proposal_sent:0.35, agreement_signed:0.6, in_progress:0.8, delivered:0.9, invoice_sent:0.97, payment_received:1.0, closed_won:1.0, closed_lost:0.0 },
      other:            { inquiry:0.2, proposal_sent:0.45, in_progress:0.7, delivered:0.9, closed_won:1.0, closed_lost:0.0 },
    },
  },
};

// Helper: get all valid stage keys for a given industry+dealType
export function getIndustryStages(industry: string, dealType: string): string[] {
  const cfg = INDUSTRY_CONFIG[industry as IndustryKey];
  if (!cfg) return (DEAL_STAGES as any)[dealType] ?? [];
  return cfg.stages[dealType] ?? [];
}

// Helper: get all valid transitions for a given industry+dealType
export function getIndustryTransitions(industry: string, dealType: string): Record<string, string[]> {
  const cfg = INDUSTRY_CONFIG[industry as IndustryKey];
  if (!cfg) return (DEAL_STAGE_TRANSITIONS as any)[dealType] ?? {};
  return cfg.transitions[dealType] ?? {};
}

// Helper: get stage label for industry context
export function getIndustryStageLabel(industry: string, stage: string): string {
  const cfg = INDUSTRY_CONFIG[industry as IndustryKey];
  if (cfg?.stageLabels[stage]) return cfg.stageLabels[stage];
  return DEAL_STAGE_LABELS[stage] ?? stage;
}

// Ordered list of all industries for UI tabs
export const INDUSTRY_ORDER: IndustryKey[] = ['real_estate', 'car_rental', 'travel_tour', 'holding', 'general'];

// CRM System Tables
// Contact types for CRM clients
export const CONTACT_TYPES = ['client', 'maintenance_partner', 'vendor', 'supplier', 'other'] as const;
export type ContactType = typeof CONTACT_TYPES[number];
export const CONTACT_TYPE_LABELS: Record<ContactType, string> = {
  client: 'Client',
  maintenance_partner: 'Maintenance Partner',
  vendor: 'Vendor',
  supplier: 'Supplier',
  other: 'Other',
};

export const clients = pgTable("clients", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  company: text("company").notNull(),
  email: text("email"),
  phone: text("phone"),
  address: text("address"),
  country: text("country"), // For country filtering
  industry: text("industry"),
  contactType: text("contact_type").default("client"), // CONTACT_TYPES
  value: decimal("value", { precision: 15, scale: 2 }).default("0"), // Expected/estimated value
  currency: text("currency").notNull().default("USD"), // Currency for the deal value
  status: text("status").notNull().default("lead"), // lead, prospect, active, inactive, not_qualified
  dealDescription: text("deal_description"), // Short message about deal (e.g., "real estate buyer")
  source: text("source").notNull().default("user_created"), // "user_created" or "assigned" to distinguish between employee's own vs assigned
  assignedUserId: uuid("assigned_user_id").references(() => users.id), // Who the client is assigned to
  assignedByUserId: uuid("assigned_by_user_id").references(() => users.id), // Who assigned the client (null for self-created)
  createdByUserId: uuid("created_by_user_id").references(() => users.id).notNull(), // Who created/imported the client
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  assignedAt: timestamp("assigned_at"), // When client was assigned (for time filtering)
  lastReachedOut: timestamp("last_reached_out"), // When client was last contacted
  reachOutChannels: text("reach_out_channels").array(), // ['email', 'call', 'whatsapp', 'sms', 'physical_meet']
  upcomingMeetingId: uuid("upcoming_meeting_id").references(() => meetings.id), // Reference to scheduled meeting
  notes: text("notes"), // Additional client notes
  tags: text("tags").array(), // Tags for filtering and searching leads
  // New Smart CRM Fields
  leadTemperature: text("lead_temperature").notNull().default("cold"), // 'hot' or 'cold' - indicates urgency/interest level
  timezone: text("timezone"), // Client's timezone for optimal reach out timing
  preferredContactTime: text("preferred_contact_time"), // JSON: {"start": "09:00", "end": "17:00", "days": ["monday", "tuesday"]}
  totalReachOutAttempts: integer("total_reach_out_attempts").default(0), // Total number of contact attempts
  successfulReachOuts: integer("successful_reach_outs").default(0), // Number of successful contacts (client replied)
  unsuccessfulReachOuts: integer("unsuccessful_reach_outs").default(0), // Number of failed contacts (no reply)
  createdAt: timestamp("created_at").defaultNow(), // When client was created/imported
  updatedAt: timestamp("updated_at").defaultNow(),
  emailBounced: boolean("email_bounced").default(false),
  emailBouncedAt: timestamp("email_bounced_at"),
  branchId: uuid("branch_id").references(() => branches.id), // Branch this client belongs to (null = org-wide)
}, (table) => [
  uniqueIndex("unique_org_phone").on(table.organizationId, table.phone).where(sql`phone IS NOT NULL`),
]);

export const leads = pgTable("leads", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "cascade" }).notNull(),
  dealType: text("deal_type").notNull(),
  stage: text("stage").notNull().default("new"),
  temperature: text("temperature").notNull().default("cold"),
  lostReason: text("lost_reason"),
  lostNotes: text("lost_notes"),
  budget: decimal("budget", { precision: 15, scale: 2 }),
  budgetMin: decimal("budget_min", { precision: 15, scale: 2 }),
  budgetMax: decimal("budget_max", { precision: 15, scale: 2 }),
  areaPreference: text("area_preference"),
  areaPreferenceIds: text("area_preference_ids").array(),
  propertyType: text("property_type"),
  bedsRequired: integer("beds_required"),
  bedsMin: integer("beds_min"),
  bedsMax: integer("beds_max"),
  purpose: text("purpose"),
  timeline: text("timeline"),
  financeType: text("finance_type"),
  assignedUserId: uuid("assigned_user_id").references(() => users.id, { onDelete: "set null" }),
  source: text("source"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  deletedAt: timestamp("deleted_at"),
}, (table) => [
  uniqueIndex("unique_org_client_lead").on(table.organizationId, table.clientId),
  index("idx_leads_org_stage").on(table.organizationId, table.stage),
  index("idx_leads_org_deal_type").on(table.organizationId, table.dealType),
  index("idx_leads_org_assigned").on(table.organizationId, table.assignedUserId),
]);

export const insertLeadSchema = createInsertSchema(leads).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
});

export type Lead = typeof leads.$inferSelect;
export type InsertLead = z.infer<typeof insertLeadSchema>;

// ==================
// DEALS TABLE
// ==================

export const deals = pgTable("deals", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  leadId: uuid("lead_id").references(() => leads.id, { onDelete: "set null" }),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "cascade" }).notNull(),
  industry: text("industry").default("real_estate"),
  vehicleId: uuid("vehicle_id").references(() => vehicles.id, { onDelete: "set null" }),
  dealType: text("deal_type").notNull(),
  stage: text("stage").notNull(),
  title: text("title").notNull(),
  propertyId: uuid("property_id"),
  dealValue: decimal("deal_value", { precision: 15, scale: 2 }),
  offerPrice: decimal("offer_price", { precision: 15, scale: 2 }),
  finalPrice: decimal("final_price", { precision: 15, scale: 2 }),
  currency: text("currency").default("AED"),
  assignedUserId: uuid("assigned_user_id").references(() => users.id, { onDelete: "set null" }),
  lostReason: text("lost_reason"),
  lostNotes: text("lost_notes"),
  notes: text("notes"),
  closedAt: timestamp("closed_at"),
  stageChangedAt: timestamp("stage_changed_at").defaultNow(),
  stageUpdatedByUserId: uuid("stage_updated_by_user_id").references(() => users.id, { onDelete: "set null" }),
  formANumber: text("form_a_number"),
  formADate: text("form_a_date"),
  formBNumber: text("form_b_number"),
  formBDate: text("form_b_date"),
  formFNumber: text("form_f_number"),
  formFDate: text("form_f_date"),
  nocStatus: text("noc_status"),
  nocDate: text("noc_date"),
  dldTransferNumber: text("dld_transfer_number"),
  dldTransferDate: text("dld_transfer_date"),
  ejariNumber: text("ejari_number"),
  ejariDate: text("ejari_date"),
  cheques: jsonb("cheques").default("[]"),
  contractFileUrl: text("contract_file_url"),
  contractFiles: jsonb("contract_files").default("[]"),
  contractExpiryDate: date("contract_expiry_date"), // Manually set contract expiry date for deal tracking
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_deals_org_stage").on(table.organizationId, table.stage),
  index("idx_deals_org_deal_type").on(table.organizationId, table.dealType),
  index("idx_deals_org_assigned").on(table.organizationId, table.assignedUserId),
]);

export const insertDealSchema = createInsertSchema(deals).omit({
  id: true,
  closedAt: true,
  stageChangedAt: true,
  createdAt: true,
  updatedAt: true,
});

export type Deal = typeof deals.$inferSelect;
export type InsertDeal = z.infer<typeof insertDealSchema>;

// ==========================
// EXTERNAL AGENTS TABLE
// ==========================

export const externalAgents = pgTable("external_agents", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  company: text("company"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertExternalAgentSchema = createInsertSchema(externalAgents).omit({ id: true, createdAt: true, updatedAt: true });
export type ExternalAgent = typeof externalAgents.$inferSelect;
export type InsertExternalAgent = z.infer<typeof insertExternalAgentSchema>;

// ==================
// COMMISSIONS TABLE
// ==================

export const commissions = pgTable("commissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  dealId: uuid("deal_id").references(() => deals.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  externalAgentId: uuid("external_agent_id").references(() => externalAgents.id, { onDelete: "set null" }),
  totalCommission: decimal("total_commission", { precision: 15, scale: 2 }).notNull(),
  companyShare: decimal("company_share", { precision: 5, scale: 2 }),
  agentShare: decimal("agent_share", { precision: 5, scale: 2 }),
  referralShare: decimal("referral_share", { precision: 5, scale: 2 }),
  vatApplicable: boolean("vat_applicable").default(false),
  vatRate: decimal("vat_rate", { precision: 5, scale: 2 }).default('5'),
  vatAmount: decimal("vat_amount", { precision: 15, scale: 2 }),
  coBrokerName: text("co_broker_name"),
  coBrokerCompany: text("co_broker_company"),
  coBrokerSharePercent: decimal("co_broker_share_percent", { precision: 5, scale: 2 }),
  coBrokerAmount: decimal("co_broker_amount", { precision: 15, scale: 2 }),
  expectedDate: timestamp("expected_date"),
  status: text("status").notNull().default("expected"),
  paymentDate: timestamp("payment_date"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ==================
// DOCUMENTS TABLE
// ==================

export const DOCUMENT_TYPES = ['quotation', 'invoice', 'maintenance_invoice'] as const;
export type DocumentType = typeof DOCUMENT_TYPES[number];
export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  quotation: 'Quotation',
  invoice: 'Invoice',
  maintenance_invoice: 'Maintenance Invoice',
};
export const DOCUMENT_STATUSES = ['draft', 'sent', 'accepted', 'rejected', 'paid'] as const;
export type DocumentStatus = typeof DOCUMENT_STATUSES[number];
export const DOCUMENT_STATUS_LABELS: Record<DocumentStatus, string> = {
  draft: 'Draft', sent: 'Sent', accepted: 'Accepted', rejected: 'Rejected', paid: 'Paid',
};

export const documents = pgTable("documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }),
  dealId: uuid("deal_id").references(() => deals.id, { onDelete: "set null" }),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
  documentType: text("document_type").notNull().default("quotation"),
  status: text("status").notNull().default("draft"),
  documentNumber: text("document_number").notNull(),
  subject: text("subject").notNull().default(""),
  lineItems: jsonb("line_items").default([]),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).default("0"),
  vatTotal: decimal("vat_total", { precision: 15, scale: 2 }).default("0"),
  grandTotal: decimal("grand_total", { precision: 15, scale: 2 }).default("0"),
  currency: text("currency").default("AED"),
  notes: text("notes"),
  terms: text("terms"),
  validUntil: timestamp("valid_until"),
  dueDate: timestamp("due_date"),
  sentAt: timestamp("sent_at"),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertDocumentSchema = createInsertSchema(documents).omit({ id: true, createdAt: true, updatedAt: true });
export type Document = typeof documents.$inferSelect;
export type InsertDocument = z.infer<typeof insertDocumentSchema>;

// ==================
// EXPENSES TABLE
// ==================

export const expenses = pgTable("expenses", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  description: text("description"),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  currency: text("currency").default("AED"),
  category: text("category").notNull().default("general"),
  status: text("status").notNull().default("pending"),
  date: timestamp("date").notNull(),
  receiptUrl: text("receipt_url"),
  notes: text("notes"),
  maintenanceTicketId: uuid("maintenance_ticket_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertExpenseSchema = createInsertSchema(expenses).omit({
  id: true, createdAt: true, updatedAt: true,
});
export type Expense = typeof expenses.$inferSelect;
export type InsertExpense = z.infer<typeof insertExpenseSchema>;

// ==================
// VEHICLES TABLE (Car Rental Fleet)
// ==================

export const vehicles = pgTable("vehicles", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }),
  make: text("make").notNull(),
  model: text("model").notNull(),
  year: integer("year"),
  color: text("color"),
  plateNumber: text("plate_number").notNull(),
  chassisNumber: text("chassis_number"),
  category: text("category").notNull().default("standard"), // economy | standard | luxury | suv | van
  status: text("status").notNull().default("available"), // available | rented | maintenance | inactive
  dailyRate: decimal("daily_rate", { precision: 10, scale: 2 }),
  weeklyRate: decimal("weekly_rate", { precision: 10, scale: 2 }),
  monthlyRate: decimal("monthly_rate", { precision: 10, scale: 2 }),
  mileage: integer("mileage"),
  fuelType: text("fuel_type").default("petrol"),
  transmission: text("transmission").default("automatic"),
  seats: integer("seats").default(5),
  mulkiyaExpiry: timestamp("mulkiya_expiry"),
  insuranceExpiry: timestamp("insurance_expiry"),
  insuranceCompany: text("insurance_company"),
  salikTag: text("salik_tag"),
  notes: text("notes"),
  images: jsonb("images").default("[]"),
  currentRenterName: text("current_renter_name"),
  currentRenterPhone: text("current_renter_phone"),
  rentalStartDate: timestamp("rental_start_date"),
  rentalEndDate: timestamp("rental_end_date"),
  securityDeposit: decimal("security_deposit", { precision: 10, scale: 2 }),
  rentalAmount: decimal("rental_amount", { precision: 10, scale: 2 }),
  rentalType: text("rental_type").default("daily_rental"), // daily_rental | monthly_rental | long_term_lease
  mileageLimit: integer("mileage_limit"),      // km allowed per rental period
  mileageStart: integer("mileage_start"),      // odometer reading at rental start
  mileageReturn: integer("mileage_return"),    // odometer reading when returned
  overageRatePerKm: decimal("overage_rate_per_km", { precision: 10, scale: 2 }),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
  assignedUserId: uuid("assigned_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertVehicleSchema = createInsertSchema(vehicles).omit({ id: true, createdAt: true, updatedAt: true });
export type Vehicle = typeof vehicles.$inferSelect;
export type InsertVehicle = z.infer<typeof insertVehicleSchema>;

// ==================
// VEHICLE FINES TABLE
// ==================

export const vehicleFines = pgTable("vehicle_fines", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  vehicleId: uuid("vehicle_id").references(() => vehicles.id, { onDelete: "cascade" }).notNull(),
  fineType: text("fine_type").notNull().default("traffic"), // salik | traffic | parking | other
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  description: text("description"),
  fineDate: text("fine_date"),
  status: text("status").notNull().default("pending"), // pending | paid
  paidDate: text("paid_date"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertVehicleFineSchema = createInsertSchema(vehicleFines).omit({ id: true, createdAt: true });
export type VehicleFine = typeof vehicleFines.$inferSelect;
export type InsertVehicleFine = z.infer<typeof insertVehicleFineSchema>;

// ==================
// RENTAL PAYMENTS TABLE
// ==================

export const rentalPayments = pgTable("rental_payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  vehicleId: uuid("vehicle_id").references(() => vehicles.id, { onDelete: "set null" }),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
  dealId: uuid("deal_id").references(() => deals.id, { onDelete: "cascade" }),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("AED"),
  dueDate: timestamp("due_date").notNull(),
  paidAt: timestamp("paid_at"),
  status: text("status").notNull().default("pending"), // pending | paid | overdue
  paymentMethod: text("payment_method"), // cash | bank_transfer | card | cheque
  period: text("period"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertRentalPaymentSchema = createInsertSchema(rentalPayments).omit({ id: true, createdAt: true, updatedAt: true });
export type RentalPayment = typeof rentalPayments.$inferSelect;
export type InsertRentalPayment = z.infer<typeof insertRentalPaymentSchema>;

export const insertVehicleSchema2 = insertVehicleSchema; // re-export alias kept for compat

export const insertCommissionSchema = createInsertSchema(commissions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type Commission = typeof commissions.$inferSelect;
export type InsertCommission = z.infer<typeof insertCommissionSchema>;

// ==================
// DEAL STAGE HISTORY
// ==================

export const dealStageHistory = pgTable("deal_stage_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  dealId: uuid("deal_id").references(() => deals.id, { onDelete: "cascade" }).notNull(),
  fromStage: text("from_stage"),
  toStage: text("to_stage").notNull(),
  changedByUserId: uuid("changed_by_user_id").references(() => users.id, { onDelete: "set null" }),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export type DealStageHistory = typeof dealStageHistory.$inferSelect;

export const clientInteractions = pgTable("client_interactions", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id).notNull(),
  type: text("type").notNull(), // email, call, meeting, note
  title: text("title").notNull(),
  content: text("content"),
  outcome: text("outcome"), // successful, follow-up-needed, closed, etc.
  nextActionDate: timestamp("next_action_date"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const clientTasks = pgTable("client_tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  taskId: uuid("task_id").references(() => tasks.id, { onDelete: "cascade" }).notNull(),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "cascade" }).notNull(),
  projectPhase: text("project_phase"), // discovery, development, testing, delivery
  expectedRevenue: decimal("expected_revenue", { precision: 15, scale: 2 }).default("0"),
  actualRevenue: decimal("actual_revenue", { precision: 15, scale: 2 }).default("0"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Scheduled Reach Outs - Private to assignees, invisible to assigners
export const scheduledReachOuts = pgTable("scheduled_reach_outs", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "cascade" }).notNull(),
  assigneeId: uuid("assignee_id").references(() => users.id, { onDelete: "cascade" }).notNull(), // Only the assignee can see this
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  scheduledDateTime: timestamp("scheduled_date_time").notNull(), // When to reach out
  purpose: text("purpose").notNull(), // What this reach out is for
  channels: text("channels").array().notNull(), // Which channels to use ['email', 'call', etc.]
  notes: text("notes"), // Private notes for the assignee
  reminderSent: boolean("reminder_sent").default(false), // Whether reminder has been sent
  completed: boolean("completed").default(false), // Whether reach out was completed
  completedAt: timestamp("completed_at"), // When it was marked completed
  isRecurring: boolean("is_recurring").default(false), // For recurring reach outs
  recurringPattern: text("recurring_pattern"), // JSON: {"frequency": "weekly", "interval": 1, "endDate": "2024-12-31"}
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Track each individual reach out attempt for stats
export const reachOutAttempts = pgTable("reach_out_attempts", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(), // Who made the attempt
  scheduledReachOutId: uuid("scheduled_reach_out_id").references(() => scheduledReachOuts.id, { onDelete: "set null" }), // Link to scheduled reach out if applicable
  attemptDateTime: timestamp("attempt_date_time").notNull(),
  channels: text("channels").array().notNull(), // Which channels were used
  wasSuccessful: boolean("was_successful").notNull(), // Did client respond/engage?
  clientResponse: text("client_response"), // What was the client's response
  nextActionRequired: text("next_action_required"), // What should happen next
  notes: text("notes"), // Notes about this attempt
  createdAt: timestamp("created_at").defaultNow(),
});


// Developer Registration System with Authentication
export const developers = pgTable("developers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").unique().notNull(),
  phone: text("phone"),
  businessLocation: text("business_location"),
  company: text("company"),
  passwordHash: text("password_hash").notNull(),
  apiKey: text("api_key").unique().notNull(),
  downloadCount: integer("download_count").default(0),
  lastDownload: timestamp("last_download"),
  isActive: boolean("is_active").default(true),
  emailVerified: boolean("email_verified").default(false),
  resetToken: text("reset_token"),
  resetTokenExpiry: timestamp("reset_token_expiry"),
  lastLogin: timestamp("last_login"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const apiDownloads = pgTable("api_downloads", {
  id: uuid("id").primaryKey().defaultRandom(),
  developerId: uuid("developer_id").references(() => developers.id),
  downloadType: text("download_type").notNull(), // 'javascript-sdk', 'python-sdk', 'api-docs'
  userAgent: text("user_agent"),
  ipAddress: text("ip_address"),
  downloadedAt: timestamp("downloaded_at").defaultNow()
});

export const insertDeveloperSchema = createInsertSchema(developers).omit({
  id: true,
  apiKey: true,
  emailVerified: true,
  resetToken: true,
  resetTokenExpiry: true,
  lastLogin: true,
  createdAt: true,
  updatedAt: true,
});

export const insertApiDownloadSchema = createInsertSchema(apiDownloads).omit({
  id: true,
  downloadedAt: true,
});

export type Developer = typeof developers.$inferSelect;
export type InsertDeveloper = z.infer<typeof insertDeveloperSchema>;
export type ApiDownload = typeof apiDownloads.$inferSelect;
export type InsertApiDownload = z.infer<typeof insertApiDownloadSchema>;



// User viewing states table - tracks when users last viewed different sections
export const userViewingStates = pgTable("user_viewing_states", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  sectionType: text("section_type").notNull(), // 'tasks', 'messages', 'notifications'
  lastViewedAt: timestamp("last_viewed_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schema for user viewing states
export const insertUserViewingStateSchema = createInsertSchema(userViewingStates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type UserViewingState = typeof userViewingStates.$inferSelect;
export type InsertUserViewingState = z.infer<typeof insertUserViewingStateSchema>;

// API Usage Tracking
export const apiUsage = pgTable("api_usage", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientIP: text("client_ip").notNull(),
  userAgent: text("user_agent").notNull(),
  endpoint: text("endpoint").notNull(),
  method: text("method").notNull(),
  referrer: text("referrer"),
  origin: text("origin"),
  responseTime: integer("response_time"), // in milliseconds
  statusCode: integer("status_code"),
  timestamp: timestamp("timestamp").defaultNow(),
  country: text("country"), // Derived from IP
  city: text("city"), // Derived from IP
  deviceType: text("device_type"), // mobile, desktop, tablet, bot
  browserName: text("browser_name"), // Chrome, Firefox, Safari, etc.
  companyName: text("company_name"), // If we can identify the company
  isUniqueVisitor: boolean("is_unique_visitor").default(false), // First time seeing this IP
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertApiUsageSchema = createInsertSchema(apiUsage).omit({
  id: true,
  createdAt: true,
});

export type ApiUsage = typeof apiUsage.$inferSelect;
export type InsertApiUsage = z.infer<typeof insertApiUsageSchema>;

// Audit logs table - tracks all system activities for security and compliance
export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }), // nullable for system actions
  action: text("action").notNull(), // create, update, delete, view, login, logout, etc.
  resourceType: text("resource_type").notNull(), // task, user, message, meeting, etc.
  resourceId: uuid("resource_id"), // ID of the affected resource
  details: text("details").notNull(), // JSON string with action details
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
  sessionId: text("session_id"), // for tracking user sessions
});

// Insert schema for audit logs
export const insertAuditLogSchema = createInsertSchema(auditLogs).omit({
  id: true,
  timestamp: true,
});

export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;



// Pulse Surveys tables - enhanced with role-based targeting and visibility
export const pulseSurveys = pgTable("pulse_surveys", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }),
  departmentId: uuid("department_id").references(() => departments.id, { onDelete: "set null" }),
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description"),
  question: text("question").notNull(), // The main survey question
  surveyType: varchar("survey_type", { length: 50 }).notNull(), // engagement, wellbeing, feedback, satisfaction, burnout
  frequency: varchar("frequency", { length: 20 }).notNull(), // weekly, biweekly, monthly, quarterly, one_time
  status: varchar("status", { length: 20 }).notNull().default("draft"), // draft, active, paused, completed, archived
  targetAudience: varchar("target_audience", { length: 50 }).notNull(), // all_employees, department, branch, role_based, specific_users
  targetBranchIds: jsonb("target_branch_ids"), // Array of branch IDs for branch-specific surveys
  targetDepartmentIds: jsonb("target_department_ids"), // Array of department IDs for department-specific surveys
  targetRoles: jsonb("target_roles"), // Array of roles for role-based surveys
  isAnonymous: boolean("is_anonymous").default(true),
  checkboxOptions: jsonb("checkbox_options").notNull(), // Array of predefined checkbox options
  scheduledDate: timestamp("scheduled_date"),
  expiryDate: timestamp("expiry_date"),
  reminderEnabled: boolean("reminder_enabled").default(true),
  createdBy: uuid("created_by").references(() => users.id).notNull(),
  createdByRole: varchar("created_by_role", { length: 50 }).notNull(), // Admin, Branch Manager, Coordinator
  visibilityLevel: varchar("visibility_level", { length: 20 }).notNull().default("organization"), // organization, branch, department
  settings: jsonb("settings"), // Additional survey configuration
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const surveyQuestions = pgTable("survey_questions", {
  id: uuid("id").primaryKey().defaultRandom(),
  surveyId: uuid("survey_id").references(() => pulseSurveys.id, { onDelete: "cascade" }).notNull(),
  questionText: text("question_text").notNull(),
  questionType: varchar("question_type", { length: 30 }).notNull(), // rating, multiple_choice, yes_no, text, slider
  orderIndex: integer("order_index").notNull(),
  isRequired: boolean("is_required").default(true),
  options: jsonb("options"), // For multiple choice questions
  minValue: integer("min_value"), // For rating/slider questions
  maxValue: integer("max_value"), // For rating/slider questions
  category: varchar("category", { length: 50 }), // engagement, workload, communication, growth, satisfaction
  createdAt: timestamp("created_at").defaultNow(),
});

export const surveyResponses = pgTable("survey_responses", {
  id: uuid("id").primaryKey().defaultRandom(),
  surveyId: uuid("survey_id").references(() => pulseSurveys.id, { onDelete: "cascade" }).notNull(),
  respondentId: uuid("respondent_id").references(() => users.id, { onDelete: "cascade" }),
  selectedOption: varchar("selected_option", { length: 100 }).notNull(), // The checkbox option selected
  textReason: text("text_reason"), // Detailed text explanation
  respondentRole: varchar("respondent_role", { length: 50 }), // Role of respondent for analytics
  respondentBranchId: uuid("respondent_branch_id"), // Branch of respondent
  respondentDepartmentId: uuid("respondent_department_id"), // Department of respondent
  completionStatus: varchar("completion_status", { length: 20 }).notNull().default("completed"), // completed, abandoned
  timeSpent: integer("time_spent"), // In seconds
  isAnonymous: boolean("is_anonymous").default(true),
  submittedAt: timestamp("submitted_at").defaultNow(),
  ipAddress: varchar("ip_address", { length: 45 }), // For anonymous tracking
  userAgent: text("user_agent"), // For analytics
});

export const surveyAnalytics = pgTable("survey_analytics", {
  id: uuid("id").primaryKey().defaultRandom(),
  surveyId: uuid("survey_id").references(() => pulseSurveys.id, { onDelete: "cascade" }).notNull(),
  questionId: uuid("question_id").references(() => surveyQuestions.id, { onDelete: "cascade" }),
  metricType: varchar("metric_type", { length: 50 }).notNull(), // response_rate, average_score, sentiment, distribution
  metricValue: decimal("metric_value", { precision: 10, scale: 2 }).notNull(),
  segmentType: varchar("segment_type", { length: 30 }), // overall, by_department, by_role, by_branch
  segmentValue: varchar("segment_value", { length: 100 }), // The specific segment (dept name, role, etc.)
  calculatedAt: timestamp("calculated_at").defaultNow(),
  periodStart: timestamp("period_start"),
  periodEnd: timestamp("period_end"),
});

export const surveyInsights = pgTable("survey_insights", {
  id: uuid("id").primaryKey().defaultRandom(),
  surveyId: uuid("survey_id").references(() => pulseSurveys.id, { onDelete: "cascade" }).notNull(),
  insightType: varchar("insight_type", { length: 50 }).notNull(), // trend, alert, recommendation, benchmark
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description").notNull(),
  severity: varchar("severity", { length: 20 }).notNull(), // low, medium, high, critical
  category: varchar("category", { length: 50 }).notNull(), // engagement, wellbeing, communication, performance
  affectedSegment: varchar("affected_segment", { length: 100 }), // Which group this insight applies to
  recommendedActions: jsonb("recommended_actions"), // Array of actionable suggestions
  supportingData: jsonb("supporting_data"), // Data that supports this insight
  confidence: decimal("confidence", { precision: 3, scale: 2 }).notNull(), // 0.00-1.00
  status: varchar("status", { length: 20 }).notNull().default("new"), // new, acknowledged, acting, resolved
  acknowledgedBy: uuid("acknowledged_by").references(() => users.id),
  acknowledgedAt: timestamp("acknowledged_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schemas for pulse survey tables
export const insertPulseSurveySchema = createInsertSchema(pulseSurveys).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSurveyQuestionSchema = createInsertSchema(surveyQuestions).omit({
  id: true,
  createdAt: true,
});

export const insertSurveyResponseSchema = createInsertSchema(surveyResponses).omit({
  id: true,
  submittedAt: true,
});

export const insertSurveyAnalyticSchema = createInsertSchema(surveyAnalytics).omit({
  id: true,
  calculatedAt: true,
});

export const insertSurveyInsightSchema = createInsertSchema(surveyInsights).omit({
  id: true,
  createdAt: true,
});

// Type exports for pulse survey tables
export type PulseSurvey = typeof pulseSurveys.$inferSelect;
export type InsertPulseSurvey = z.infer<typeof insertPulseSurveySchema>;

export type SurveyQuestion = typeof surveyQuestions.$inferSelect;
export type InsertSurveyQuestion = z.infer<typeof insertSurveyQuestionSchema>;

export type SurveyResponse = typeof surveyResponses.$inferSelect;
export type InsertSurveyResponse = z.infer<typeof insertSurveyResponseSchema>;

export type SurveyAnalytic = typeof surveyAnalytics.$inferSelect;
export type InsertSurveyAnalytic = z.infer<typeof insertSurveyAnalyticSchema>;

export type SurveyInsight = typeof surveyInsights.$inferSelect;
export type InsertSurveyInsight = z.infer<typeof insertSurveyInsightSchema>;

// Subscription tables for Pro plan billing
export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organizationId").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("userId").references(() => users.id, { onDelete: "cascade" }).notNull(),
  plan: text("plan").notNull().default("free"), // "free", "pro", "enterprise"
  status: text("status").notNull().default("active"), // "active", "expired", "cancelled", "pending"
  paymentMethod: text("payment_method"), // "paypal", "crypto", "manual"
  paymentProvider: text("payment_provider"), // "paypal", "bitcoin", "usdt"
  externalSubscriptionId: text("external_subscription_id"), // PayPal subscription ID
  amount: decimal("amount", { precision: 10, scale: 2 }),
  currency: text("currency").default("USD"),
  billingCycle: text("billing_cycle").default("monthly"), // "monthly", "yearly"
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date"),
  nextBillingDate: timestamp("next_billing_date"),
  trialEndsAt: timestamp("trial_ends_at"),
  cancelledAt: timestamp("cancelled_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const paymentTransactions = pgTable("payment_transactions", {
  id: uuid("id").primaryKey().defaultRandom(),
  subscriptionId: uuid("subscription_id").references(() => subscriptions.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  transactionType: text("transaction_type").notNull(), // "payment", "refund", "chargeback"
  paymentMethod: text("payment_method").notNull(), // "paypal", "bitcoin", "usdt", "manual"
  paymentProvider: text("payment_provider"), // "paypal", "blockchain"
  externalTransactionId: text("external_transaction_id"), // PayPal transaction ID, crypto tx hash
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").notNull().default("USD"),
  status: text("status").notNull().default("pending"), // "pending", "completed", "failed", "cancelled"
  description: text("description"),
  metadata: jsonb("metadata"), // Additional transaction data
  processedAt: timestamp("processed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const cryptoPayments = pgTable("crypto_payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  transactionId: uuid("transaction_id").references(() => paymentTransactions.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  cryptoCurrency: text("crypto_currency").notNull(), // "bitcoin", "usdt"
  walletAddress: text("wallet_address").notNull(), // Our receiving address
  paymentAddress: text("payment_address"), // Customer's sending address
  expectedAmount: decimal("expected_amount", { precision: 18, scale: 8 }).notNull(),
  receivedAmount: decimal("received_amount", { precision: 18, scale: 8 }),
  txHash: text("tx_hash"), // Blockchain transaction hash
  confirmations: integer("confirmations").default(0),
  requiredConfirmations: integer("required_confirmations").default(1),
  exchangeRate: decimal("exchange_rate", { precision: 10, scale: 2 }), // Crypto to USD rate at time of payment
  qrCode: text("qr_code"), // Base64 encoded QR code for payment
  expiresAt: timestamp("expires_at"), // Payment expiry time
  confirmedAt: timestamp("confirmed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const subscriptionFeatures = pgTable("subscription_features", {
  id: uuid("id").primaryKey().defaultRandom(),
  plan: text("plan").notNull(), // "free", "pro", "enterprise"
  featureName: text("feature_name").notNull(), // "analytics", "advanced_reporting", "api_access"
  featureCode: text("feature_code").notNull().unique(), // "ANALYTICS", "ADV_REPORTS", "API_ACCESS"
  isEnabled: boolean("is_enabled").default(true),
  limitValue: integer("limit_value"), // e.g., max users, max tasks
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schemas for subscription tables
export const insertSubscriptionSchema = createInsertSchema(subscriptions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPaymentTransactionSchema = createInsertSchema(paymentTransactions).omit({
  id: true,
  createdAt: true,
});

export const insertCryptoPaymentSchema = createInsertSchema(cryptoPayments).omit({
  id: true,
  createdAt: true,
});

export const insertSubscriptionFeatureSchema = createInsertSchema(subscriptionFeatures).omit({
  id: true,
  createdAt: true,
});

// Type exports for subscription tables
export type Subscription = typeof subscriptions.$inferSelect;
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;

export type PaymentTransaction = typeof paymentTransactions.$inferSelect;
export type InsertPaymentTransaction = z.infer<typeof insertPaymentTransactionSchema>;

export type CryptoPayment = typeof cryptoPayments.$inferSelect;
export type InsertCryptoPayment = z.infer<typeof insertCryptoPaymentSchema>;

export type SubscriptionFeature = typeof subscriptionFeatures.$inferSelect;
export type InsertSubscriptionFeature = z.infer<typeof insertSubscriptionFeatureSchema>;

// Platform Surveys for gathering user feedback
export const platformSurveys = pgTable("platform_surveys", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description"),
  questions: jsonb("questions").notNull(), // Array of question objects with type, text, options
  targetAudience: text("target_audience").notNull(), // 'all', 'free_users', 'pro_users', 'specific_organizations', 'specific_roles'
  targetFilter: jsonb("target_filter"), // Additional filtering criteria
  status: text("status").notNull().default("draft"), // 'draft', 'active', 'paused', 'completed'
  isActive: boolean("is_active").default(false),
  showAsPopup: boolean("show_as_popup").default(true),
  allowReject: boolean("allow_reject").default(true),
  createdBy: uuid("created_by").notNull(), // Platform admin who created
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  completedAt: timestamp("completed_at"),
});

// Platform Survey Responses
export const platformSurveyResponses = pgTable("platform_survey_responses", {
  id: uuid("id").primaryKey().defaultRandom(),
  surveyId: uuid("survey_id").references(() => platformSurveys.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }),
  responses: jsonb("responses").notNull(), // User's answers to questions
  status: text("status").notNull().default("completed"), // 'completed', 'rejected', 'partial'
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  submittedAt: timestamp("submitted_at").defaultNow(),
});

// Platform Survey Analytics
export const platformSurveyAnalytics = pgTable("platform_survey_analytics", {
  id: uuid("id").primaryKey().defaultRandom(),
  surveyId: uuid("survey_id").references(() => platformSurveys.id, { onDelete: "cascade" }).notNull(),
  totalShown: integer("total_shown").default(0),
  totalResponses: integer("total_responses").default(0),
  totalRejected: integer("total_rejected").default(0),
  responseRate: decimal("response_rate", { precision: 5, scale: 2 }).default("0.00"),
  avgCompletionTime: integer("avg_completion_time").default(0), // in seconds
  lastUpdated: timestamp("last_updated").defaultNow(),
});

export const insertPlatformSurveySchema = createInsertSchema(platformSurveys).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});


export type InsertPlatformSurvey = z.infer<typeof insertPlatformSurveySchema>;
export type PlatformSurvey = typeof platformSurveys.$inferSelect;

export const insertPlatformSurveyResponseSchema = createInsertSchema(platformSurveyResponses);
export type InsertPlatformSurveyResponse = z.infer<typeof insertPlatformSurveyResponseSchema>;
export type PlatformSurveyResponse = typeof platformSurveyResponses.$inferSelect;

export const insertPlatformSurveyAnalyticsSchema = createInsertSchema(platformSurveyAnalytics);
export type InsertPlatformSurveyAnalytics = z.infer<typeof insertPlatformSurveyAnalyticsSchema>;
export type PlatformSurveyAnalytics = typeof platformSurveyAnalytics.$inferSelect;

// Banner Management System
export const banners = pgTable("banners", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: varchar("title").notNull(),
  content: text("content").notNull(),
  imageUrl: varchar("image_url"),
  linkUrl: varchar("link_url"),
  linkText: varchar("link_text"),
  backgroundColor: varchar("background_color").default("#667eea"),
  textColor: varchar("text_color").default("#ffffff"),
  isActive: boolean("is_active").default(true),
  priority: integer("priority").default(1),
  showToEveryone: boolean("show_to_everyone").default(true),
  targetRoles: jsonb("target_roles"),
  targetPlans: jsonb("target_plans"),
  targetOrganizations: jsonb("target_organizations"),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Banner Views (for analytics)
export const bannerViews = pgTable("banner_views", {
  id: uuid("id").primaryKey().defaultRandom(),
  bannerId: varchar("banner_id").references(() => banners.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  viewedAt: timestamp("viewed_at").defaultNow(),
});

// Banner Clicks (for analytics)
export const bannerClicks = pgTable("banner_clicks", {
  id: uuid("id").primaryKey().defaultRandom(),
  bannerId: varchar("banner_id").references(() => banners.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  clickedAt: timestamp("clicked_at").defaultNow(),
});

// Banner Analytics Summary
export const bannerAnalytics = pgTable("banner_analytics", {
  id: uuid("id").primaryKey().defaultRandom(),
  bannerId: varchar("banner_id").references(() => banners.id, { onDelete: "cascade" }).notNull(),
  totalViews: integer("total_views").default(0),
  totalClicks: integer("total_clicks").default(0),
  clickThroughRate: decimal("click_through_rate", { precision: 5, scale: 2 }).default("0.00"),
  uniqueViewers: integer("unique_viewers").default(0),
  uniqueClickers: integer("unique_clickers").default(0),
  lastUpdated: timestamp("last_updated").defaultNow(),
});

// Insert schemas for banner tables
export const insertBannerSchema = createInsertSchema(banners).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertBannerViewSchema = createInsertSchema(bannerViews).omit({
  id: true,
  viewedAt: true,
});

export const insertBannerClickSchema = createInsertSchema(bannerClicks).omit({
  id: true,
  clickedAt: true,
});

export const insertBannerAnalyticsSchema = createInsertSchema(bannerAnalytics).omit({
  id: true,
  lastUpdated: true,
});

// Type exports for banner tables
export type Banner = typeof banners.$inferSelect;
export type InsertBanner = z.infer<typeof insertBannerSchema>;

// CRM Insert Schemas
export const insertClientSchema = createInsertSchema(clients).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  assignedAt: true,
});

export const insertClientInteractionSchema = createInsertSchema(clientInteractions).omit({
  id: true,
  createdAt: true,
});

export const insertClientTaskSchema = createInsertSchema(clientTasks).omit({
  id: true,
  createdAt: true,
});

export const insertScheduledReachOutSchema = createInsertSchema(scheduledReachOuts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertReachOutAttemptSchema = createInsertSchema(reachOutAttempts).omit({
  id: true,
  createdAt: true,
});

// CRM Types
export type Client = typeof clients.$inferSelect;
export type InsertClient = z.infer<typeof insertClientSchema>;

export type ClientInteraction = typeof clientInteractions.$inferSelect;
export type InsertClientInteraction = z.infer<typeof insertClientInteractionSchema>;

export type ClientTask = typeof clientTasks.$inferSelect;
export type InsertClientTask = z.infer<typeof insertClientTaskSchema>;

export type ScheduledReachOut = typeof scheduledReachOuts.$inferSelect;
export type InsertScheduledReachOut = z.infer<typeof insertScheduledReachOutSchema>;

export type ReachOutAttempt = typeof reachOutAttempts.$inferSelect;
export type InsertReachOutAttempt = z.infer<typeof insertReachOutAttemptSchema>;


export type BannerView = typeof bannerViews.$inferSelect;
export type InsertBannerView = z.infer<typeof insertBannerViewSchema>;

export type BannerClick = typeof bannerClicks.$inferSelect;
export type InsertBannerClick = z.infer<typeof insertBannerClickSchema>;

export type BannerAnalytics = typeof bannerAnalytics.$inferSelect;
export type InsertBannerAnalytics = z.infer<typeof insertBannerAnalyticsSchema>;

// Enhanced Feedback System Tables

// Feedback Requests table
export const feedbackRequests = pgTable("feedback_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description"),
  questions: jsonb("questions").notNull(), // Array of question objects
  targetScope: text("target_scope").notNull(), // 'all' or 'selected'
  targetUsers: jsonb("target_users"), // Array of user IDs for selected scope
  schedule: jsonb("schedule").notNull(), // Schedule configuration object
  expiresAt: timestamp("expires_at").notNull(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  branchId: uuid("branch_id").references(() => branches.id, { onDelete: "cascade" }),
  departmentId: uuid("department_id").references(() => departments.id, { onDelete: "cascade" }),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Feedback Submissions table
export const feedbackSubmissions = pgTable("feedback_submissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  requestId: uuid("request_id").references(() => feedbackRequests.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  userName: text("user_name").notNull(), // Store for analytics even if user is deleted
  responses: jsonb("responses").notNull(), // User's responses to questions
  isLate: boolean("is_late").default(false), // Whether submitted after normal deadline
  submittedAt: timestamp("submitted_at").defaultNow(),
});

// Feedback Notifications table (for popup tracking)
export const feedbackNotifications = pgTable("feedback_notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  requestId: uuid("request_id").references(() => feedbackRequests.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  isShown: boolean("is_shown").default(false), // Whether popup has been shown
  isDismissed: boolean("is_dismissed").default(false), // Whether user closed popup
  dismissCount: integer("dismiss_count").default(0), // How many times user closed it
  lastShownAt: timestamp("last_shown_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schemas for feedback system
export const insertFeedbackRequestSchema = createInsertSchema(feedbackRequests).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertFeedbackSubmissionSchema = createInsertSchema(feedbackSubmissions).omit({
  id: true,
  submittedAt: true,
});

export const insertFeedbackNotificationSchema = createInsertSchema(feedbackNotifications).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Type exports for feedback system
export type FeedbackRequest = typeof feedbackRequests.$inferSelect;
export type InsertFeedbackRequest = z.infer<typeof insertFeedbackRequestSchema>;

export type FeedbackSubmission = typeof feedbackSubmissions.$inferSelect;
export type InsertFeedbackSubmission = z.infer<typeof insertFeedbackSubmissionSchema>;

export type FeedbackNotification = typeof feedbackNotifications.$inferSelect;
export type InsertFeedbackNotification = z.infer<typeof insertFeedbackNotificationSchema>;

// Fairness Ledger Tables for AI-powered equity tracking
export const fairnessRecords = pgTable("fairness_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  employeeId: uuid("employee_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  recordType: text("record_type").notNull(), // 'recognition', 'promotion', 'workload_assignment', 'compensation_change', 'performance_review'
  details: jsonb("details").notNull(), // Structured data about the event
  impact: text("impact").notNull(), // 'positive', 'negative', 'neutral'
  value: decimal("value", { precision: 10, scale: 2 }), // Monetary value if applicable
  initiatedBy: uuid("initiated_by").references(() => users.id),
  approvedBy: uuid("approved_by").references(() => users.id),
  category: text("category").notNull(), // 'performance', 'equity', 'development', 'compensation'
  tags: text("tags").array(), // For flexible categorization
  metadata: jsonb("metadata"), // Additional context data
  effectiveDate: timestamp("effective_date").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const fairnessAlerts = pgTable("fairness_alerts", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  alertType: text("alert_type").notNull(), // 'workload_imbalance', 'recognition_disparity', 'promotion_bias', 'compensation_gap'
  severity: text("severity").notNull(), // 'low', 'medium', 'high', 'critical'
  title: text("title").notNull(),
  description: text("description").notNull(),
  affectedEmployees: uuid("affected_employees").array(),
  departmentId: uuid("department_id").references(() => departments.id),
  branchId: uuid("branch_id").references(() => branches.id),
  detectedPatterns: jsonb("detected_patterns"), // AI-identified patterns
  recommendations: jsonb("recommendations"), // AI-generated action items
  aiAnalysis: jsonb("ai_analysis"), // Full AI analysis results
  status: text("status").notNull().default("new"), // 'new', 'acknowledged', 'investigating', 'resolved', 'dismissed'
  acknowledgedBy: uuid("acknowledged_by").references(() => users.id),
  acknowledgedAt: timestamp("acknowledged_at"),
  resolvedBy: uuid("resolved_by").references(() => users.id),
  resolvedAt: timestamp("resolved_at"),
  resolutionNotes: text("resolution_notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Culture Heatmap Tables for sentiment analysis
export const cultureMetrics = pgTable("culture_metrics", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  departmentId: uuid("department_id").references(() => departments.id),
  branchId: uuid("branch_id").references(() => branches.id),
  metricType: text("metric_type").notNull(), // 'sentiment', 'engagement', 'collaboration', 'satisfaction', 'stress'
  value: decimal("value", { precision: 5, scale: 2 }).notNull(), // 0-100 scale
  trend: text("trend").notNull(), // 'improving', 'declining', 'stable'
  dataSource: text("data_source").notNull(), // 'pulse_survey', 'feedback', 'task_completion', 'ai_analysis'
  period: text("period").notNull(), // 'daily', 'weekly', 'monthly', 'quarterly'
  periodStart: timestamp("period_start").notNull(),
  periodEnd: timestamp("period_end").notNull(),
  sampleSize: integer("sample_size"),
  confidenceLevel: decimal("confidence_level", { precision: 3, scale: 2 }), // 0-1
  insights: jsonb("insights"), // AI-generated insights
  calculatedAt: timestamp("calculated_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const cultureHeatmapZones = pgTable("culture_heatmap_zones", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  zoneName: text("zone_name").notNull(), // Department, Branch, or Team name
  zoneType: text("zone_type").notNull(), // 'department', 'branch', 'team', 'role'
  zoneId: uuid("zone_id"), // ID of department/branch/team
  temperatureScore: decimal("temperature_score", { precision: 5, scale: 2 }).notNull(), // 0-100 (0=cold/toxic, 100=hot/positive)
  sentimentCategory: text("sentiment_category").notNull(), // 'toxic', 'concerning', 'neutral', 'positive', 'excellent'
  dominantSentiments: text("dominant_sentiments").array(), // ['stress', 'burnout', 'satisfaction', etc.]
  keyIssues: jsonb("key_issues"), // AI-identified problems
  positiveFactors: jsonb("positive_factors"), // What's working well
  riskLevel: text("risk_level").notNull(), // 'low', 'medium', 'high', 'critical'
  actionRequired: boolean("action_required").default(false),
  lastAnalyzed: timestamp("last_analyzed").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Enhanced AI Burnout Prediction Tables
export const burnoutPredictions = pgTable("burnout_predictions", {
  id: uuid("id").primaryKey().defaultRandom(),
  employeeId: uuid("employee_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  riskScore: decimal("risk_score", { precision: 5, scale: 2 }).notNull(), // 0-100
  riskLevel: text("risk_level").notNull(), // 'low', 'medium', 'high', 'critical'
  timeToRisk: text("time_to_risk"), // "2 weeks", "1 month", etc.
  contributingFactors: jsonb("contributing_factors"), // AI-identified risk factors
  earlyWarnings: jsonb("early_warnings"), // Signs to watch for
  personalizedInterventions: jsonb("personalized_interventions"), // AI-generated suggestions
  managerRecommendations: jsonb("manager_recommendations"), // What managers should do
  predictedBurnoutDate: timestamp("predicted_burnout_date"),
  confidence: decimal("confidence", { precision: 3, scale: 2 }).notNull(), // 0-1
  dataInputs: jsonb("data_inputs"), // What data was used for prediction
  previousPredictions: jsonb("previous_predictions"), // Historical predictions for trend analysis
  interventionApplied: boolean("intervention_applied").default(false),
  interventionDate: timestamp("intervention_date"),
  interventionType: text("intervention_type"),
  outcome: text("outcome"), // 'improved', 'no_change', 'worsened'
  calculatedAt: timestamp("calculated_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Stay Interview Bot Tables
export const stayInterviews = pgTable("stay_interviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  employeeId: uuid("employee_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  interviewType: text("interview_type").notNull(), // 'quarterly', 'trigger_based', 'annual', 'onboarding_followup'
  status: text("status").notNull().default("scheduled"), // 'scheduled', 'in_progress', 'completed', 'skipped'
  scheduledDate: timestamp("scheduled_date").notNull(),
  completedDate: timestamp("completed_date"),
  questions: jsonb("questions").notNull(), // AI-generated personalized questions
  responses: jsonb("responses"), // Employee responses
  aiAnalysis: jsonb("ai_analysis"), // AI analysis of responses
  riskFactors: jsonb("risk_factors"), // Identified retention risks
  retentionScore: decimal("retention_score", { precision: 5, scale: 2 }), // 0-100
  recommendations: jsonb("recommendations"), // AI-generated retention strategies
  managerNotes: text("manager_notes"),
  followUpRequired: boolean("follow_up_required").default(false),
  followUpDate: timestamp("follow_up_date"),
  triggerReason: text("trigger_reason"), // What triggered this interview
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const stayInterviewInsights = pgTable("stay_interview_insights", {
  id: uuid("id").primaryKey().defaultRandom(),
  interviewId: uuid("interview_id").references(() => stayInterviews.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  insightType: text("insight_type").notNull(), // 'retention_risk', 'satisfaction_driver', 'growth_opportunity', 'concern'
  title: text("title").notNull(),
  description: text("description").notNull(),
  sentiment: text("sentiment").notNull(), // 'positive', 'neutral', 'negative', 'concerning'
  priority: text("priority").notNull(), // 'low', 'medium', 'high', 'urgent'
  actionable: boolean("actionable").default(true),
  suggestedActions: jsonb("suggested_actions"),
  timeline: text("timeline"), // "immediate", "within_month", "quarterly"
  assignedTo: uuid("assigned_to").references(() => users.id), // Manager or HR
  status: text("status").notNull().default("new"), // 'new', 'in_progress', 'completed', 'dismissed'
  resolution: text("resolution"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Role Fit Analyzer Tables
export const roleFitAnalyses = pgTable("role_fit_analyses", {
  id: uuid("id").primaryKey().defaultRandom(),
  employeeId: uuid("employee_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  currentRoleId: uuid("current_role_id"), // Reference to job title or role definition
  fitScore: decimal("fit_score", { precision: 5, scale: 2 }).notNull(), // 0-100
  skillAlignment: jsonb("skill_alignment"), // Skills analysis with gaps
  strengthsProfile: jsonb("strengths_profile"), // What they excel at
  developmentAreas: jsonb("development_areas"), // Areas for improvement
  personalityFit: jsonb("personality_fit"), // Personality match to role
  performanceAlignment: jsonb("performance_alignment"), // How performance matches role expectations
  betterFitRoles: jsonb("better_fit_roles"), // Internal roles that might fit better
  careerPathSuggestions: jsonb("career_path_suggestions"), // AI-generated career development ideas
  trainingRecommendations: jsonb("training_recommendations"), // Skills to develop
  confidenceLevel: decimal("confidence_level", { precision: 3, scale: 2 }).notNull(), // 0-1
  analysisDate: timestamp("analysis_date").defaultNow(),
  dataUsed: jsonb("data_used"), // What data informed this analysis
  managerReviewed: boolean("manager_reviewed").default(false),
  employeeShared: boolean("employee_shared").default(false),
  actionPlanCreated: boolean("action_plan_created").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Growth Path Visualizer Tables
export const careerPaths = pgTable("career_paths", {
  id: uuid("id").primaryKey().defaultRandom(),
  employeeId: uuid("employee_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  currentPosition: text("current_position").notNull(),
  targetPosition: text("target_position"),
  pathType: text("path_type").notNull(), // 'linear', 'lateral', 'accelerated', 'exploratory'
  timeline: text("timeline"), // "6 months", "1 year", "2-3 years"
  milestones: jsonb("milestones").notNull(), // Array of career milestones
  skillRequirements: jsonb("skill_requirements"), // Skills needed for progression
  experienceGaps: jsonb("experience_gaps"), // Experience needed
  mentorships: jsonb("mentorships"), // Recommended mentors/mentoring relationships
  trainingPath: jsonb("training_path"), // Recommended courses, certifications
  progressTracking: jsonb("progress_tracking"), // Current progress on path
  estimatedCompletion: timestamp("estimated_completion"),
  aiRecommendations: jsonb("ai_recommendations"), // AI-generated path optimization
  managerApproval: boolean("manager_approval").default(false),
  hrReview: boolean("hr_review").default(false),
  isActive: boolean("is_active").default(true),
  lastReviewed: timestamp("last_reviewed").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const skillAssessments = pgTable("skill_assessments", {
  id: uuid("id").primaryKey().defaultRandom(),
  employeeId: uuid("employee_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  skillName: text("skill_name").notNull(),
  skillCategory: text("skill_category").notNull(), // 'technical', 'soft', 'leadership', 'domain'
  currentLevel: integer("current_level").notNull(), // 1-5 scale
  requiredLevel: integer("required_level"), // For current role
  targetLevel: integer("target_level"), // For career goals
  assessmentMethod: text("assessment_method").notNull(), // 'self', 'manager', 'peer', 'ai_analysis', 'performance_data'
  assessmentDate: timestamp("assessment_date").defaultNow(),
  assessorId: uuid("assessor_id").references(() => users.id),
  evidence: jsonb("evidence"), // Supporting evidence for assessment
  developmentPlan: jsonb("development_plan"), // How to improve this skill
  lastImprovement: timestamp("last_improvement"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Manager Pulse AI Tables
export const managerPulseResponses = pgTable("manager_pulse_responses", {
  id: uuid("id").primaryKey().defaultRandom(),
  employeeId: uuid("employee_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  managerId: uuid("manager_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  responseType: text("response_type").notNull(), // 'weekly_pulse', 'specific_interaction', 'project_feedback'
  interactionContext: text("interaction_context"), // 'one_on_one', 'team_meeting', 'performance_review', 'project_discussion'
  ratings: jsonb("ratings").notNull(), // Various leadership dimensions rated
  sentimentAnalysis: jsonb("sentiment_analysis"), // AI analysis of text responses
  textFeedback: text("text_feedback"),
  specificIncident: text("specific_incident"), // Details about specific interaction
  isAnonymous: boolean("is_anonymous").default(true),
  submissionDate: timestamp("submission_date").defaultNow(),
  quarter: text("quarter"), // "Q1 2024" for trend analysis
  tags: text("tags").array(), // For categorization
  createdAt: timestamp("created_at").defaultNow(),
});

export const managerCoachingInsights = pgTable("manager_coaching_insights", {
  id: uuid("id").primaryKey().defaultRandom(),
  managerId: uuid("manager_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  leadershipScore: decimal("leadership_score", { precision: 5, scale: 2 }).notNull(), // 0-100
  teamImpactScore: decimal("team_impact_score", { precision: 5, scale: 2 }).notNull(),
  strengths: jsonb("strengths").notNull(), // AI-identified leadership strengths
  improvementAreas: jsonb("improvement_areas").notNull(), // Areas needing development
  coachingRecommendations: jsonb("coaching_recommendations"), // Specific coaching suggestions
  riskAreas: jsonb("risk_areas"), // Leadership behaviors that could become problematic
  teamSentiment: jsonb("team_sentiment"), // How team feels about manager
  trendAnalysis: jsonb("trend_analysis"), // Performance trends over time
  benchmarkComparison: jsonb("benchmark_comparison"), // How manager compares to peers
  developmentPlan: jsonb("development_plan"), // Suggested development activities
  urgentIssues: jsonb("urgent_issues"), // Issues requiring immediate attention
  analysisDate: timestamp("analysis_date").defaultNow(),
  periodCovered: text("period_covered"), // "Q1 2024", "Last 90 days"
  confidenceLevel: decimal("confidence_level", { precision: 3, scale: 2 }).notNull(),
  hrReviewed: boolean("hr_reviewed").default(false),
  managerNotified: boolean("manager_notified").default(false),
  actionPlanCreated: boolean("action_plan_created").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// AI Analysis Logs for debugging and transparency
export const aiAnalysisLogs = pgTable("ai_analysis_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  analysisType: text("analysis_type").notNull(), // 'fairness', 'culture', 'burnout', 'role_fit', 'manager_coaching'
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  targetEntityType: text("target_entity_type"), // 'employee', 'department', 'organization', 'manager'
  targetEntityId: uuid("target_entity_id"),
  inputData: jsonb("input_data"), // What data was used for analysis
  aiResponse: jsonb("ai_response"), // Raw AI response
  processedResults: jsonb("processed_results"), // Processed and structured results
  processingTime: integer("processing_time"), // Time taken in milliseconds
  success: boolean("success").notNull(),
  errorMessage: text("error_message"),
  version: text("version").default("1.0"), // AI model/logic version for tracking
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schemas for AI-powered wellness features
export const insertFairnessRecordSchema = createInsertSchema(fairnessRecords).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertFairnessAlertSchema = createInsertSchema(fairnessAlerts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertCultureMetricSchema = createInsertSchema(cultureMetrics).omit({
  id: true,
  calculatedAt: true,
  createdAt: true,
});

export const insertCultureHeatmapZoneSchema = createInsertSchema(cultureHeatmapZones).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertBurnoutPredictionSchema = createInsertSchema(burnoutPredictions).omit({
  id: true,
  calculatedAt: true,
  createdAt: true,
  updatedAt: true,
});

export const insertStayInterviewSchema = createInsertSchema(stayInterviews).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertStayInterviewInsightSchema = createInsertSchema(stayInterviewInsights).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertRoleFitAnalysisSchema = createInsertSchema(roleFitAnalyses).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertCareerPathSchema = createInsertSchema(careerPaths).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSkillAssessmentSchema = createInsertSchema(skillAssessments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertManagerPulseResponseSchema = createInsertSchema(managerPulseResponses).omit({
  id: true,
  createdAt: true,
});

export const insertManagerCoachingInsightSchema = createInsertSchema(managerCoachingInsights).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAiAnalysisLogSchema = createInsertSchema(aiAnalysisLogs).omit({
  id: true,
  createdAt: true,
});

// Type exports for AI-powered wellness features
export type FairnessRecord = typeof fairnessRecords.$inferSelect;
export type InsertFairnessRecord = z.infer<typeof insertFairnessRecordSchema>;

export type FairnessAlert = typeof fairnessAlerts.$inferSelect;
export type InsertFairnessAlert = z.infer<typeof insertFairnessAlertSchema>;

export type CultureMetric = typeof cultureMetrics.$inferSelect;
export type InsertCultureMetric = z.infer<typeof insertCultureMetricSchema>;

export type CultureHeatmapZone = typeof cultureHeatmapZones.$inferSelect;
export type InsertCultureHeatmapZone = z.infer<typeof insertCultureHeatmapZoneSchema>;

export type BurnoutPrediction = typeof burnoutPredictions.$inferSelect;
export type InsertBurnoutPrediction = z.infer<typeof insertBurnoutPredictionSchema>;

export type StayInterview = typeof stayInterviews.$inferSelect;
export type InsertStayInterview = z.infer<typeof insertStayInterviewSchema>;

export type StayInterviewInsight = typeof stayInterviewInsights.$inferSelect;
export type InsertStayInterviewInsight = z.infer<typeof insertStayInterviewInsightSchema>;

export type RoleFitAnalysis = typeof roleFitAnalyses.$inferSelect;
export type InsertRoleFitAnalysis = z.infer<typeof insertRoleFitAnalysisSchema>;

export type CareerPath = typeof careerPaths.$inferSelect;
export type InsertCareerPath = z.infer<typeof insertCareerPathSchema>;

export type SkillAssessment = typeof skillAssessments.$inferSelect;
export type InsertSkillAssessment = z.infer<typeof insertSkillAssessmentSchema>;

export type ManagerPulseResponse = typeof managerPulseResponses.$inferSelect;
export type InsertManagerPulseResponse = z.infer<typeof insertManagerPulseResponseSchema>;

export type ManagerCoachingInsight = typeof managerCoachingInsights.$inferSelect;
export type InsertManagerCoachingInsight = z.infer<typeof insertManagerCoachingInsightSchema>;

export type AiAnalysisLog = typeof aiAnalysisLogs.$inferSelect;
export type InsertAiAnalysisLog = z.infer<typeof insertAiAnalysisLogSchema>;

// Anonymous Reports for AI Chat System
export const anonymousReports = pgTable("anonymous_reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  category: varchar("category", { length: 50 }).notNull(), // skills, workload, bullying, salary, culture, time, leadership, other
  shareWith: varchar("share_with", { length: 50 }).notNull(), // admin, branch_manager
  anonymousMode: boolean("anonymous_mode").default(true),
  conversationSummary: text("conversation_summary").notNull(),
  userBranch: uuid("user_branch").references(() => branches.id),
  userDepartment: uuid("user_department").references(() => departments.id),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  reportedByUserId: uuid("reported_by_user_id").references(() => users.id), // null if anonymous
  status: varchar("status", { length: 20 }).default("unread"), // unread, read
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at"),
  adminNotes: text("admin_notes"),
  reportDate: timestamp("report_date").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schema and types for anonymous reports
export const insertAnonymousReportSchema = createInsertSchema(anonymousReports).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type AnonymousReport = typeof anonymousReports.$inferSelect;
export type InsertAnonymousReport = z.infer<typeof insertAnonymousReportSchema>;

// User Profiles table - stores personal information and preferences for AI assistance
export const userProfiles = pgTable("user_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull().unique(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  
  // Personal Information
  personalInfo: jsonb("personal_info").default("{}"), // Name preferences, communication style, etc.
  workStyle: jsonb("work_style").default("{}"), // Preferred work methods, productivity patterns, etc.
  goals: jsonb("goals").default("{}"), // Professional goals, aspirations, targets
  interests: jsonb("interests").default("{}"), // Professional interests, learning preferences
  preferences: jsonb("preferences").default("{}"), // Meeting preferences, notification preferences, etc.
  
  // AI Context and Memory
  conversationHistory: jsonb("conversation_history").default("[]"), // Recent important conversations
  keyMemories: jsonb("key_memories").default("[]"), // Important facts to remember about user
  contextualNotes: text("contextual_notes"), // Free-form notes about the user
  
  // Interaction Patterns
  communicationStyle: text("communication_style").default("professional"), // formal, casual, professional, friendly
  responsePreference: text("response_preference").default("detailed"), // brief, detailed, balanced
  learningStyle: text("learning_style").default("visual"), // visual, auditory, kinesthetic, reading
  
  // Privacy and Sharing Settings
  privacyLevel: text("privacy_level").default("standard"), // minimal, standard, open
  shareWithTeam: boolean("share_with_team").default(false), // Allow team insights
  shareAnalytics: boolean("share_analytics").default(true), // Include in analytics
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertUserProfileSchema = createInsertSchema(userProfiles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type UserProfile = typeof userProfiles.$inferSelect;
export type InsertUserProfile = z.infer<typeof insertUserProfileSchema>;

// ====================
// SHOUTOUTS & CELEBRATIONS TABLES
// ====================

// Shoutouts table - stores manual and automated shoutouts/celebrations
export const shoutouts = pgTable("shoutouts", {
  id: uuid("id").primaryKey().defaultRandom(),
  recipientId: uuid("recipient_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  senderId: uuid("sender_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  type: text("type").notNull(), // 'achievement', 'birthday', 'anniversary', 'milestone', 'appreciation', 'performance'
  message: text("message").notNull(),
  reason: text("reason"), // Optional reason/achievement description
  isTeamWide: boolean("is_team_wide").default(false), // Whether this was shared with the team
  automated: boolean("automated").default(false), // Whether this was automatically generated
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertShoutoutSchema = createInsertSchema(shoutouts).omit({
  id: true,
  createdAt: true,
});

export type Shoutout = typeof shoutouts.$inferSelect;
export type InsertShoutout = z.infer<typeof insertShoutoutSchema>;

// Scheduled Celebrations table - stores future celebrations to be sent
export const scheduledCelebrations = pgTable("scheduled_celebrations", {
  id: uuid("id").primaryKey().defaultRandom(),
  recipientId: uuid("recipient_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  type: text("type").notNull(), // 'birthday', 'anniversary', 'custom'
  message: text("message").notNull(),
  scheduledDateTime: timestamp("scheduled_date_time").notNull(),
  sent: boolean("sent").default(false), // Track if the celebration has been sent
  sentAt: timestamp("sent_at"), // When it was actually sent
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertScheduledCelebrationSchema = createInsertSchema(scheduledCelebrations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type ScheduledCelebration = typeof scheduledCelebrations.$inferSelect;
export type InsertScheduledCelebration = z.infer<typeof insertScheduledCelebrationSchema>;

// ====================
// AI WORKBOARD SYSTEM (Real-time Manager Guidance)
// ====================

// Workboards table - AI-powered analysis, research, and planning for tasks and CRM
export const workboards = pgTable("workboards", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  
  // Link to task or CRM lead
  taskId: uuid("task_id").references(() => tasks.id, { onDelete: "cascade" }), // null if for CRM
  crmLeadId: uuid("crm_lead_id"), // Will link to CRM when available
  
  // Research and Analysis
  researchData: jsonb("research_data").default("[]"), // Array of research findings from web search
  relevantData: jsonb("relevant_data").default("{}"), // Key insights and competitive data
  
  // AI-Generated Plan
  plan: jsonb("plan").default("[]"), // Array of { id, title, description, completed, order }
  
  // Progress Tracking
  progressNotes: text("progress_notes").default(""), // User's progress updates
  progressEntries: jsonb("progress_entries").default("[]"), // Array of { timestamp, note, status }
  
  // AI Coaching
  managerSuggestions: jsonb("manager_suggestions").default("[]"), // Real-time suggestions from Aria
  lastAnalysisAt: timestamp("last_analysis_at"),
  
  status: text("status").notNull().default("active"), // active, archived, completed
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertWorkboardSchema = createInsertSchema(workboards).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type Workboard = typeof workboards.$inferSelect;
export type InsertWorkboard = z.infer<typeof insertWorkboardSchema>;

// ====================
// ARIA 360 VIRTUAL MANAGER SYSTEM
// ====================

// ARIA Knowledge Base - Company knowledge storage for training and guidance
export const ariaKnowledgeBase = pgTable("aria_knowledge_base", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }), // null = org-wide
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  
  // Content Details
  title: text("title").notNull(),
  description: text("description"),
  sourceType: text("source_type").notNull(), // 'file', 'website', 'manual', 'policy', 'faq', 'procedure'
  sourceUrl: text("source_url"), // URL if website
  fileName: text("file_name"), // Original file name if uploaded
  fileType: text("file_type"), // pdf, docx, txt, etc.
  fileData: text("file_data"), // Base64 encoded file or extracted text
  
  // Processed Content
  content: text("content").notNull(), // Extracted/processed text content
  summary: text("summary"), // AI-generated summary
  keywords: text("keywords").array(), // Extracted keywords for search
  category: text("category").notNull(), // 'company_info', 'policies', 'procedures', 'products', 'training', 'faq'
  
  // Metadata
  isActive: boolean("is_active").default(true),
  priority: integer("priority").default(1), // Higher priority = more important
  lastUpdated: timestamp("last_updated").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ARIA Training Modules - Training content for onboarding new staff
export const ariaTrainingModules = pgTable("aria_training_modules", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  
  // Module Details
  title: text("title").notNull(),
  description: text("description"),
  category: text("category").notNull(), // 'onboarding', 'skills', 'compliance', 'product', 'sales', 'operations'
  difficulty: text("difficulty").default("beginner"), // 'beginner', 'intermediate', 'advanced'
  estimatedDuration: integer("estimated_duration").default(30), // in minutes
  
  // Targeting
  targetRoles: text("target_roles").array(), // Which roles should take this
  targetDepartments: jsonb("target_departments"), // Which departments
  isRequired: boolean("is_required").default(false), // Mandatory training
  
  // Ordering and Status
  orderIndex: integer("order_index").default(0),
  isActive: boolean("is_active").default(true),
  status: text("status").default("draft"), // 'draft', 'active', 'archived'
  
  // Gamification
  pointsReward: integer("points_reward").default(100),
  badgeId: uuid("badge_id"), // Award badge on completion
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ARIA Training Lessons - Individual lessons within modules
export const ariaTrainingLessons = pgTable("aria_training_lessons", {
  id: uuid("id").primaryKey().defaultRandom(),
  moduleId: uuid("module_id").references(() => ariaTrainingModules.id, { onDelete: "cascade" }).notNull(),
  
  // Lesson Details
  title: text("title").notNull(),
  content: text("content").notNull(), // Markdown/rich text content
  lessonType: text("lesson_type").default("content"), // 'content', 'video', 'interactive', 'quiz'
  mediaUrl: text("media_url"), // Video or image URL
  
  // Interactive Elements
  interactiveElements: jsonb("interactive_elements"), // Buttons, simulations, etc.
  
  // Ordering
  orderIndex: integer("order_index").default(0),
  estimatedDuration: integer("estimated_duration").default(5), // in minutes
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ARIA Training Assessments - Tests and quizzes
export const ariaTrainingAssessments = pgTable("aria_training_assessments", {
  id: uuid("id").primaryKey().defaultRandom(),
  moduleId: uuid("module_id").references(() => ariaTrainingModules.id, { onDelete: "cascade" }).notNull(),
  
  // Assessment Details
  title: text("title").notNull(),
  description: text("description"),
  assessmentType: text("assessment_type").default("quiz"), // 'quiz', 'practical', 'scenario'
  
  // Questions - Array of { question, type, options[], correctAnswer, points }
  questions: jsonb("questions").notNull(),
  
  // Settings
  passingScore: integer("passing_score").default(70), // Percentage
  timeLimit: integer("time_limit"), // in minutes, null = no limit
  maxAttempts: integer("max_attempts").default(3),
  shuffleQuestions: boolean("shuffle_questions").default(true),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ARIA Training Sessions - User progress in training
export const ariaTrainingSessions = pgTable("aria_training_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  moduleId: uuid("module_id").references(() => ariaTrainingModules.id, { onDelete: "cascade" }).notNull(),
  
  // Progress Tracking
  status: text("status").default("not_started"), // 'not_started', 'in_progress', 'completed', 'failed'
  currentLessonIndex: integer("current_lesson_index").default(0),
  completedLessons: jsonb("completed_lessons").default("[]"), // Array of lesson IDs
  
  // Assessment Results
  assessmentAttempts: integer("assessment_attempts").default(0),
  bestScore: integer("best_score"),
  lastAttemptScore: integer("last_attempt_score"),
  assessmentAnswers: jsonb("assessment_answers"), // User's answers
  
  // Timing
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  timeSpent: integer("time_spent").default(0), // in seconds
  
  // Points and Rewards
  pointsEarned: integer("points_earned").default(0),
  badgeEarned: boolean("badge_earned").default(false),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ARIA Conversations - Store conversation history for context
export const ariaConversations = pgTable("aria_conversations", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  
  // Conversation Data
  sessionId: text("session_id").notNull(), // Group messages by session
  messages: jsonb("messages").default("[]"), // Array of { role, content, timestamp }
  
  // Context
  context: text("context"), // What the conversation was about
  summary: text("summary"), // AI-generated summary of conversation
  
  // Analytics
  messageCount: integer("message_count").default(0),
  tokensUsed: integer("tokens_used").default(0),
  
  // Status
  isActive: boolean("is_active").default(true),
  lastMessageAt: timestamp("last_message_at").defaultNow(),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ARIA Task Recommendations - Smart task assignment suggestions
export const ariaTaskRecommendations = pgTable("aria_task_recommendations", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  requestedBy: uuid("requested_by").references(() => users.id, { onDelete: "set null" }),
  
  // Task Details (crafted by ARIA)
  taskTitle: text("task_title").notNull(),
  taskDescription: text("task_description").notNull(),
  taskType: text("task_type").notNull(), // 'operations', 'sales'
  taskDifficulty: text("task_difficulty").default("Medium"),
  taskPriority: text("task_priority").default("Medium"),
  suggestedDueDate: timestamp("suggested_due_date"),
  estimatedHours: decimal("estimated_hours", { precision: 5, scale: 2 }),
  
  // Assignment Recommendation
  recommendedAssigneeId: uuid("recommended_assignee_id").references(() => users.id),
  alternativeAssignees: jsonb("alternative_assignees"), // Array of { userId, score, reason }
  
  // ARIA's Analysis
  assignmentReason: text("assignment_reason"), // Why this person
  workloadAnalysis: jsonb("workload_analysis"), // Workload data used
  skillMatch: jsonb("skill_match"), // Skill analysis
  confidenceScore: decimal("confidence_score", { precision: 3, scale: 2 }).default("0.85"),
  
  // Original Request
  originalRequest: text("original_request"), // User's original input
  
  // Status
  status: text("status").default("pending"), // 'pending', 'approved', 'rejected', 'executed'
  executedTaskId: uuid("executed_task_id").references(() => tasks.id),
  approvedBy: uuid("approved_by").references(() => users.id),
  approvedAt: timestamp("approved_at"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ARIA Employee Skills Profile - Enhanced profile for intelligent assignment
export const ariaEmployeeProfiles = pgTable("aria_employee_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull().unique(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  
  // Skills and Competencies
  skills: jsonb("skills").default("[]"), // Array of { name, level, verified, source }
  certifications: jsonb("certifications").default("[]"), // Array of { name, issuer, date, expiry }
  strengths: text("strengths").array(),
  areasForGrowth: text("areas_for_growth").array(),
  
  // Location and Availability
  location: text("location"),
  timezone: text("timezone"),
  workSchedule: jsonb("work_schedule"), // { monday: { start, end }, ... }
  availabilityStatus: text("availability_status").default("available"), // 'available', 'busy', 'away', 'overloaded'
  
  // Workload Metrics (updated regularly)
  currentWorkload: integer("current_workload").default(0), // Number of active tasks
  averageTasksPerWeek: decimal("average_tasks_per_week", { precision: 5, scale: 2 }),
  avgCompletionTime: decimal("avg_completion_time", { precision: 5, scale: 2 }), // in hours
  onTimeCompletionRate: decimal("on_time_completion_rate", { precision: 5, scale: 2 }),
  qualityScore: decimal("quality_score", { precision: 3, scale: 2 }), // 0-1.00
  
  // Performance Insights
  taskPreferences: jsonb("task_preferences"), // What types of tasks they excel at
  peakProductivityHours: jsonb("peak_productivity_hours"), // When they're most productive
  collaborationScore: decimal("collaboration_score", { precision: 3, scale: 2 }),
  
  // AI-Generated Insights
  ariaInsights: jsonb("aria_insights"), // AI observations about this employee
  lastAnalyzedAt: timestamp("last_analyzed_at"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schemas for ARIA 360 tables
export const insertAriaKnowledgeBaseSchema = createInsertSchema(ariaKnowledgeBase).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastUpdated: true,
});

export const insertAriaTrainingModuleSchema = createInsertSchema(ariaTrainingModules).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAriaTrainingLessonSchema = createInsertSchema(ariaTrainingLessons).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAriaTrainingAssessmentSchema = createInsertSchema(ariaTrainingAssessments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAriaTrainingSessionSchema = createInsertSchema(ariaTrainingSessions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAriaConversationSchema = createInsertSchema(ariaConversations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAriaTaskRecommendationSchema = createInsertSchema(ariaTaskRecommendations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAriaEmployeeProfileSchema = createInsertSchema(ariaEmployeeProfiles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Type exports for ARIA 360 tables
export type AriaKnowledgeBase = typeof ariaKnowledgeBase.$inferSelect;
export type InsertAriaKnowledgeBase = z.infer<typeof insertAriaKnowledgeBaseSchema>;

export type AriaTrainingModule = typeof ariaTrainingModules.$inferSelect;
export type InsertAriaTrainingModule = z.infer<typeof insertAriaTrainingModuleSchema>;

export type AriaTrainingLesson = typeof ariaTrainingLessons.$inferSelect;
export type InsertAriaTrainingLesson = z.infer<typeof insertAriaTrainingLessonSchema>;

export type AriaTrainingAssessment = typeof ariaTrainingAssessments.$inferSelect;
export type InsertAriaTrainingAssessment = z.infer<typeof insertAriaTrainingAssessmentSchema>;

export type AriaTrainingSession = typeof ariaTrainingSessions.$inferSelect;
export type InsertAriaTrainingSession = z.infer<typeof insertAriaTrainingSessionSchema>;

export type AriaConversation = typeof ariaConversations.$inferSelect;
export type InsertAriaConversation = z.infer<typeof insertAriaConversationSchema>;

export type AriaTaskRecommendation = typeof ariaTaskRecommendations.$inferSelect;
export type InsertAriaTaskRecommendation = z.infer<typeof insertAriaTaskRecommendationSchema>;

export type AriaEmployeeProfile = typeof ariaEmployeeProfiles.$inferSelect;
export type InsertAriaEmployeeProfile = z.infer<typeof insertAriaEmployeeProfileSchema>;

// ====================
// ARIA 360 VIRTUAL MANAGER - ADVANCED SYSTEM
// ====================

// ARIA Action Logs - Records everything ARIA does
export const ariaActionLogs = pgTable("aria_action_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  
  // Who was involved
  initiatedBy: uuid("initiated_by").references(() => users.id, { onDelete: "set null" }), // User who triggered or ARIA itself
  targetUserId: uuid("target_user_id").references(() => users.id, { onDelete: "set null" }), // User affected
  approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }), // If approval was required
  
  // Action Details
  actionType: text("action_type").notNull(), // 'task_created', 'task_assigned', 'task_reassigned', 'survey_sent', 'alert_generated', 'approval_requested', 'game_suggested', 'break_suggested', 'workload_adjusted', 'lead_scored', 'meeting_scheduled', 'report_generated'
  actionCategory: text("action_category").notNull(), // 'tasks', 'surveys', 'alerts', 'approvals', 'gamification', 'wellness', 'crm', 'meetings', 'reports', 'training'
  description: text("description").notNull(), // Human-readable description
  
  // Context and Data
  inputData: jsonb("input_data"), // What triggered this action
  outputData: jsonb("output_data"), // What ARIA produced
  relatedEntityType: text("related_entity_type"), // 'task', 'user', 'lead', 'meeting', 'survey'
  relatedEntityId: uuid("related_entity_id"),
  
  // AI Reasoning
  ariaReasoning: text("aria_reasoning"), // Why ARIA made this decision
  confidenceScore: decimal("confidence_score", { precision: 3, scale: 2 }),
  
  // Status and Outcome
  status: text("status").notNull().default("completed"), // 'pending', 'completed', 'failed', 'cancelled', 'awaiting_approval'
  outcome: text("outcome"), // Result of the action
  errorMessage: text("error_message"), // If failed
  
  // Metadata
  wasAutomatic: boolean("was_automatic").default(false), // Was this automatic or user-requested?
  requiresApproval: boolean("requires_approval").default(false),
  approvalStatus: text("approval_status"), // 'pending', 'approved', 'rejected'
  
  createdAt: timestamp("created_at").defaultNow(),
  completedAt: timestamp("completed_at"),
});

// ARIA Approval Queue - Manager approval requests
export const ariaApprovalQueue = pgTable("aria_approval_queue", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  
  // Who should approve
  requestedForId: uuid("requested_for_id").references(() => users.id, { onDelete: "cascade" }).notNull(), // Manager who should approve
  requestedForRole: text("requested_for_role"), // Role of the approver
  
  // Request Details
  requestType: text("request_type").notNull(), // 'task_reassignment', 'workload_adjustment', 'time_off', 'survey_deployment', 'training_assignment', 'performance_alert', 'team_restructure'
  title: text("title").notNull(), // Brief title
  description: text("description").notNull(), // Detailed description
  urgency: text("urgency").default("normal"), // 'low', 'normal', 'high', 'critical'
  
  // What ARIA wants to do
  proposedAction: jsonb("proposed_action").notNull(), // The action to execute if approved
  ariaReasoning: text("aria_reasoning"), // Why ARIA suggests this
  
  // Affected parties
  affectedUserIds: jsonb("affected_user_ids"), // Users who will be affected
  
  // Visual preview data (for showing in UI)
  previewData: jsonb("preview_data"), // Charts, metrics, etc. to show manager
  
  // Status
  status: text("status").notNull().default("pending"), // 'pending', 'approved', 'rejected', 'expired', 'auto_approved'
  responseNote: text("response_note"), // Manager's note when approving/rejecting
  
  // Timing
  expiresAt: timestamp("expires_at"), // Auto-expire if not acted on
  respondedAt: timestamp("responded_at"),
  respondedBy: uuid("responded_by").references(() => users.id, { onDelete: "set null" }),
  
  // Link to action log
  actionLogId: uuid("action_log_id").references(() => ariaActionLogs.id, { onDelete: "set null" }),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ARIA Surveys - Surveys created by ARIA
export const ariaSurveys = pgTable("aria_surveys", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }), // null if auto-created by ARIA
  
  // Survey Details
  title: text("title").notNull(),
  description: text("description"),
  purpose: text("purpose"), // Why this survey was created
  surveyType: text("survey_type").notNull(), // 'pulse', 'engagement', 'feedback', 'burnout', 'satisfaction', 'custom'
  
  // Questions - Array of { id, question, type, options[], required }
  questions: jsonb("questions").notNull(),
  
  // Targeting
  targetAudience: text("target_audience").notNull(), // 'all', 'department', 'role', 'specific_users'
  targetUserIds: jsonb("target_user_ids"), // Specific user IDs if targeted
  targetRoles: text("target_roles").array(),
  targetDepartments: jsonb("target_departments"),
  
  // Settings
  isAnonymous: boolean("is_anonymous").default(true),
  allowMultipleResponses: boolean("allow_multiple_responses").default(false),
  
  // Status
  status: text("status").notNull().default("draft"), // 'draft', 'active', 'closed', 'archived'
  
  // Timing
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  
  // Analytics
  responseCount: integer("response_count").default(0),
  completionRate: decimal("completion_rate", { precision: 5, scale: 2 }),
  
  // AI Analysis
  aiAnalysis: jsonb("ai_analysis"), // ARIA's analysis of responses
  aiInsights: text("ai_insights").array(), // Key insights
  aiRecommendations: text("ai_recommendations").array(), // What to do based on results
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ARIA Survey Responses - Individual responses to surveys
export const ariaSurveyResponses = pgTable("aria_survey_responses", {
  id: uuid("id").primaryKey().defaultRandom(),
  surveyId: uuid("survey_id").references(() => ariaSurveys.id, { onDelete: "cascade" }).notNull(),
  
  // Respondent (nullable if anonymous)
  respondentId: uuid("respondent_id").references(() => users.id, { onDelete: "set null" }),
  isAnonymous: boolean("is_anonymous").default(false),
  
  // Response Data - { questionId: answer }
  responses: jsonb("responses").notNull(),
  
  // Metadata
  completedAt: timestamp("completed_at"),
  timeSpent: integer("time_spent"), // seconds
  
  // AI Analysis of this response
  sentimentScore: decimal("sentiment_score", { precision: 3, scale: 2 }), // -1 to 1
  keyThemes: text("key_themes").array(),
  
  createdAt: timestamp("created_at").defaultNow(),
});

// ARIA Proactive Alerts - Detected issues and suggestions
export const ariaProactiveAlerts = pgTable("aria_proactive_alerts", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  
  // Who this alert is for
  targetUserId: uuid("target_user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  aboutUserId: uuid("about_user_id").references(() => users.id, { onDelete: "set null" }), // If alert is about another user
  
  // Alert Details
  alertType: text("alert_type").notNull(), // 'burnout_risk', 'overdue_task', 'cold_lead', 'low_engagement', 'deadline_approaching', 'workload_imbalance', 'performance_drop', 'conflict_detected', 'achievement_unlocked', 'suggestion'
  alertCategory: text("alert_category").notNull(), // 'wellness', 'tasks', 'crm', 'performance', 'team', 'gamification'
  severity: text("severity").notNull().default("info"), // 'info', 'warning', 'critical'
  
  // Content
  title: text("title").notNull(),
  message: text("message").notNull(),
  
  // Suggested Action
  suggestedAction: text("suggested_action"),
  actionData: jsonb("action_data"), // Data needed to execute action
  
  // If this leads to an approval request
  requiresApproval: boolean("requires_approval").default(false),
  approvalQueueId: uuid("approval_queue_id").references(() => ariaApprovalQueue.id, { onDelete: "set null" }),
  
  // Visual data (charts, metrics to show)
  visualData: jsonb("visual_data"),
  
  // Status
  status: text("status").notNull().default("unread"), // 'unread', 'read', 'acted', 'dismissed', 'expired'
  userResponse: text("user_response"), // 'accepted', 'rejected', 'snoozed'
  
  // Metadata
  detectedAt: timestamp("detected_at").defaultNow(),
  readAt: timestamp("read_at"),
  actedAt: timestamp("acted_at"),
  expiresAt: timestamp("expires_at"),
  
  createdAt: timestamp("created_at").defaultNow(),
});

// Advertisement Banners - Rotating banners for sidebar
export const advertisementBanners = pgTable("advertisement_banners", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  
  // Banner Content
  title: text("title").notNull(),
  description: text("description"),
  imageUrl: text("image_url").notNull(), // URL to the banner image
  linkUrl: text("link_url"), // Optional click-through URL
  buttonText: text("button_text").default("Learn More"),
  
  // Display Settings
  isActive: boolean("is_active").default(true),
  priority: integer("priority").default(0), // Higher priority = shown first
  displayOrder: integer("display_order").default(0),
  
  // Scheduling
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  
  // Tracking
  impressions: integer("impressions").default(0),
  clicks: integer("clicks").default(0),
  
  // Metadata
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAdvertisementBannerSchema = createInsertSchema(advertisementBanners).omit({
  id: true,
  impressions: true,
  clicks: true,
  createdAt: true,
  updatedAt: true,
});

export type AdvertisementBanner = typeof advertisementBanners.$inferSelect;
export type InsertAdvertisementBanner = z.infer<typeof insertAdvertisementBannerSchema>;

// Insert schemas for new ARIA tables
export const insertAriaActionLogSchema = createInsertSchema(ariaActionLogs).omit({
  id: true,
  createdAt: true,
  completedAt: true,
});

export const insertAriaApprovalQueueSchema = createInsertSchema(ariaApprovalQueue).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAriaSurveySchema = createInsertSchema(ariaSurveys).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAriaSurveyResponseSchema = createInsertSchema(ariaSurveyResponses).omit({
  id: true,
  createdAt: true,
});

export const insertAriaProactiveAlertSchema = createInsertSchema(ariaProactiveAlerts).omit({
  id: true,
  createdAt: true,
  detectedAt: true,
});

// Type exports for new ARIA tables
export type AriaActionLog = typeof ariaActionLogs.$inferSelect;
export type InsertAriaActionLog = z.infer<typeof insertAriaActionLogSchema>;

export type AriaApprovalQueue = typeof ariaApprovalQueue.$inferSelect;
export type InsertAriaApprovalQueue = z.infer<typeof insertAriaApprovalQueueSchema>;

export type AriaSurvey = typeof ariaSurveys.$inferSelect;
export type InsertAriaSurvey = z.infer<typeof insertAriaSurveySchema>;

export type AriaSurveyResponse = typeof ariaSurveyResponses.$inferSelect;
export type InsertAriaSurveyResponse = z.infer<typeof insertAriaSurveyResponseSchema>;

export type AriaProactiveAlert = typeof ariaProactiveAlerts.$inferSelect;
export type InsertAriaProactiveAlert = z.infer<typeof insertAriaProactiveAlertSchema>;

// ARIA Reminders - User-requested reminders via ARIA
export const ariaReminders = pgTable("aria_reminders", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  
  // Reminder content
  message: text("message").notNull(),
  context: text("context"), // Additional context about what to remind
  
  // When to remind
  remindAt: timestamp("remind_at").notNull(),
  timezone: text("timezone").default("Europe/London"),
  
  // Recurrence
  isRecurring: boolean("is_recurring").default(false),
  recurrencePattern: text("recurrence_pattern"), // 'daily', 'weekly', 'monthly', 'custom'
  recurrenceEndDate: timestamp("recurrence_end_date"),
  
  // Delivery
  deliveryChannels: jsonb("delivery_channels").$type<string[]>().default(['in_app']), // ['in_app', 'telegram', 'email']
  
  // Status
  status: text("status").default("pending"), // 'pending', 'sent', 'cancelled'
  lastSentAt: timestamp("last_sent_at"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAriaReminderSchema = createInsertSchema(ariaReminders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastSentAt: true,
});

export type AriaReminder = typeof ariaReminders.$inferSelect;
export type InsertAriaReminder = z.infer<typeof insertAriaReminderSchema>;

// ====================
// USER INTEGRATIONS (Connected Apps)
// ====================

// User Integrations table - stores OAuth tokens for connected apps
export const userIntegrations = pgTable("user_integrations", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  provider: text("provider").notNull(), // 'gmail', 'google-calendar', 'outlook', 'asana'
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  tokenType: text("token_type").default("Bearer"),
  scope: text("scope"), // OAuth scopes granted
  expiresAt: timestamp("expires_at"),
  isConnected: boolean("is_connected").default(false),
  accountEmail: text("account_email"), // Email of the connected account
  accountName: text("account_name"), // Display name of the connected account
  lastSyncedAt: timestamp("last_synced_at"),
  metadata: jsonb("metadata"), // Additional provider-specific data
  connectedAt: timestamp("connected_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  userProviderUnique: uniqueIndex("user_provider_unique").on(table.userId, table.provider),
}));

export const insertUserIntegrationSchema = createInsertSchema(userIntegrations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type UserIntegration = typeof userIntegrations.$inferSelect;
export type InsertUserIntegration = z.infer<typeof insertUserIntegrationSchema>;

// ====================
// TELEGRAM BOT INTEGRATION
// ====================

export const telegramAccounts = pgTable("telegram_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  telegramUserId: text("telegram_user_id").notNull().unique(),
  telegramChatId: text("telegram_chat_id").notNull(),
  telegramUsername: text("telegram_username"),
  telegramFirstName: text("telegram_first_name"),
  verificationToken: text("verification_token"),
  verificationExpiry: timestamp("verification_expiry"),
  status: text("status").notNull().default("pending"), // pending, active, disabled
  notificationPrefs: jsonb("notification_prefs").default('{"tasks": true, "meetings": true, "announcements": true, "burnout": true, "approvals": true}'),
  linkedAt: timestamp("linked_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertTelegramAccountSchema = createInsertSchema(telegramAccounts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type TelegramAccount = typeof telegramAccounts.$inferSelect;
export type InsertTelegramAccount = z.infer<typeof insertTelegramAccountSchema>;

export const telegramMessageLogs = pgTable("telegram_message_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  telegramAccountId: uuid("telegram_account_id").references(() => telegramAccounts.id, { onDelete: "cascade" }),
  telegramChatId: text("telegram_chat_id").notNull(),
  direction: text("direction").notNull(), // incoming, outgoing
  messageType: text("message_type").notNull(), // command, notification, response, error
  messageText: text("message_text"),
  intentType: text("intent_type"), // For incoming commands
  payload: jsonb("payload"), // Full message data
  status: text("status").notNull().default("sent"), // sent, delivered, read, failed
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertTelegramMessageLogSchema = createInsertSchema(telegramMessageLogs).omit({
  id: true,
  createdAt: true,
});

export type TelegramMessageLog = typeof telegramMessageLogs.$inferSelect;
export type InsertTelegramMessageLog = z.infer<typeof insertTelegramMessageLogSchema>;

// ====================
// ARIA UNIVERSAL COMMAND SYSTEM
// ====================

// Supported intent types
export const CommandIntentTypes = [
  'create_task',
  'assign_task', 
  'schedule_meeting',
  'do_research',
  'add_user',
  'create_lead',
  'update_lead',
  'send_message',
  'create_survey',
  'generate_report',
  'analyze_performance',
  'get_insights',
  'manage_workload',
  'unknown'
] as const;

export type CommandIntentType = typeof CommandIntentTypes[number];

// Slot definitions for each intent
export const CommandSlotSchema = z.object({
  name: z.string(),
  value: z.any().optional(),
  required: z.boolean(),
  type: z.enum(['string', 'date', 'time', 'user', 'priority', 'number', 'boolean', 'array', 'duration']),
  description: z.string(),
  options: z.array(z.string()).optional(),
});

export type CommandSlot = z.infer<typeof CommandSlotSchema>;

// Intent analysis result
export const CommandIntentSchema = z.object({
  intentId: z.enum(CommandIntentTypes),
  confidence: z.number().min(0).max(1),
  originalMessage: z.string(),
  requiredSlots: z.array(CommandSlotSchema),
  providedSlots: z.record(z.any()),
  missingSlots: z.array(z.string()),
  canExecuteImmediately: z.boolean(),
  clarifyingQuestions: z.array(z.string()).optional(),
  suggestedDefaults: z.record(z.any()).optional(),
});

export type CommandIntent = z.infer<typeof CommandIntentSchema>;

// Command execution result
export const CommandExecutionResultSchema = z.object({
  success: z.boolean(),
  intentId: z.string(),
  action: z.string(),
  message: z.string(),
  createdEntity: z.object({
    type: z.string(),
    id: z.string(),
    name: z.string().optional(),
  }).optional(),
  needsMoreInfo: z.boolean().default(false),
  followUpQuestions: z.array(z.string()).optional(),
});

export type CommandExecutionResult = z.infer<typeof CommandExecutionResultSchema>;

// Conversation state for multi-turn commands
export const CommandConversationStateSchema = z.object({
  sessionId: z.string(),
  currentIntent: CommandIntentSchema.optional(),
  collectedSlots: z.record(z.any()),
  messageHistory: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string(),
    timestamp: z.number(),
  })),
  status: z.enum(['gathering_info', 'ready_to_execute', 'executed', 'cancelled']),
});

export type CommandConversationState = z.infer<typeof CommandConversationStateSchema>;

// ====================
// ARIA UNIFIED ISSUES SYSTEM
// ====================

// Unified issues table - consolidates internal and external tool issues
export const ariaUnifiedIssues = pgTable("aria_unified_issues", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  
  // Owner tracking - the user who owns this issue (for external tools, the person who connected)
  ownerUserId: uuid("owner_user_id").references(() => users.id, { onDelete: "cascade" }), // null for org-wide internal issues
  
  // Source tracking
  source: text("source").notNull(), // 'internal', 'asana', 'gmail', 'google-calendar', 'outlook'
  externalId: text("external_id"), // ID from external system (task ID, email ID, etc.)
  
  // Issue classification
  issueType: text("issue_type").notNull(), // 'overdue_task', 'burnout_risk', 'workload_imbalance', 'urgent_email', 'meeting_conflict', 'stalled_project', 'cold_lead', etc.
  severity: text("severity").default("medium"), // 'low', 'medium', 'high', 'critical'
  
  // Issue details
  title: text("title").notNull(),
  description: text("description"),
  contextJson: jsonb("context_json"), // Full context data for AI processing
  
  // Affected entities
  affectedUserId: uuid("affected_user_id").references(() => users.id, { onDelete: "set null" }),
  affectedEntityType: text("affected_entity_type"), // 'task', 'lead', 'meeting', 'email', 'user'
  affectedEntityId: text("affected_entity_id"),
  
  // Status workflow
  status: text("status").default("detected"), // 'detected', 'acknowledged', 'in_progress', 'resolved', 'dismissed', 'auto_resolved'
  acknowledgedBy: uuid("acknowledged_by").references(() => users.id, { onDelete: "set null" }),
  acknowledgedAt: timestamp("acknowledged_at"),
  
  // Resolution tracking
  resolutionType: text("resolution_type"), // 'manual', 'auto_executed', 'dismissed'
  resolutionAction: text("resolution_action"), // JSON of action taken
  resolvedAt: timestamp("resolved_at"),
  
  // Recommended actions
  recommendedActions: jsonb("recommended_actions"), // Array of possible actions ARIA can take
  autoExecutable: boolean("auto_executable").default(false), // Can ARIA execute after acknowledge?
  
  // Timestamps
  detectedAt: timestamp("detected_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Track actions taken on issues
export const ariaIssueActions = pgTable("aria_issue_actions", {
  id: uuid("id").primaryKey().defaultRandom(),
  issueId: uuid("issue_id").references(() => ariaUnifiedIssues.id, { onDelete: "cascade" }).notNull(),
  
  actionType: text("action_type").notNull(), // 'reassign_task', 'reassign_lead', 'send_reminder', 'schedule_meeting', 'flag_for_review'
  actionPayload: jsonb("action_payload"), // Parameters for the action
  
  status: text("status").default("pending"), // 'pending', 'executing', 'completed', 'failed'
  executedBy: text("executed_by"), // 'aria_auto' or user ID
  executedAt: timestamp("executed_at"),
  
  result: jsonb("result"), // Outcome of action
  errorMessage: text("error_message"),
  
  createdAt: timestamp("created_at").defaultNow(),
});

// Track external tool sync status
export const ariaExternalSyncStatus = pgTable("aria_external_sync_status", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  
  provider: text("provider").notNull(), // 'asana', 'gmail', 'google-calendar', 'outlook'
  lastSyncAt: timestamp("last_sync_at"),
  nextSyncAt: timestamp("next_sync_at"),
  syncStatus: text("sync_status").default("idle"), // 'idle', 'syncing', 'error'
  
  lastError: text("last_error"),
  itemsFound: integer("items_found").default(0),
  issuesCreated: integer("issues_created").default(0),
  
  syncConfig: jsonb("sync_config"), // Provider-specific sync settings
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schemas
export const insertAriaUnifiedIssueSchema = createInsertSchema(ariaUnifiedIssues).omit({
  id: true,
  detectedAt: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAriaIssueActionSchema = createInsertSchema(ariaIssueActions).omit({
  id: true,
  createdAt: true,
});

export const insertAriaExternalSyncStatusSchema = createInsertSchema(ariaExternalSyncStatus).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Type exports
export type AriaUnifiedIssue = typeof ariaUnifiedIssues.$inferSelect;
export type InsertAriaUnifiedIssue = z.infer<typeof insertAriaUnifiedIssueSchema>;

export type AriaIssueAction = typeof ariaIssueActions.$inferSelect;
export type InsertAriaIssueAction = z.infer<typeof insertAriaIssueActionSchema>;

export type AriaExternalSyncStatus = typeof ariaExternalSyncStatus.$inferSelect;
export type InsertAriaExternalSyncStatus = z.infer<typeof insertAriaExternalSyncStatusSchema>;

// =============================================================================
// ARIA AUTONOMY SYSTEM - Direct employee engagement before manager escalation
// =============================================================================

// ARIA Employee Engagements - Direct chats between ARIA and employees for issue resolution
export const ariaEmployeeEngagements = pgTable("aria_employee_engagements", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  
  // The employee ARIA is engaging with
  employeeId: uuid("employee_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  
  // Link to the issue being addressed (if any)
  issueId: uuid("issue_id").references(() => ariaUnifiedIssues.id, { onDelete: "set null" }),
  
  // Conversation context
  engagementType: text("engagement_type").notNull(), // 'workload_check', 'task_help', 'collaboration_request', 'burnout_check', 'performance_feedback'
  subject: text("subject").notNull(),
  
  // Status tracking
  status: text("status").default("active"), // 'active', 'resolved', 'escalated', 'dismissed'
  outcome: text("outcome"), // 'resolved_by_employee', 'help_accepted', 'help_declined', 'escalated_to_manager', 'task_redistributed'
  
  // Resolution tracking
  resolvedAt: timestamp("resolved_at"),
  escalatedToManagerId: uuid("escalated_to_manager_id").references(() => users.id),
  escalatedAt: timestamp("escalated_at"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ARIA Engagement Messages - Individual messages in ARIA-employee engagements
export const ariaEngagementMessages = pgTable("aria_engagement_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  engagementId: uuid("engagement_id").references(() => ariaEmployeeEngagements.id, { onDelete: "cascade" }).notNull(),
  
  // Who sent the message
  senderType: text("sender_type").notNull(), // 'aria', 'employee'
  senderId: uuid("sender_id"), // null for ARIA, user ID for employee
  
  // Message content
  content: text("content").notNull(),
  messageType: text("message_type").default("text"), // 'text', 'action_prompt', 'action_response', 'system'
  
  // For action prompts (e.g., "Do you need help?")
  actionOptions: jsonb("action_options"), // [{label: "Yes, I need help", value: "accept_help"}, ...]
  selectedAction: text("selected_action"), // The action the employee chose
  
  // Metadata
  metadata: jsonb("metadata"), // Additional context like task IDs, suggested collaborators, etc.
  
  createdAt: timestamp("created_at").defaultNow(),
});

// Task Collaborators - Track collaboration invitations for subtasks
export const taskCollaborators = pgTable("task_collaborators", {
  id: uuid("id").primaryKey().defaultRandom(),
  
  // The task being collaborated on
  taskId: uuid("task_id").references(() => tasks.id, { onDelete: "cascade" }).notNull(),
  subtaskId: uuid("subtask_id"), // If collaboration is for a specific subtask
  
  // The invited collaborator
  collaboratorId: uuid("collaborator_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  
  // Who invited them (can be ARIA or another user)
  invitedBy: text("invited_by").notNull(), // 'aria' or user ID
  invitedByUserId: uuid("invited_by_user_id").references(() => users.id, { onDelete: "set null" }),
  
  // Invitation details
  invitationMessage: text("invitation_message"),
  
  // Match score - why this person was selected
  matchScore: integer("match_score"), // 0-100 based on availability, skills, workload
  matchReasons: jsonb("match_reasons"), // [{factor: 'low_workload', weight: 30}, {factor: 'skill_match', weight: 50}, ...]
  
  // Status
  status: text("status").default("pending"), // 'pending', 'accepted', 'declined', 'completed'
  responseMessage: text("response_message"), // Optional message from collaborator
  respondedAt: timestamp("responded_at"),
  
  // Contribution tracking
  contribution: text("contribution"), // Description of what they contributed
  completedAt: timestamp("completed_at"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ARIA Stability Scans - Track periodic stability scans like antivirus
export const ariaStabilityScans = pgTable("aria_stability_scans", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  
  // Scan metadata
  scanType: text("scan_type").notNull(), // 'quick', 'full', 'scheduled'
  triggeredBy: text("triggered_by").notNull(), // 'aria_auto', 'manager', user ID
  
  // Scan results
  status: text("status").default("running"), // 'running', 'completed', 'failed'
  startedAt: timestamp("started_at").defaultNow(),
  completedAt: timestamp("completed_at"),
  
  // Issue counts
  issuesDetected: integer("issues_detected").default(0),
  issuesAutoResolved: integer("issues_auto_resolved").default(0),
  issuesRequiringAttention: integer("issues_requiring_attention").default(0),
  issuesEscalatedToManager: integer("issues_escalated_to_manager").default(0),
  
  // Detailed results
  scanResults: jsonb("scan_results"), // Detailed breakdown of what was found
  
  // Team health metrics at scan time
  teamHealthScore: integer("team_health_score"), // 0-100
  workloadBalance: integer("workload_balance"), // 0-100 (100 = perfectly balanced)
  burnoutRiskLevel: text("burnout_risk_level"), // 'low', 'medium', 'high'
  
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schemas for autonomy system tables
export const insertAriaEmployeeEngagementSchema = createInsertSchema(ariaEmployeeEngagements).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAriaEngagementMessageSchema = createInsertSchema(ariaEngagementMessages).omit({
  id: true,
  createdAt: true,
});

export const insertTaskCollaboratorSchema = createInsertSchema(taskCollaborators).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAriaStabilityScanSchema = createInsertSchema(ariaStabilityScans).omit({
  id: true,
  createdAt: true,
});

// Type exports for autonomy system tables
export type AriaEmployeeEngagement = typeof ariaEmployeeEngagements.$inferSelect;
export type InsertAriaEmployeeEngagement = z.infer<typeof insertAriaEmployeeEngagementSchema>;

export type AriaEngagementMessage = typeof ariaEngagementMessages.$inferSelect;
export type InsertAriaEngagementMessage = z.infer<typeof insertAriaEngagementMessageSchema>;

export type TaskCollaborator = typeof taskCollaborators.$inferSelect;
export type InsertTaskCollaborator = z.infer<typeof insertTaskCollaboratorSchema>;

export type AriaStabilityScan = typeof ariaStabilityScans.$inferSelect;
export type InsertAriaStabilityScan = z.infer<typeof insertAriaStabilityScanSchema>;

// ARIA Workload Interventions - Track ARIA's work balancing activity for stability graph
export const ariaWorkloadInterventions = pgTable("aria_workload_interventions", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  
  // What type of intervention
  interventionType: text("intervention_type").notNull(), // 'task_redistribution', 'collaboration_invite', 'workload_conversation', 'deadline_extension', 'priority_adjustment'
  
  // Details
  employeeId: uuid("employee_id").references(() => users.id, { onDelete: "set null" }), // Employee affected
  taskId: uuid("task_id").references(() => tasks.id, { onDelete: "set null" }), // Task involved (if any)
  
  // Outcome
  status: text("status").default("initiated"), // 'initiated', 'in_progress', 'completed', 'declined'
  outcome: text("outcome"), // Brief description of what happened
  
  // Trigger context
  triggeredBy: text("triggered_by").notNull(), // 'smart_suggestion', 'proactive_scan', 'employee_request'
  suggestionId: text("suggestion_id"), // ID of the smart suggestion that triggered this
  
  createdAt: timestamp("created_at").defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const insertAriaWorkloadInterventionSchema = createInsertSchema(ariaWorkloadInterventions).omit({
  id: true,
  createdAt: true,
});

export type AriaWorkloadIntervention = typeof ariaWorkloadInterventions.$inferSelect;
export type InsertAriaWorkloadIntervention = z.infer<typeof insertAriaWorkloadInterventionSchema>;

// User Notifications - Unified in-app notification feed for the bell icon
export const userNotifications = pgTable("user_notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  
  // Notification content
  title: text("title").notNull(),
  message: text("message").notNull(),
  category: text("category").notNull(), // 'work_assignment', 'task_update', 'announcement', 'system'
  
  // Optional action
  actionUrl: text("action_url"),
  
  // Status
  readAt: timestamp("read_at"),
  
  // Metadata
  metadata: jsonb("metadata"),
  
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserNotificationSchema = createInsertSchema(userNotifications).omit({
  id: true,
  createdAt: true,
  readAt: true,
});

export type UserNotification = typeof userNotifications.$inferSelect;
export type InsertUserNotification = z.infer<typeof insertUserNotificationSchema>;

// Business Email Configuration - IMAP/SMTP settings per user
export const businessEmailConfigs = pgTable("business_email_configs", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  emailAddress: text("email_address").notNull(),
  displayName: text("display_name"),
  imapHost: text("imap_host").notNull(),
  imapPort: integer("imap_port").notNull().default(993),
  imapSecure: boolean("imap_secure").notNull().default(true),
  smtpHost: text("smtp_host").notNull(),
  smtpPort: integer("smtp_port").notNull().default(587),
  smtpSecure: boolean("smtp_secure").notNull().default(true),
  username: text("username").notNull(),
  password: text("password").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  lastSyncAt: timestamp("last_sync_at"),
  syncStatus: text("sync_status").default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertBusinessEmailConfigSchema = createInsertSchema(businessEmailConfigs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastSyncAt: true,
  syncStatus: true,
});

export type BusinessEmailConfig = typeof businessEmailConfigs.$inferSelect;
export type InsertBusinessEmailConfig = z.infer<typeof insertBusinessEmailConfigSchema>;

// Email Messages - synced from IMAP, cached locally
export const emailMessages = pgTable("email_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  configId: uuid("config_id").references(() => businessEmailConfigs.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  messageId: text("message_id").notNull(),
  inReplyTo: text("in_reply_to"),
  references: text("email_references"),
  fromEmail: text("from_email").notNull(),
  fromName: text("from_name"),
  toEmail: text("to_email").notNull(),
  subject: text("subject"),
  bodyText: text("body_text"),
  bodyHtml: text("body_html"),
  sentAt: timestamp("sent_at"),
  isRead: boolean("is_read").default(false),
  isInbound: boolean("is_inbound").default(true),
  folder: text("folder").default("INBOX"),
  ariaAutoReplied: boolean("aria_auto_replied").default(false),
  linkedClientId: uuid("linked_client_id").references(() => clients.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertEmailMessageSchema = createInsertSchema(emailMessages).omit({
  id: true,
  createdAt: true,
});

export type EmailMessage = typeof emailMessages.$inferSelect;
export type InsertEmailMessage = z.infer<typeof insertEmailMessageSchema>;

// Time-Off / Leave Tracking
export const timeOffRequests = pgTable("time_off_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  type: text("type").notNull().default("vacation"), // vacation, sick, personal, bereavement, unpaid, other
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  totalDays: decimal("total_days", { precision: 4, scale: 1 }).notNull(), // Supports half days
  reason: text("reason"),
  status: text("status").notNull().default("pending"), // pending, approved, rejected, cancelled
  approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }),
  approvedAt: timestamp("approved_at"),
  rejectionReason: text("rejection_reason"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertTimeOffRequestSchema = createInsertSchema(timeOffRequests).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  approvedAt: true,
});

export type TimeOffRequest = typeof timeOffRequests.$inferSelect;
export type InsertTimeOffRequest = z.infer<typeof insertTimeOffRequestSchema>;

// ====================
// INVENTORY / PROPERTY LISTINGS
// ====================

export const inventory = pgTable("inventory", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  assignedUserId: uuid("assigned_user_id").references(() => users.id, { onDelete: "set null" }),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),

  title: text("title").notNull(),
  type: text("type").notNull().default("residential"),
  subType: text("sub_type"),
  address: text("address"),
  city: text("city"),
  area: text("area"),
  country: text("country").default("UAE"),

  price: decimal("price", { precision: 14, scale: 2 }),
  currency: text("currency").default("AED"),
  priceType: text("price_type").default("sale"),
  listingCategory: text("listing_category").default("secondary"),

  bedrooms: integer("bedrooms"),
  bathrooms: integer("bathrooms"),
  sizeSqft: decimal("size_sqft", { precision: 10, scale: 2 }),
  plotSizeSqft: decimal("plot_size_sqft", { precision: 10, scale: 2 }),

  description: text("description"),
  features: jsonb("features").default("[]"),
  images: jsonb("images").default("[]"),
  documents: jsonb("documents").default("[]"),

  status: text("status").notNull().default("available"),
  availableFrom: timestamp("available_from"),
  developer: text("developer"),
  projectName: text("project_name"),
  referenceNumber: text("reference_number"),

  tags: jsonb("tags").default("[]"),
  notes: text("notes"),

  linkedLeadIds: jsonb("linked_lead_ids").default("[]"),

  sourceId: uuid("source_id"),
  sourceUrl: text("source_url"),
  externalId: text("external_id"),

  // Rental management fields
  contractExpiryDate: timestamp("contract_expiry_date"),
  moveInDate: timestamp("move_in_date"),
  moveOutDate: timestamp("move_out_date"),
  securityDepositAmount: decimal("security_deposit_amount", { precision: 10, scale: 2 }),
  securityDepositType: text("security_deposit_type"),
  securityDepositChequeNumber: text("security_deposit_cheque_number"),
  dewaAccountNumber: text("dewa_account_number"),
  dewaRegistrationDate: timestamp("dewa_registration_date"),
  chillerAccountNumber: text("chiller_account_number"),
  chillerProvider: text("chiller_provider"),
  rentalCheques: jsonb("rental_cheques").default("[]"),
  // Tenancy, rent collection, inspections, payouts and owner report notes (see RentalContractDetails.tsx)
  rentalContract: jsonb("rental_contract").default("{}"),

  // Shared fields (rental + sale)
  propertyInventoryList: jsonb("property_inventory_list").default("[]"),
  serviceFeeAmount: decimal("service_fee_amount", { precision: 10, scale: 2 }),
  serviceFeePeriod: text("service_fee_period"),
  serviceFeePortalUrl: text("service_fee_portal_url"),

  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertInventorySchema = createInsertSchema(inventory).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type Inventory = typeof inventory.$inferSelect;
export type InsertInventory = z.infer<typeof insertInventorySchema>;

// Inventory Sources - portal URLs to scrape for property listings
export const inventorySources = pgTable("inventory_sources", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),

  name: text("name").notNull(),
  url: text("url").notNull(),
  type: text("type").notNull().default("portal"),
  logoUrl: text("logo_url"),

  scrapeConfig: jsonb("scrape_config").default("{}"),
  isActive: boolean("is_active").default(true),

  lastScrapedAt: timestamp("last_scraped_at"),
  scrapedCount: integer("scraped_count").default(0),
  lastError: text("last_error"),
  scrapeIntervalHours: integer("scrape_interval_hours").default(24),

  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertInventorySourceSchema = createInsertSchema(inventorySources).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastScrapedAt: true,
  scrapedCount: true,
  lastError: true,
});

export type InventorySource = typeof inventorySources.$inferSelect;
export type InsertInventorySource = z.infer<typeof insertInventorySourceSchema>;

// ==================
// MAINTENANCE TICKETS TABLE
// ==================

export const maintenanceTickets = pgTable("maintenance_tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }),
  type: text("type").notNull().default("vehicle"), // vehicle | property
  vehicleId: uuid("vehicle_id").references(() => vehicles.id, { onDelete: "set null" }),
  propertyId: uuid("property_id").references(() => inventory.id, { onDelete: "set null" }),
  dealId: uuid("deal_id").references(() => deals.id, { onDelete: "set null" }),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  description: text("description"),
  category: text("category").default("other"), // ac|plumbing|electrical|appliance|structural|engine|tires|bodywork|pest|cleaning|other
  priority: text("priority").default("normal"), // urgent|high|normal|low
  status: text("status").default("open"), // open|in_progress|scheduled|resolved|cancelled
  responsibility: text("responsibility").default("company"), // landlord|tenant|company|insurance
  assignedUserId: uuid("assigned_user_id").references(() => users.id, { onDelete: "set null" }),
  scheduledDate: timestamp("scheduled_date"),
  completedDate: timestamp("completed_date"),
  estimatedCost: decimal("estimated_cost", { precision: 10, scale: 2 }),
  actualCost: decimal("actual_cost", { precision: 10, scale: 2 }),
  billTo: text("bill_to").default("company"), // landlord|tenant|company|insurance
  invoiceUrl: text("invoice_url"),
  notes: text("notes"),
  source: text("source").default("manual"), // email|manual|whatsapp
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertMaintenanceTicketSchema = createInsertSchema(maintenanceTickets).omit({
  id: true, createdAt: true, updatedAt: true,
});
export type MaintenanceTicket = typeof maintenanceTickets.$inferSelect;
export type InsertMaintenanceTicket = z.infer<typeof insertMaintenanceTicketSchema>;

// Notification Preferences — per-user per-category channel settings
export const notificationPreferences = pgTable("notification_preferences", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  category: text("category").notNull(),
  inApp: boolean("in_app").default(true).notNull(),
  email: boolean("email").default(true).notNull(),
  telegram: boolean("telegram").default(false).notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (t) => ({
  userCategoryUniq: uniqueIndex("notif_pref_user_category_uniq").on(t.userId, t.category),
}));

export const insertNotificationPreferenceSchema = createInsertSchema(notificationPreferences).omit({
  id: true, updatedAt: true,
});
export type NotificationPreference = typeof notificationPreferences.$inferSelect;

// CRM Email Campaigns — rate-throttled bulk email sends
export const crmEmailCampaigns = pgTable("crm_email_campaigns", {
  id:             uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  userId:         uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  subject:        text("subject").notNull(),
  bodyHtml:       text("body_html").notNull(),
  recipients:     jsonb("recipients").notNull().$type<{ email: string; name?: string }[]>(),
  attachments:    jsonb("attachments").$type<{ filename: string; data: string; contentType: string }[]>(),
  ratePerHour:    integer("rate_per_hour").notNull().default(0),
  sentCount:      integer("sent_count").notNull().default(0),
  totalCount:     integer("total_count").notNull().default(0),
  status:         text("status").notNull().default("pending"),
  nextSendAt:     timestamp("next_send_at").defaultNow(),
  campaignType:   text("campaign_type").notNull().default("general"),
  campaignName:   text("campaign_name"),
  createdAt:      timestamp("created_at").defaultNow(),
  updatedAt:      timestamp("updated_at").defaultNow(),
});
export type CrmEmailCampaign = typeof crmEmailCampaigns.$inferSelect;

// WhatsApp Messages — customer ↔ ARIA/staff conversations
export const whatsappMessages = pgTable("whatsapp_messages", {
  id:             uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  contactPhone:   text("contact_phone").notNull(),
  contactName:    text("contact_name"),
  direction:      text("direction").notNull().default("inbound"),
  messageText:    text("message_text").notNull(),
  waMessageId:    text("wa_message_id"),
  sentByUserId:   uuid("sent_by_user_id").references(() => users.id, { onDelete: "set null" }),
  isAriaReply:    boolean("is_aria_reply").default(false),
  sentAt:         timestamp("sent_at").defaultNow(),
  createdAt:      timestamp("created_at").defaultNow(),
});
export type WhatsAppMessage = typeof whatsappMessages.$inferSelect;

// ─── Email Open Tracking & Bounce Detection ───────────────────────────────────
export const emailTracking = pgTable("email_tracking", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  emailMessageId: text("email_message_id"),
  recipientEmail: text("recipient_email").notNull(),
  trackingPixelId: uuid("tracking_pixel_id").notNull().unique(),
  openCount: integer("open_count").notNull().default(0),
  firstOpenedAt: timestamp("first_opened_at"),
  lastOpenedAt: timestamp("last_opened_at"),
  bounced: boolean("bounced").notNull().default(false),
  bouncedAt: timestamp("bounced_at"),
  bounceReason: text("bounce_reason"),
  campaignType: text("campaign_type").notNull().default("general"),
  campaignName: text("campaign_name"),
  createdAt: timestamp("created_at").defaultNow(),
});
export type EmailTracking = typeof emailTracking.$inferSelect;
