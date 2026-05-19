import { db } from "./db";
import { eq, and, or, ne, desc, sql, isNotNull, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  users,
  organizations,
  branches,
  departments,
  tasks,
  taskSubtasks,
  taskAttachments,
  groups,
  groupMembers,
  messages,
  meetings,
  meetingAttendees,
  meetingRecords,
  challenges,
  challengeRewards,
  rewardClaims,
  userChallenges,
  userPoints,
  gameScores,
  taskPriorityScores,
  autoAssignmentLogs,
  behaviorPatterns,
  productivityTrends,
  behaviorInsights,
  userBehaviorProfiles,
  wellnessMetrics,
  burnoutAlerts,
  wellnessInterventions,
  teamWellness,
  teamAddonInstallations,
  teamJournalEntries,
  teamJournalRequests,
  teamJournalRequestStatus,
  teamCelebrations,
  pulseSurveyResponses,
  feedbackRequests,
  feedbackSubmissions,
  feedbackNotifications,
  developers,
  apiDownloads,
  apiUsage,
  anonymousReports,
  userProfiles,
  type User,
  type InsertUser,
  type Organization,
  type InsertOrganization,
  type Branch,
  type InsertBranch,
  type Department,
  type InsertDepartment,
  type Task,
  type InsertTask,
  type TaskSubtask,
  type InsertTaskSubtask,
  type TaskAttachment,
  type InsertTaskAttachment,
  type Group,
  type InsertGroup,
  type Message,
  type InsertMessage,
  type Meeting,
  type InsertMeeting,
  type MeetingAttendee,
  type InsertMeetingAttendee,
  type MeetingRecord,
  type InsertMeetingRecord,
  type Challenge,
  type InsertChallenge,
  type ChallengeReward,
  type InsertChallengeReward,
  type RewardClaim,
  type InsertRewardClaim,
  type UserChallenge,
  type InsertUserChallenge,
  type UserPoints,
  type InsertUserPoints,
  type GameScore,
  type InsertGameScore,
  type BehaviorPattern,
  type InsertBehaviorPattern,
  type ProductivityTrend,
  type InsertProductivityTrend,
  type BehaviorInsight,
  type InsertBehaviorInsight,
  type UserBehaviorProfile,
  type InsertUserBehaviorProfile,
  type WellnessMetrics,
  type InsertWellnessMetrics,
  type BurnoutAlert,
  type InsertBurnoutAlert,
  type WellnessIntervention,
  type InsertWellnessIntervention,
  type TeamWellness,
  type InsertTeamWellness,
  type TeamAddonInstallation,
  type InsertTeamAddonInstallation,
  type TeamJournalEntry,
  type InsertTeamJournalEntry,
  type TeamJournalRequest,
  type InsertTeamJournalRequest,
  type TeamJournalRequestStatus,
  type InsertTeamJournalRequestStatus,
  type TeamCelebration,
  type InsertTeamCelebration,
  type PulseSurveyResponse,
  type InsertPulseSurveyResponse,
  auditLogs,
  type AuditLog,
  type InsertAuditLog,
  type Banner,
  type InsertBanner,
  type BannerView,
  type InsertBannerView,
  type BannerClick,
  type InsertBannerClick,
  type BannerAnalytics,
  type InsertBannerAnalytics,
  banners,
  bannerViews,
  bannerClicks,
  bannerAnalytics,
  type ApiUsage,
  type InsertApiUsage,
  type AnonymousReport,
  type InsertAnonymousReport,
  type UserProfile,
  type InsertUserProfile,
  subscriptions,
  paymentTransactions,
  cryptoPayments,
  subscriptionFeatures,
  platformSurveys,
  pulseSurveys,
  surveyQuestions,
  surveyResponses,
  platformSurveyResponses,
  platformSurveyAnalytics,
  type Subscription,
  type InsertSubscription,
  type PaymentTransaction,
  type InsertPaymentTransaction,
  type CryptoPayment,
  type InsertCryptoPayment,
  type SubscriptionFeature,
  type InsertSubscriptionFeature,
  type PlatformSurvey,
  type InsertPlatformSurvey,
  type PulseSurvey,
  type InsertPulseSurvey,
  type PlatformSurveyResponse,
  type InsertPlatformSurveyResponse,
  type PlatformSurveyAnalytics,
  type InsertPlatformSurveyAnalytics,
  type SurveyResponse,
  type InsertSurveyResponse,
  type Developer,
  type InsertDeveloper,
  type ApiDownload,
  type InsertApiDownload,
  type FeedbackRequest,
  type InsertFeedbackRequest,
  type FeedbackSubmission,
  type InsertFeedbackSubmission,
  type FeedbackNotification,
  type InsertFeedbackNotification,
  clients,
  deals,
  clientInteractions,
  type Client,
  type InsertClient,
  type ClientInteraction,
  type InsertClientInteraction,
  workboards,
  type Workboard,
  type InsertWorkboard,
  userIntegrations,
  type UserIntegration,
  type InsertUserIntegration,
} from "@shared/schema";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, updates: Partial<User>): Promise<User | undefined>;
  deleteUser(id: string): Promise<boolean>;
  getUsersByOrganization(organizationId: string): Promise<User[]>;
  getAllUsers(): Promise<User[]>;
  getUsersByRole(organizationId: string, userRole: string, userBranchId?: string, userDepartmentId?: string): Promise<User[]>;
  getUsersByBranch(branchId: string): Promise<User[]>;
  getUsersByDepartment(departmentId: string): Promise<User[]>;

  // Organizations
  getOrganization(id: string): Promise<Organization | undefined>;
  getOrganizationByEmail(email: string): Promise<Organization | undefined>;
  getAllOrganizations(): Promise<Organization[]>;
  createOrganization(org: InsertOrganization): Promise<Organization>;
  updateOrganization(id: string, updates: Partial<Organization>): Promise<Organization | undefined>;
  updateOrganizationAgents(organizationId: string, enabledAgents: string[]): Promise<Organization | undefined>;
  getAllPlatformUsers(): Promise<User[]>;
  updateOrganizationSubscription(organizationId: string, subscriptionData: { plan?: string; status?: string }): any;
  markOrganizationForDeletion(organizationId: string, deletionDate: Date, reason?: string): any;
  restoreOrganization(organizationId: string): any;

  // Branches
  getBranch(id: string): Promise<Branch | undefined>;
  createBranch(branch: InsertBranch): Promise<Branch>;
  updateBranch(id: string, updates: Partial<Branch>): Promise<Branch | undefined>;
  deleteBranch(id: string): Promise<boolean>;
  getBranchesByOrganization(organizationId: string): Promise<Branch[]>;

  // Departments
  getDepartment(id: string): Promise<Department | undefined>;
  createDepartment(dept: InsertDepartment): Promise<Department>;
  updateDepartment(id: string, updates: Partial<Department>): Promise<Department | undefined>;
  deleteDepartment(id: string): Promise<boolean>;
  getDepartmentsByBranch(branchId: string): Promise<Department[]>;
  getDepartmentsByOrganization(organizationId: string): Promise<Department[]>;

  // Tasks
  getTask(id: string): Promise<Task | undefined>;
  createTask(task: InsertTask): Promise<Task>;
  updateTask(id: string, updates: Partial<Task>): Promise<Task | undefined>;
  deleteTask(id: string): Promise<boolean>;
  getTasksByAssignee(assigneeId: string): Promise<Task[]>;
  getTasksByAssigner(assignerId: string): Promise<Task[]>;
  getTasksByOrganization(organizationId: string): Promise<Task[]>;
  getTasksByBranch(branchId: string): Promise<Task[]>;
  getTasksByDepartment(departmentId: string): Promise<Task[]>;
  getAllTasks(): Promise<Task[]>;

  // Task Subtasks
  getTaskSubtask(id: string): Promise<TaskSubtask | undefined>;
  createTaskSubtask(subtask: InsertTaskSubtask): Promise<TaskSubtask>;
  updateTaskSubtask(id: string, updates: Partial<TaskSubtask>): Promise<TaskSubtask | undefined>;
  deleteTaskSubtask(id: string): Promise<boolean>;
  getTaskSubtasksByTask(taskId: string): Promise<TaskSubtask[]>;
  getTaskSubtasksByAssignee(assigneeId: string): Promise<TaskSubtask[]>;

  // Task Attachments
  getTaskAttachment(id: string): Promise<TaskAttachment | undefined>;
  getTaskAttachments(taskId: string): Promise<TaskAttachment[]>;
  createTaskAttachment(attachment: InsertTaskAttachment): Promise<TaskAttachment>;
  deleteTaskAttachment(id: string): Promise<boolean>;

  // Groups
  getGroup(id: string): Promise<Group | undefined>;
  createGroup(group: InsertGroup): Promise<Group>;
  updateGroup(id: string, updates: Partial<Group>): Promise<Group | undefined>;
  deleteGroup(id: string): Promise<boolean>;
  getGroupsByOrganization(organizationId: string): Promise<Group[]>;
  addUserToGroup(groupId: string, userId: string): Promise<boolean>;
  removeUserFromGroup(groupId: string, userId: string): Promise<boolean>;
  getGroupMembers(groupId: string): Promise<string[]>;

  // Messages
  getMessage(id: string): Promise<Message | undefined>;
  createMessage(message: InsertMessage): Promise<Message>;
  updateMessage(id: string, updates: Partial<Message>): Promise<Message | undefined>;
  deleteMessage(id: string): Promise<boolean>;
  getDirectMessages(userId1: string, userId2: string): Promise<Message[]>;
  getGroupMessages(groupId: string): Promise<Message[]>;
  getUserMessages(userId: string): Promise<Message[]>;
  getUnreadMessageCounts(userId: string): Promise<{
    totalUnreadChats: number;
    unreadCountsByChat: { [senderId: string]: number };
  }>;

  // Meetings
  getMeeting(id: string): Promise<Meeting | undefined>;
  createMeeting(meeting: InsertMeeting): Promise<Meeting>;
  updateMeeting(id: string, updates: Partial<Meeting>): Promise<Meeting | undefined>;
  deleteMeeting(id: string): Promise<boolean>;
  getMeetingsByOrganization(organizationId: string): Promise<Meeting[]>;
  getMeetingsByOrganizer(organizerId: string): Promise<Meeting[]>;
  
  // Meeting Attendees (Enhanced for external participants)
  getMeetingAttendee(id: string): Promise<MeetingAttendee | undefined>;
  createMeetingAttendee(attendee: InsertMeetingAttendee): Promise<MeetingAttendee>;
  updateMeetingAttendee(id: string, updates: Partial<MeetingAttendee>): Promise<MeetingAttendee | undefined>;
  deleteMeetingAttendee(id: string): Promise<boolean>;
  getMeetingAttendees(meetingId: string): Promise<MeetingAttendee[]>;
  addInternalAttendee(meetingId: string, userId: string): Promise<MeetingAttendee>;
  addExternalAttendee(meetingId: string, name: string, email: string, company?: string): Promise<MeetingAttendee>;
  updateAttendeeStatus(attendeeId: string, status: string): Promise<boolean>;
  addMeetingAttendee(meetingId: string, userId: string, type?: string): Promise<MeetingAttendee>;
  removeMeetingAttendee(meetingId: string, userId: string): Promise<boolean>;
  
  // Meeting Records (New for tracking)
  getMeetingRecord(id: string): Promise<MeetingRecord | undefined>;
  createMeetingRecord(record: InsertMeetingRecord): Promise<MeetingRecord>;
  updateMeetingRecord(id: string, updates: Partial<MeetingRecord>): Promise<MeetingRecord | undefined>;
  deleteMeetingRecord(id: string): Promise<boolean>;
  getMeetingRecords(meetingId: string): Promise<MeetingRecord[]>;
  getMeetingRecordsByUser(userId: string): Promise<MeetingRecord[]>;
  getMeetingRecordsByOrganization(organizationId: string): Promise<MeetingRecord[]>;

  // Challenges
  getChallenge(id: string): Promise<Challenge | undefined>;
  createChallenge(challenge: InsertChallenge): Promise<Challenge>;
  updateChallenge(id: string, updates: Partial<Challenge>): Promise<Challenge | undefined>;
  deleteChallenge(id: string): Promise<boolean>;
  getChallengesByOrganization(organizationId: string): Promise<Challenge[]>;
  getActiveChallenges(organizationId: string): Promise<Challenge[]>;

  // Challenge Rewards
  getChallengeReward(id: string): Promise<ChallengeReward | undefined>;
  createChallengeReward(reward: InsertChallengeReward): Promise<ChallengeReward>;
  updateChallengeReward(id: string, updates: Partial<ChallengeReward>): Promise<ChallengeReward | undefined>;
  deleteChallengeReward(id: string): Promise<boolean>;
  getRewardsByChallenge(challengeId: string): Promise<ChallengeReward[]>;
  getRewardsByBranch(branchId: string): Promise<ChallengeReward[]>;
  getRewardsByOrganization(organizationId: string): Promise<ChallengeReward[]>;

  // Reward Claims (Approval Workflow)
  getRewardClaim(id: string): Promise<RewardClaim | undefined>;
  createRewardClaim(claim: InsertRewardClaim): Promise<RewardClaim>;
  updateRewardClaim(id: string, updates: Partial<RewardClaim>): Promise<RewardClaim | undefined>;
  getRewardClaimsByUser(userId: string): Promise<RewardClaim[]>;
  getRewardClaimsByReward(rewardId: string): Promise<RewardClaim[]>;
  getPendingRewardClaims(approverId: string, role: string): Promise<RewardClaim[]>;
  approveRewardClaim(claimId: string, approverId: string, notes?: string): Promise<RewardClaim | undefined>;
  rejectRewardClaim(claimId: string, approverId: string, reason: string): Promise<RewardClaim | undefined>;

  // User Challenges
  getUserChallenge(id: string): Promise<UserChallenge | undefined>;
  createUserChallenge(userChallenge: InsertUserChallenge): Promise<UserChallenge>;
  updateUserChallenge(id: string, updates: Partial<UserChallenge>): Promise<UserChallenge | undefined>;
  deleteUserChallenge(id: string): Promise<boolean>;
  getUserChallengesByUser(userId: string): Promise<UserChallenge[]>;
  getActiveChallengesByUser(userId: string): Promise<UserChallenge[]>;
  getCompletedChallengesByUser(userId: string): Promise<UserChallenge[]>;
  updateChallengeProgress(userId: string, challengeId: string, progress: number): Promise<boolean>;

  // User Points
  getUserPoints(userId: string): Promise<UserPoints[]>;
  createUserPoints(points: InsertUserPoints): Promise<UserPoints>;
  addUserPoints(points: InsertUserPoints): Promise<UserPoints>;
  getTotalPointsByUser(userId: string): Promise<number>;
  getLeaderboard(organizationId: string, limit?: number): Promise<Array<{ userId: string; totalPoints: number; name: string }>>;

  // Game Scores
  getGameScore(id: string): Promise<GameScore | undefined>;
  createGameScore(score: InsertGameScore): Promise<GameScore>;
  getGameScoresByUser(userId: string): Promise<GameScore[]>;
  getGameScoresByType(gameType: string, userId: string): Promise<GameScore[]>;
  getTopGameScores(gameType: string, limit?: number): Promise<GameScore[]>;

  // Audit Logs
  createAuditLog(auditLog: InsertAuditLog): Promise<AuditLog>;
  getAuditLogs(
    organizationId?: string,
    startDate?: string,
    endDate?: string,
    action?: string,
    resourceType?: string,
    userId?: string,
    limit?: number
  ): Promise<AuditLog[]>;

  // Behavior Analytics
  // Behavior Patterns
  getBehaviorPattern(id: string): Promise<BehaviorPattern | undefined>;
  createBehaviorPattern(pattern: InsertBehaviorPattern): Promise<BehaviorPattern>;
  updateBehaviorPattern(id: string, updates: Partial<BehaviorPattern>): Promise<BehaviorPattern | undefined>;
  deleteBehaviorPattern(id: string): Promise<boolean>;
  getBehaviorPatternsByUser(userId: string): Promise<BehaviorPattern[]>;
  getBehaviorPatternsByType(userId: string, patternType: string): Promise<BehaviorPattern[]>;
  
  // Productivity Trends
  getProductivityTrend(id: string): Promise<ProductivityTrend | undefined>;
  createProductivityTrend(trend: InsertProductivityTrend): Promise<ProductivityTrend>;
  updateProductivityTrend(id: string, updates: Partial<ProductivityTrend>): Promise<ProductivityTrend | undefined>;
  deleteProductivityTrend(id: string): Promise<boolean>;
  getProductivityTrendsByUser(userId: string): Promise<ProductivityTrend[]>;
  getProductivityTrendsByMetric(userId: string, metric: string): Promise<ProductivityTrend[]>;
  
  // Behavior Insights
  getBehaviorInsight(id: string): Promise<BehaviorInsight | undefined>;
  createBehaviorInsight(insight: InsertBehaviorInsight): Promise<BehaviorInsight>;
  updateBehaviorInsight(id: string, updates: Partial<BehaviorInsight>): Promise<BehaviorInsight | undefined>;
  deleteBehaviorInsight(id: string): Promise<boolean>;
  getBehaviorInsightsByUser(userId: string): Promise<BehaviorInsight[]>;
  getActiveBehaviorInsightsByUser(userId: string): Promise<BehaviorInsight[]>;
  acknowledgeBehaviorInsight(id: string): Promise<boolean>;
  resolveBehaviorInsight(id: string): Promise<boolean>;
  
  // User Behavior Profiles
  getUserBehaviorProfile(userId: string): Promise<UserBehaviorProfile | undefined>;
  createUserBehaviorProfile(profile: InsertUserBehaviorProfile): Promise<UserBehaviorProfile>;
  updateUserBehaviorProfile(userId: string, updates: Partial<UserBehaviorProfile>): Promise<UserBehaviorProfile | undefined>;
  deleteUserBehaviorProfile(userId: string): Promise<boolean>;

  // Priority Engine
  getTaskPriorityScore(taskId: string): Promise<any>;
  upsertTaskPriorityScore(score: any): Promise<any>;
  createAutoAssignmentLog(log: any): Promise<any>;

  // Subscriptions
  getSubscription(id: string): Promise<Subscription | undefined>;
  createSubscription(subscription: InsertSubscription): Promise<Subscription>;
  updateSubscription(id: string, updates: Partial<Subscription>): Promise<Subscription | undefined>;
  deleteSubscription(id: string): Promise<boolean>;
  getUserSubscription(userId: string): Promise<Subscription | undefined>;
  getOrganizationSubscription(organizationId: string): Promise<Subscription | undefined>;

  // Payment Transactions
  getPaymentTransaction(id: string): Promise<PaymentTransaction | undefined>;
  createPaymentTransaction(transaction: InsertPaymentTransaction): Promise<PaymentTransaction>;
  updatePaymentTransaction(id: string, updates: Partial<PaymentTransaction>): Promise<PaymentTransaction | undefined>;
  getPaymentTransactionsByUser(userId: string): Promise<PaymentTransaction[]>;
  getPaymentTransactionsBySubscription(subscriptionId: string): Promise<PaymentTransaction[]>;

  // Crypto Payments
  getCryptoPayment(id: string): Promise<CryptoPayment | undefined>;
  createCryptoPayment(payment: InsertCryptoPayment): Promise<CryptoPayment>;
  updateCryptoPayment(id: string, updates: Partial<CryptoPayment>): Promise<CryptoPayment | undefined>;
  getCryptoPaymentsByUser(userId: string): Promise<CryptoPayment[]>;
  getCryptoPaymentByTransaction(transactionId: string): Promise<CryptoPayment | undefined>;

  // Subscription Features
  getSubscriptionFeature(id: string): Promise<SubscriptionFeature | undefined>;
  createSubscriptionFeature(feature: InsertSubscriptionFeature): Promise<SubscriptionFeature>;
  updateSubscriptionFeature(id: string, updates: Partial<SubscriptionFeature>): Promise<SubscriptionFeature | undefined>;
  getSubscriptionFeaturesByPlan(plan: string): Promise<SubscriptionFeature[]>;
  getAutoAssignmentLogs(organizationId: string): Promise<any[]>;
  getPendingAutoAssignments(userId: string): Promise<any[]>;

  // Platform Surveys
  getPlatformSurvey(id: string): Promise<PlatformSurvey | undefined>;
  createPlatformSurvey(survey: InsertPlatformSurvey): Promise<PlatformSurvey>;
  updatePlatformSurvey(id: string, updates: Partial<PlatformSurvey>): Promise<PlatformSurvey | undefined>;
  getAllPlatformSurveys(): Promise<PlatformSurvey[]>;
  getActivePlatformSurveys(): Promise<PlatformSurvey[]>;
  deletePlatformSurvey(id: string): Promise<void>;

  // Pulse Surveys
  getPulseSurvey(id: string): Promise<PulseSurvey | undefined>;
  createPulseSurvey(survey: InsertPulseSurvey): Promise<PulseSurvey>;
  updatePulseSurvey(id: string, updates: Partial<PulseSurvey>): Promise<PulseSurvey | undefined>;
  getPulseSurveysByOrganization(organizationId: string): Promise<PulseSurvey[]>;
  deletePulseSurvey(id: string): Promise<void>;
  
  // Platform Survey Responses
  createPlatformSurveyResponse(response: InsertPlatformSurveyResponse): Promise<PlatformSurveyResponse>;
  getPlatformSurveyResponses(surveyId: string): Promise<PlatformSurveyResponse[]>;
  getUserPlatformSurveyResponse(surveyId: string, userId: string): Promise<PlatformSurveyResponse | undefined>;
  
  // Platform Survey Analytics
  getPlatformSurveyAnalytics(surveyId: string): Promise<PlatformSurveyAnalytics | undefined>;
  updatePlatformSurveyAnalytics(surveyId: string, updates: Partial<PlatformSurveyAnalytics>): Promise<void>;

  // Developer Authentication
  getDeveloperByEmail(email: string): Promise<Developer | undefined>;
  createDeveloper(developer: InsertDeveloper): Promise<Developer>;
  updateDeveloper(id: string, updates: Partial<Developer>): Promise<Developer | undefined>;
  getDeveloper(id: string): Promise<Developer | undefined>;
  getAllDevelopers(): Promise<Developer[]>;
  updateDeveloperResetToken(id: string, resetToken: string | null, resetTokenExpiry: Date | null): Promise<void>;
  verifyDeveloperEmail(id: string): Promise<void>;

  // Organization User Password Reset
  updateUserResetToken(id: string, resetToken: string | null, resetTokenExpiry: Date | null): Promise<void>;
  getAllUsers(): Promise<User[]>;

  // Banner Management
  getBanner(id: string): Promise<Banner | undefined>;
  createBanner(banner: InsertBanner): Promise<Banner>;
  updateBanner(id: string, updates: Partial<Banner>): Promise<Banner | undefined>;
  deleteBanner(id: string): Promise<boolean>;
  getAllBanners(): Promise<Banner[]>;
  getActiveBanners(): Promise<Banner[]>;
  getBannersForUser(userId: string, userRole: string, userPlan: string, organizationId: string): Promise<Banner[]>;
  
  // Banner Analytics
  createBannerView(view: InsertBannerView): Promise<BannerView>;
  createBannerClick(click: InsertBannerClick): Promise<BannerClick>;
  trackBannerView(viewData: any): Promise<BannerView>;
  dismissBanner(dismissalData: any): Promise<any>;
  getBannerAnalytics(bannerId: string): Promise<BannerAnalytics | undefined>;
  updateBannerAnalytics(bannerId: string, updates: Partial<BannerAnalytics>): Promise<BannerAnalytics | undefined>;
  getBannerViews(bannerId: string, startDate?: Date, endDate?: Date): Promise<BannerView[]>;
  getBannerClicks(bannerId: string, startDate?: Date, endDate?: Date): Promise<BannerClick[]>;

  // Team Journal - Enhanced Feedback Requests
  createTeamJournalRequest(request: InsertTeamJournalRequest): Promise<TeamJournalRequest>;
  getTeamJournalRequestsByInstallation(installationId: string): Promise<TeamJournalRequest[]>;
  updateTeamJournalRequest(id: string, updates: Partial<TeamJournalRequest>): Promise<TeamJournalRequest | undefined>;
  deleteTeamJournalRequest(id: string): Promise<boolean>;
  createTeamJournalRequestStatus(status: InsertTeamJournalRequestStatus): Promise<TeamJournalRequestStatus>;
  updateTeamJournalRequestStatus(id: string, updates: Partial<TeamJournalRequestStatus>): Promise<TeamJournalRequestStatus | undefined>;
  getPendingTeamJournalRequests(userId: string, installationId: string): Promise<TeamJournalRequest[]>;
  getPendingTeamJournalRequestsGlobal(userId: string): Promise<TeamJournalRequest[]>;
  getTeamJournalAnalytics(installationId: string): Promise<any>;
  createTeamJournalEntry(entry: InsertTeamJournalEntry): Promise<TeamJournalEntry>;
  updateTeamJournalEntry(id: string, updates: Partial<TeamJournalEntry>): Promise<TeamJournalEntry | undefined>;
  getTeamJournalEntries(installationId: string): Promise<TeamJournalEntry[]>;
  getUserJournalEntries(userId: string, installationId: string): Promise<TeamJournalEntry[]>;

  // Enhanced Feedback System
  createFeedbackRequest(request: InsertFeedbackRequest): Promise<FeedbackRequest>;
  getFeedbackRequestsByOrganization(organizationId: string): Promise<FeedbackRequest[]>;
  getActiveFeedbackRequests(organizationId: string): Promise<FeedbackRequest[]>;
  getPendingFeedbackRequestsForUser(userId: string): Promise<FeedbackRequest[]>;
  updateFeedbackRequest(id: string, updates: Partial<FeedbackRequest>): Promise<FeedbackRequest | undefined>;
  deleteFeedbackRequest(id: string): Promise<boolean>;
  
  createFeedbackSubmission(submission: InsertFeedbackSubmission): Promise<FeedbackSubmission>;
  getFeedbackSubmissionsByRequest(requestId: string): Promise<FeedbackSubmission[]>;
  getFeedbackSubmissionsByUser(userId: string): Promise<FeedbackSubmission[]>;
  getFeedbackSubmissionsByOrganization(organizationId: string): Promise<FeedbackSubmission[]>;
  
  createFeedbackNotification(notification: InsertFeedbackNotification): Promise<FeedbackNotification>;
  getFeedbackNotificationsByUser(userId: string): Promise<FeedbackNotification[]>;
  updateFeedbackNotification(id: string, updates: Partial<FeedbackNotification>): Promise<FeedbackNotification | undefined>;
  getTeamMembersByLeadership(userId: string, userRole: string, userBranchId?: string, userDepartmentId?: string): Promise<User[]>;
  getSalesUsers(organizationId: string): Promise<User[]>;

  // CRM methods
  getAllClients(organizationId: string): Promise<Client[]>;
  getClientsByBranch(branchId: string, branchManagerId?: string): Promise<Client[]>;
  getClientsByDepartment(departmentId: string): Promise<Client[]>;
  getClientsByUser(userId: string): Promise<Client[]>;
  getClientsByDeal(organizationId: string): Promise<Client[]>;
  createClient(clientData: InsertClient): Promise<Client>;
  assignClient(clientId: string, userId: string | null): Promise<Client>;
  updateClient(clientId: string, updates: Partial<Client>): Promise<Client | null>;
  deleteClient(clientId: string): Promise<boolean>;
  getClientInteractions(clientId: string): Promise<ClientInteraction[]>;
  createClientInteraction(interactionData: InsertClientInteraction): Promise<ClientInteraction>;
  getClientById(clientId: string): Promise<Client | undefined>;
  getUserById(userId: string): Promise<User | undefined>;
  getAllClientsForReminders(): Promise<Client[]>;

  // Anonymous Reports
  createAnonymousReport(report: InsertAnonymousReport): Promise<AnonymousReport>;
  getAnonymousReports(organizationId: string, options?: {
    status?: string;
    category?: string;
    shareWith?: string;
  }): Promise<AnonymousReport[]>;
  getAnonymousReport(id: string): Promise<AnonymousReport | undefined>;
  updateAnonymousReport(id: string, updates: Partial<AnonymousReport>): Promise<AnonymousReport | undefined>;

  // User Profiles
  getUserProfile(userId: string): Promise<UserProfile | undefined>;
  createUserProfile(profile: InsertUserProfile): Promise<UserProfile>;
  updateUserProfile(userId: string, updates: Partial<UserProfile>): Promise<UserProfile | undefined>;
  updateUserMemories(userId: string, memories: any[], conversationHistory: any[]): Promise<UserProfile | undefined>;
  getUserProfiles(organizationId: string): Promise<UserProfile[]>;

  // Workboards
  getWorkboard(id: string): Promise<Workboard | undefined>;
  createWorkboard(workboard: InsertWorkboard): Promise<Workboard>;
  updateWorkboard(id: string, updates: Partial<Workboard>): Promise<Workboard | undefined>;
  deleteWorkboard(id: string): Promise<boolean>;
  getWorkboardsByUser(userId: string, organizationId: string): Promise<Workboard[]>;
  getWorkboardByTask(taskId: string): Promise<Workboard | undefined>;

  // User Integrations (Connected Apps)
  getUserIntegration(userId: string, provider: string): Promise<UserIntegration | undefined>;
  getUserIntegrations(userId: string): Promise<UserIntegration[]>;
  createUserIntegration(integration: InsertUserIntegration): Promise<UserIntegration>;
  updateUserIntegration(userId: string, provider: string, updates: Partial<UserIntegration>): Promise<UserIntegration | undefined>;
  deleteUserIntegration(userId: string, provider: string): Promise<boolean>;
  upsertUserIntegration(integration: InsertUserIntegration): Promise<UserIntegration>;

}

export class DatabaseStorage implements IStorage {
  // Safe JSON parsing helper to prevent errors
  private safeJsonParse(jsonString: any, defaultValue: any): any {
    if (!jsonString || jsonString === '' || jsonString === null || jsonString === undefined) {
      return defaultValue;
    }
    try {
      return JSON.parse(jsonString);
    } catch (error) {
      console.warn('Failed to parse JSON:', jsonString, error);
      return defaultValue;
    }
  }
  // Users
  async getUser(id: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return result[0];
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    // Make email lookup case-insensitive by converting to lowercase
    const result = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
    return result[0];
  }

  async createUser(user: InsertUser): Promise<User> {
    const result = await db.insert(users).values(user).returning();
    return result[0];
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    const result = await db.update(users).set(updates).where(eq(users.id, id)).returning();
    return result[0];
  }

  async updateUserResetToken(id: string, resetToken: string | null, resetTokenExpiry: Date | null): Promise<void> {
    await db.update(users)
      .set({ 
        resetToken,
        resetTokenExpiry,
        updatedAt: new Date()
      })
      .where(eq(users.id, id));
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async deleteUser(id: string): Promise<boolean> {
    const result = await db.delete(users).where(eq(users.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async getUsersByOrganization(organizationId: string): Promise<User[]> {
    return await db.select().from(users).where(
      eq(users.organizationId, organizationId)
    ).limit(50); // Further reduce limit for performance
  }

  async getUsersByRole(role: string): Promise<User[]> {
    return await db.select().from(users).where(eq(users.role, role)).limit(10);
  }

  // Optimized role-based user queries to reduce database load
  async getUsersByRole(organizationId: string, userRole: string, userBranchId?: string, userDepartmentId?: string): Promise<User[]> {
    try {
      // Use specific role-based filtering for better performance
      let query = db.select().from(users).where(
        and(
          eq(users.organizationId, organizationId),
          eq(users.isActive, true)
        )
      );

      // Apply role-based filtering at database level
      if (userRole === 'Branch Manager' && userBranchId) {
        query = query.where(eq(users.branchId, userBranchId));
      } else if (userRole === 'Coordinator' && userDepartmentId) {
        query = query.where(eq(users.departmentId, userDepartmentId));
      }
      
      return await query.limit(25); // More aggressive limit for messaging performance
    } catch (error) {
      console.error('Database error in getUsersByRole:', error);
      return [];
    }
  }

  async getUsersByBranch(branchId: string): Promise<User[]> {
    return await db.select().from(users).where(
      and(
        eq(users.branchId, branchId),
        eq(users.isActive, true)
      )
    );
  }

  async getUsersByDepartment(departmentId: string): Promise<User[]> {
    return await db.select().from(users).where(
      and(
        eq(users.departmentId, departmentId),
        eq(users.isActive, true)
      )
    );
  }

  async getSalesUsers(organizationId: string): Promise<User[]> {
    try {
      // First get all sales departments
      const salesDepts = await db.select({ id: departments.id })
        .from(departments)
        .where(
          and(
            eq(departments.organizationId, organizationId),
            eq(departments.type, 'sales')
          )
        );
      
      if (salesDepts.length === 0) {
        return []; // No sales departments found
      }
      
      const salesDeptIds = salesDepts.map(dept => dept.id);
      
      // Then get users from those departments
      return await db.select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        departmentId: users.departmentId,
        branchId: users.branchId
      })
      .from(users)
      .where(
        and(
          eq(users.organizationId, organizationId),
          eq(users.isActive, true),
          inArray(users.departmentId, salesDeptIds)
        )
      );
    } catch (error) {
      console.error('Error in getSalesUsers:', error);
      return []; // Return empty array on error
    }
  }

  // Organizations
  async getOrganization(id: string): Promise<Organization | undefined> {
    const result = await db.select().from(organizations).where(eq(organizations.id, id)).limit(1);
    const organization = result[0];
    
    if (!organization) return undefined;
    
    // Parse enabledAgents JSON field
    try {
      if (organization.enabledAgents && typeof organization.enabledAgents === 'string' && organization.enabledAgents.trim() !== '') {
        organization.enabledAgents = JSON.parse(organization.enabledAgents);
      } else {
        organization.enabledAgents = [];
      }
    } catch (error) {
      console.error('Error parsing enabledAgents:', error);
      organization.enabledAgents = [];
    }
    
    return organization;
  }

  async getOrganizationByEmail(email: string): Promise<Organization | undefined> {
    const result = await db.select().from(organizations).where(eq(organizations.email, email)).limit(1);
    return result[0];
  }

  async getAllOrganizations(): Promise<Organization[]> {
    return await db.select().from(organizations);
  }

  async createOrganization(org: InsertOrganization): Promise<Organization> {
    const result = await db.insert(organizations).values(org).returning();
    return result[0];
  }

  async updateOrganization(id: string, updates: Partial<Organization>): Promise<Organization | undefined> {
    const result = await db.update(organizations).set(updates).where(eq(organizations.id, id)).returning();
    return result[0];
  }

  async updateOrganizationAgents(organizationId: string, enabledAgents: string[]): Promise<Organization | undefined> {
    const result = await db.update(organizations)
      .set({ 
        enabledAgents: enabledAgents,
        updatedAt: new Date()
      })
      .where(eq(organizations.id, organizationId))
      .returning();
    return result[0];
  }

  async getAllPlatformUsers(): Promise<User[]> {
    // Optimize with limit and only essential fields for platform admin
    return await db.select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      organizationId: users.organizationId,
      isActive: users.isActive,
      createdAt: users.createdAt
    }).from(users).limit(500);
  }

  async updateOrganizationSubscription(organizationId: string, planOrSubscriptionData: string | { plan?: string; status?: string }) {
    // Platform admin subscription plan management - appropriate for manual payment tracking
    let plan: string;
    let status = 'active';
    
    if (typeof planOrSubscriptionData === 'string') {
      plan = planOrSubscriptionData;
    } else {
      plan = planOrSubscriptionData.plan || 'pro';
      status = planOrSubscriptionData.status || 'active';
    }
    
    // Update organization record with new subscription plan
    try {
      const [updated] = await db
        .update(organizations)
        .set({ 
          plan,
          status,
          updatedAt: new Date()
        })
        .where(eq(organizations.id, organizationId))
        .returning();
      
      return {
        id: organizationId,
        plan: updated?.plan || plan,
        status: updated?.status || status,
        organizationId
      };
    } catch (error) {
      console.error('Error updating organization subscription:', error);
      throw new Error('Failed to update organization subscription plan');
    }
  }

  async markOrganizationForDeletion(organizationId: string, deletionDate: Date, reason?: string) {
    // Simplified implementation - just return the organization
    const [organization] = await db.select().from(organizations).where(eq(organizations.id, organizationId));
    return organization;
  }

  async restoreOrganization(organizationId: string) {
    // Simplified implementation - just return the organization
    const [organization] = await db.select().from(organizations).where(eq(organizations.id, organizationId));
    return organization;
  }

  // Developer Management Methods
  async createDeveloper(developer: InsertDeveloper): Promise<Developer> {
    const result = await db.insert(developers).values(developer).returning();
    return result[0];
  }

  async getAllDevelopers(): Promise<Developer[]> {
    // Optimize with limit and only essential fields
    return await db.select({
      id: developers.id,
      name: developers.name,
      email: developers.email,
      company: developers.company,
      businessLocation: developers.businessLocation,
      isActive: developers.isActive,
      emailVerified: developers.emailVerified,
      lastLogin: developers.lastLogin,
      downloadCount: developers.downloadCount,
      createdAt: developers.createdAt
    }).from(developers).limit(1000);
  }

  async getDeveloper(id: string): Promise<Developer | undefined> {
    const [developer] = await db.select().from(developers).where(eq(developers.id, id));
    return developer;
  }

  async getDeveloperByEmail(email: string): Promise<Developer | undefined> {
    // Make email lookup case-insensitive by converting to lowercase
    const [developer] = await db.select().from(developers).where(eq(developers.email, email.toLowerCase()));
    return developer;
  }

  async getDeveloperByApiKey(apiKey: string): Promise<Developer | undefined> {
    const [developer] = await db.select().from(developers).where(eq(developers.apiKey, apiKey));
    return developer;
  }

  async updateDeveloper(id: string, updates: Partial<Developer>): Promise<Developer | undefined> {
    const result = await db.update(developers)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(developers.id, id))
      .returning();
    return result[0];
  }

  async trackApiDownload(download: InsertApiDownload): Promise<ApiDownload> {
    const result = await db.insert(apiDownloads).values(download).returning();
    
    // Update developer download count
    if (download.developerId) {
      await db.update(developers)
        .set({ 
          downloadCount: sql`${developers.downloadCount} + 1`,
          lastDownload: new Date(),
          updatedAt: new Date()
        })
        .where(eq(developers.id, download.developerId));
    }
    
    return result[0];
  }

  async getDeveloperDownloads(developerId: string): Promise<ApiDownload[]> {
    return await db.select().from(apiDownloads)
      .where(eq(apiDownloads.developerId, developerId))
      .orderBy(apiDownloads.downloadedAt);
  }

  // Branches
  async getBranch(id: string): Promise<Branch | undefined> {
    const result = await db.select().from(branches).where(eq(branches.id, id)).limit(1);
    return result[0];
  }

  async createBranch(branch: InsertBranch): Promise<Branch> {
    const result = await db.insert(branches).values(branch).returning();
    return result[0];
  }

  async updateBranch(id: string, updates: Partial<Branch>): Promise<Branch | undefined> {
    const result = await db.update(branches).set(updates).where(eq(branches.id, id)).returning();
    return result[0];
  }

  async deleteBranch(id: string): Promise<boolean> {
    const result = await db.delete(branches).where(eq(branches.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async getBranchesByOrganization(organizationId: string): Promise<Branch[]> {
    return await db.select().from(branches).where(eq(branches.organizationId, organizationId));
  }

  // Departments
  async getDepartment(id: string): Promise<Department | undefined> {
    const result = await db.select().from(departments).where(eq(departments.id, id)).limit(1);
    return result[0];
  }

  async createDepartment(dept: InsertDepartment): Promise<Department> {
    const result = await db.insert(departments).values(dept).returning();
    return result[0];
  }

  async updateDepartment(id: string, updates: Partial<Department>): Promise<Department | undefined> {
    const result = await db.update(departments).set(updates).where(eq(departments.id, id)).returning();
    return result[0];
  }

  async deleteDepartment(id: string): Promise<boolean> {
    const result = await db.delete(departments).where(eq(departments.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async getDepartmentsByBranch(branchId: string): Promise<Department[]> {
    return await db.select().from(departments).where(eq(departments.branchId, branchId));
  }

  async getDepartmentsByOrganization(organizationId: string): Promise<Department[]> {
    return await db.select().from(departments).where(eq(departments.organizationId, organizationId));
  }

  // Tasks
  async getTask(id: string): Promise<Task | undefined> {
    const result = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
    return result[0];
  }

  async createTask(task: InsertTask): Promise<Task> {
    const result = await db.insert(tasks).values(task).returning();
    return result[0];
  }

  async updateTask(id: string, updates: Partial<Task>): Promise<Task | undefined> {
    // Convert date strings to Date objects if they exist
    const processedUpdates = { ...updates };
    if (processedUpdates.updatedAt && typeof processedUpdates.updatedAt === 'string') {
      processedUpdates.updatedAt = new Date(processedUpdates.updatedAt);
    }
    if (processedUpdates.completedAt && typeof processedUpdates.completedAt === 'string') {
      processedUpdates.completedAt = new Date(processedUpdates.completedAt);
    }
    if (processedUpdates.dueDate && typeof processedUpdates.dueDate === 'string') {
      processedUpdates.dueDate = new Date(processedUpdates.dueDate);
    }
    
    const result = await db.update(tasks).set(processedUpdates).where(eq(tasks.id, id)).returning();
    return result[0];
  }

  async deleteTask(id: string): Promise<boolean> {
    const result = await db.delete(tasks).where(eq(tasks.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async getTasksByAssignee(assigneeId: string): Promise<Task[]> {
    return await db.select().from(tasks).where(eq(tasks.assigneeId, assigneeId));
  }

  async getTasksByAssigner(assignerId: string): Promise<Task[]> {
    return await db.select().from(tasks).where(eq(tasks.assignerId, assignerId));
  }

  async getTasksByOrganization(organizationId: string): Promise<Task[]> {
    // Join on assignerId (always present) to determine organization, use subquery for assignee name
    const result = await db
      .select({ 
        id: tasks.id,
        title: tasks.title,
        description: tasks.description,
        assigneeId: tasks.assigneeId,
        assignerId: tasks.assignerId,
        departmentId: tasks.departmentId,
        type: tasks.type,
        salesAmount: tasks.salesAmount,
        salesAchieved: tasks.salesAchieved,
        salesApproved: tasks.salesApproved,
        salesPendingApproval: tasks.salesPendingApproval,
        priority: tasks.priority,
        status: tasks.status,
        dueDate: tasks.dueDate,
        rating: tasks.rating,
        feedback: tasks.feedback,
        completedAt: tasks.completedAt,
        approvedAt: tasks.approvedAt,
        createdAt: tasks.createdAt,
        updatedAt: tasks.updatedAt,
        assigneeName: sql<string>`(SELECT name FROM users WHERE id = ${tasks.assigneeId})`,
      })
      .from(tasks)
      .innerJoin(users, eq(tasks.assignerId, users.id))
      .where(eq(users.organizationId, organizationId));
    return result;
  }

  async getTasksByBranch(branchId: string): Promise<Task[]> {
    // Join on assignerId (always present) to determine branch, use subquery for assignee name
    const result = await db
      .select({ 
        id: tasks.id,
        title: tasks.title,
        description: tasks.description,
        assigneeId: tasks.assigneeId,
        assignerId: tasks.assignerId,
        departmentId: tasks.departmentId,
        type: tasks.type,
        salesAmount: tasks.salesAmount,
        salesAchieved: tasks.salesAchieved,
        salesApproved: tasks.salesApproved,
        salesPendingApproval: tasks.salesPendingApproval,
        priority: tasks.priority,
        status: tasks.status,
        dueDate: tasks.dueDate,
        rating: tasks.rating,
        feedback: tasks.feedback,
        completedAt: tasks.completedAt,
        approvedAt: tasks.approvedAt,
        createdAt: tasks.createdAt,
        updatedAt: tasks.updatedAt,
        assigneeName: sql<string>`(SELECT name FROM users WHERE id = ${tasks.assigneeId})`,
      })
      .from(tasks)
      .innerJoin(users, eq(tasks.assignerId, users.id))
      .where(eq(users.branchId, branchId));
    return result;
  }

  async getTasksByDepartment(departmentId: string): Promise<Task[]> {
    return await db.select().from(tasks).where(eq(tasks.departmentId, departmentId));
  }

  async getAllTasks(): Promise<Task[]> {
    return await db.select().from(tasks);
  }

  async getUserTaskStatistics(): Promise<any[]> {
    try {
      const result = await db
        .select({
          userId: tasks.assigneeId,
          totalTasks: sql<number>`COUNT(*)`.as('totalTasks'),
          completedTasks: sql<number>`COUNT(CASE WHEN ${tasks.status} = 'Completed' THEN 1 END)`.as('completedTasks'),
          overdueTasks: sql<number>`COUNT(CASE WHEN ${tasks.dueDate} < NOW() AND ${tasks.status} != 'Completed' THEN 1 END)`.as('overdueTasks'),
          urgentTasks: sql<number>`COUNT(CASE WHEN ${tasks.dueDate} >= NOW() AND ${tasks.dueDate} <= NOW() + INTERVAL '3 days' AND ${tasks.status} != 'Completed' THEN 1 END)`.as('urgentTasks'),
          completionRate: sql<number>`CASE WHEN COUNT(*) > 0 THEN ROUND((COUNT(CASE WHEN ${tasks.status} = 'Completed' THEN 1 END) * 100.0 / COUNT(*)), 1) ELSE 0 END`.as('completionRate')
        })
        .from(tasks)
        .where(isNotNull(tasks.assigneeId))
        .groupBy(tasks.assigneeId);

      return result;
    } catch (error) {
      console.error('Error getting user task statistics:', error);
      return [];
    }
  }

  // Website Visitor Analytics Methods
  async getVisitorAnalytics(days: number): Promise<any[]> {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const result = await db
        .select({
          date: sql<string>`DATE(${apiUsage.timestamp})`.as('date'),
          uniqueVisitors: sql<number>`COUNT(DISTINCT ${apiUsage.clientIP})`.as('uniqueVisitors'),
          totalPageViews: sql<number>`COUNT(*)`.as('totalPageViews'),
          uniqueIPs: sql<number>`COUNT(DISTINCT ${apiUsage.clientIP})`.as('uniqueIPs'),
          bounceRate: sql<number>`0`.as('bounceRate') // Calculate based on single page visits
        })
        .from(apiUsage)
        .where(sql`${apiUsage.timestamp} >= ${startDate}`)
        .groupBy(sql`DATE(${apiUsage.timestamp})`)
        .orderBy(sql`DATE(${apiUsage.timestamp})`);

      // Fill missing dates with zero values
      const filledResults = [];
      for (let i = 0; i < days; i++) {
        const currentDate = new Date();
        currentDate.setDate(currentDate.getDate() - (days - 1 - i));
        const dateStr = currentDate.toISOString().split('T')[0];
        
        const existingData = result.find(r => r.date === dateStr);
        filledResults.push({
          date: dateStr,
          uniqueVisitors: parseInt(String(existingData?.uniqueVisitors || 0)),
          totalPageViews: parseInt(String(existingData?.totalPageViews || 0)),
          uniqueIPs: parseInt(String(existingData?.uniqueIPs || 0)),
          bounceRate: parseFloat(String(existingData?.bounceRate || 0))
        });
      }

      return filledResults;
    } catch (error) {
      console.error('Error getting visitor analytics:', error);
      return [];
    }
  }

  async getVisitorSummary(days: number): Promise<any> {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      // Get total visitors and page views
      const totalStats = await db
        .select({
          totalVisitors: sql<number>`COUNT(DISTINCT ${apiUsage.clientIP})`.as('totalVisitors'),
          totalPageViews: sql<number>`COUNT(*)`.as('totalPageViews'),
          avgPageViewsPerVisitor: sql<number>`ROUND(COUNT(*)::decimal / GREATEST(COUNT(DISTINCT ${apiUsage.clientIP}), 1), 2)`.as('avgPageViewsPerVisitor')
        })
        .from(apiUsage)
        .where(sql`${apiUsage.timestamp} >= ${startDate}`);

      // Get top countries
      const topCountries = await db
        .select({
          country: apiUsage.country,
          count: sql<number>`COUNT(DISTINCT ${apiUsage.clientIP})`.as('count')
        })
        .from(apiUsage)
        .where(sql`${apiUsage.timestamp} >= ${startDate} AND ${apiUsage.country} IS NOT NULL`)
        .groupBy(apiUsage.country)
        .orderBy(sql`COUNT(DISTINCT ${apiUsage.clientIP}) DESC`)
        .limit(10);

      // Get top browsers
      const topBrowsers = await db
        .select({
          browser: apiUsage.browserName,
          count: sql<number>`COUNT(DISTINCT ${apiUsage.clientIP})`.as('count')
        })
        .from(apiUsage)
        .where(sql`${apiUsage.timestamp} >= ${startDate} AND ${apiUsage.browserName} IS NOT NULL`)
        .groupBy(apiUsage.browserName)
        .orderBy(sql`COUNT(DISTINCT ${apiUsage.clientIP}) DESC`)
        .limit(10);

      // Get top device types
      const topDeviceTypes = await db
        .select({
          device: apiUsage.deviceType,
          count: sql<number>`COUNT(DISTINCT ${apiUsage.clientIP})`.as('count')
        })
        .from(apiUsage)
        .where(sql`${apiUsage.timestamp} >= ${startDate} AND ${apiUsage.deviceType} IS NOT NULL`)
        .groupBy(apiUsage.deviceType)
        .orderBy(sql`COUNT(DISTINCT ${apiUsage.clientIP}) DESC`)
        .limit(10);

      return {
        totalVisitors: parseInt(String(totalStats[0]?.totalVisitors || 0)),
        totalPageViews: parseInt(String(totalStats[0]?.totalPageViews || 0)),
        avgPageViewsPerVisitor: parseFloat(String(totalStats[0]?.avgPageViewsPerVisitor || 0)),
        topCountries: topCountries || [],
        topBrowsers: topBrowsers || [],
        topDeviceTypes: topDeviceTypes || []
      };
    } catch (error) {
      console.error('Error getting visitor summary:', error);
      return {
        totalVisitors: 0,
        totalPageViews: 0,
        avgPageViewsPerVisitor: 0.0,
        topCountries: [],
        topBrowsers: [],
        topDeviceTypes: []
      };
    }
  }

  // Task Subtasks
  async getTaskSubtask(id: string): Promise<TaskSubtask | undefined> {
    const result = await db.select().from(taskSubtasks).where(eq(taskSubtasks.id, id)).limit(1);
    return result[0];
  }

  async createTaskSubtask(subtask: InsertTaskSubtask): Promise<TaskSubtask> {
    const result = await db.insert(taskSubtasks).values(subtask).returning();
    return result[0];
  }

  async updateTaskSubtask(id: string, updates: Partial<TaskSubtask>): Promise<TaskSubtask | undefined> {
    const result = await db.update(taskSubtasks).set(updates).where(eq(taskSubtasks.id, id)).returning();
    return result[0];
  }

  async deleteTaskSubtask(id: string): Promise<boolean> {
    const result = await db.delete(taskSubtasks).where(eq(taskSubtasks.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async getTaskSubtasksByTask(taskId: string): Promise<TaskSubtask[]> {
    return await db.select().from(taskSubtasks).where(eq(taskSubtasks.taskId, taskId));
  }

  async getTaskSubtasksByAssignee(assigneeId: string): Promise<TaskSubtask[]> {
    return await db.select().from(taskSubtasks).where(eq(taskSubtasks.assigneeId, assigneeId));
  }

  // Task Attachments
  async getTaskAttachment(id: string): Promise<TaskAttachment | undefined> {
    const result = await db.select().from(taskAttachments).where(eq(taskAttachments.id, id)).limit(1);
    return result[0];
  }

  async getTaskAttachments(taskId: string): Promise<TaskAttachment[]> {
    return await db.select().from(taskAttachments).where(eq(taskAttachments.taskId, taskId)).orderBy(taskAttachments.createdAt);
  }

  async createTaskAttachment(attachment: InsertTaskAttachment): Promise<TaskAttachment> {
    const result = await db.insert(taskAttachments).values(attachment).returning();
    return result[0];
  }

  async deleteTaskAttachment(id: string): Promise<boolean> {
    const result = await db.delete(taskAttachments).where(eq(taskAttachments.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Groups
  async getGroup(id: string): Promise<Group | undefined> {
    const result = await db.select().from(groups).where(eq(groups.id, id)).limit(1);
    return result[0];
  }

  async createGroup(group: InsertGroup): Promise<Group> {
    const result = await db.insert(groups).values(group).returning();
    return result[0];
  }

  async updateGroup(id: string, updates: Partial<Group>): Promise<Group | undefined> {
    const result = await db.update(groups).set(updates).where(eq(groups.id, id)).returning();
    return result[0];
  }

  async deleteGroup(id: string): Promise<boolean> {
    const result = await db.delete(groups).where(eq(groups.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async getGroupsByOrganization(organizationId: string): Promise<Group[]> {
    return await db.select().from(groups).where(eq(groups.organizationId, organizationId));
  }

  async addUserToGroup(groupId: string, userId: string): Promise<boolean> {
    try {
      await db.insert(groupMembers).values({ groupId, userId });
      return true;
    } catch {
      return false;
    }
  }

  async removeUserFromGroup(groupId: string, userId: string): Promise<boolean> {
    const result = await db.delete(groupMembers)
      .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, userId)));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async getGroupMembers(groupId: string): Promise<string[]> {
    const result = await db.select({ userId: groupMembers.userId })
      .from(groupMembers)
      .where(eq(groupMembers.groupId, groupId));
    return result.map(r => r.userId);
  }

  async getGroupMembersWithDetails(groupId: string): Promise<User[]> {
    const result = await db.select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      avatar: users.avatar,
      organizationId: users.organizationId,
      branchId: users.branchId,
      departmentId: users.departmentId
    })
      .from(groupMembers)
      .innerJoin(users, eq(groupMembers.userId, users.id))
      .where(eq(groupMembers.groupId, groupId));
    return result;
  }

  // Messages
  async getMessage(id: string): Promise<Message | undefined> {
    const result = await db.select().from(messages).where(eq(messages.id, id)).limit(1);
    return result[0];
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const result = await db.insert(messages).values(message).returning();
    return result[0];
  }

  async updateMessage(id: string, updates: Partial<Message>): Promise<Message | undefined> {
    const result = await db.update(messages).set(updates).where(eq(messages.id, id)).returning();
    return result[0];
  }

  async deleteMessage(id: string): Promise<boolean> {
    const result = await db.delete(messages).where(eq(messages.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async getDirectMessages(userId1: string, userId2: string): Promise<Message[]> {
    const result1 = await db.select().from(messages)
      .where(
        and(
          eq(messages.senderId, userId1),
          eq(messages.receiverId, userId2)
        )
      );
    
    const result2 = await db.select().from(messages)
      .where(
        and(
          eq(messages.senderId, userId2),
          eq(messages.receiverId, userId1)
        )
      );
    
    return [...result1, ...result2].sort((a, b) => 
      new Date(a.createdAt!).getTime() - new Date(b.createdAt!).getTime()
    );
  }

  async getGroupMessages(groupId: string): Promise<Message[]> {
    return await db.select().from(messages).where(eq(messages.groupId, groupId));
  }

  async getUserMessages(userId: string): Promise<Message[]> {
    // Optimized query with indexes - fetch all required fields efficiently
    return await db.select().from(messages).where(
      or(
        eq(messages.senderId, userId),
        eq(messages.receiverId, userId),
        and(
          isNotNull(messages.groupId),
          sql`${messages.groupId} IN (
            SELECT group_id FROM group_members WHERE user_id = ${userId}
          )`
        )
      )
    ).orderBy(desc(messages.createdAt)).limit(100);
  }

  async getUnreadMessageCounts(userId: string): Promise<{
    totalUnreadChats: number;
    unreadCountsByChat: { [senderId: string]: number };
  }> {
    try {
      // Simple optimized query to get unread messages
      const unreadMessages = await db.select({
        senderId: messages.senderId
      })
      .from(messages)
      .where(and(
        eq(messages.receiverId, userId),
        eq(messages.read, false)
      ));

      // Group by sender to count unread messages per chat
      const unreadCountsByChat: { [senderId: string]: number } = {};
      
      unreadMessages.forEach(message => {
        if (message.senderId) {
          unreadCountsByChat[message.senderId] = (unreadCountsByChat[message.senderId] || 0) + 1;
        }
      });

      // Total number of chats with unread messages
      const totalUnreadChats = Object.keys(unreadCountsByChat).length;

      return {
        totalUnreadChats,
        unreadCountsByChat
      };
    } catch (error) {
      console.error('Database error in getUnreadMessageCounts:', error);
      // Return empty state on error to prevent app crashes
      return {
        totalUnreadChats: 0,
        unreadCountsByChat: {}
      };
    }
  }

  // Meetings
  async getMeeting(id: string): Promise<Meeting | undefined> {
    const result = await db.select().from(meetings).where(eq(meetings.id, id)).limit(1);
    return result[0];
  }

  async createMeeting(meeting: InsertMeeting): Promise<Meeting> {
    const result = await db.insert(meetings).values(meeting).returning();
    return result[0];
  }

  async updateMeeting(id: string, updates: Partial<Meeting>): Promise<Meeting | undefined> {
    const result = await db.update(meetings).set(updates).where(eq(meetings.id, id)).returning();
    return result[0];
  }

  async deleteMeeting(id: string): Promise<boolean> {
    const result = await db.delete(meetings).where(eq(meetings.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async getMeetingsByOrganization(organizationId: string): Promise<Meeting[]> {
    const meetingsList = await db.select().from(meetings).where(eq(meetings.organizationId, organizationId));
    
    // Add attendees to each meeting - return full MeetingAttendee objects for backend filtering
    // The UI will handle the structure appropriately
    const meetingsWithAttendees = await Promise.all(
      meetingsList.map(async (meeting) => {
        const attendeeRecords = await this.getMeetingAttendees(meeting.id);
        return { ...meeting, attendees: attendeeRecords };
      })
    );
    
    return meetingsWithAttendees as any;
  }

  async getMeetingsByOrganizer(organizerId: string): Promise<Meeting[]> {
    return await db.select().from(meetings).where(eq(meetings.organizerId, organizerId));
  }

  // Enhanced Meeting Attendees - supports both internal and external participants
  async getMeetingAttendee(id: string): Promise<MeetingAttendee | undefined> {
    const [attendee] = await db.select().from(meetingAttendees).where(eq(meetingAttendees.id, id));
    return attendee || undefined;
  }

  async createMeetingAttendee(attendee: InsertMeetingAttendee): Promise<MeetingAttendee> {
    const [newAttendee] = await db.insert(meetingAttendees).values(attendee).returning();
    return newAttendee;
  }

  async updateMeetingAttendee(id: string, updates: Partial<MeetingAttendee>): Promise<MeetingAttendee | undefined> {
    const [updatedAttendee] = await db
      .update(meetingAttendees)
      .set(updates)
      .where(eq(meetingAttendees.id, id))
      .returning();
    return updatedAttendee || undefined;
  }

  async deleteMeetingAttendee(id: string): Promise<boolean> {
    const result = await db.delete(meetingAttendees).where(eq(meetingAttendees.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async getMeetingAttendees(meetingId: string): Promise<MeetingAttendee[]> {
    return await db.select().from(meetingAttendees).where(eq(meetingAttendees.meetingId, meetingId));
  }

  async addInternalAttendee(meetingId: string, userId: string): Promise<MeetingAttendee> {
    const [attendee] = await db.insert(meetingAttendees).values({
      meetingId,
      userId,
      attendeeType: 'internal',
      status: 'invited'
    }).returning();
    return attendee;
  }

  async addMeetingAttendee(meetingId: string, userId: string, type: string = 'internal'): Promise<MeetingAttendee> {
    const [attendee] = await db.insert(meetingAttendees).values({
      meetingId,
      userId,
      attendeeType: type,
      status: 'invited'
    }).returning();
    return attendee;
  }

  async addExternalAttendee(meetingId: string, name: string, email: string, company?: string): Promise<MeetingAttendee> {
    const [attendee] = await db.insert(meetingAttendees).values({
      meetingId,
      externalName: name,
      externalEmail: email,
      externalCompany: company,
      attendeeType: 'external',
      status: 'invited'
    }).returning();
    return attendee;
  }

  async updateAttendeeStatus(attendeeId: string, status: string): Promise<boolean> {
    const result = await db
      .update(meetingAttendees)
      .set({ status })
      .where(eq(meetingAttendees.id, attendeeId));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Meeting Records - for tracking meeting outcomes
  async getMeetingRecord(id: string): Promise<MeetingRecord | undefined> {
    const [record] = await db.select().from(meetingRecords).where(eq(meetingRecords.id, id));
    return record || undefined;
  }

  async createMeetingRecord(record: InsertMeetingRecord): Promise<MeetingRecord> {
    const [newRecord] = await db.insert(meetingRecords).values(record).returning();
    return newRecord;
  }

  async updateMeetingRecord(id: string, updates: Partial<MeetingRecord>): Promise<MeetingRecord | undefined> {
    const [updatedRecord] = await db
      .update(meetingRecords)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(meetingRecords.id, id))
      .returning();
    return updatedRecord || undefined;
  }

  async deleteMeetingRecord(id: string): Promise<boolean> {
    const result = await db.delete(meetingRecords).where(eq(meetingRecords.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async getMeetingRecords(meetingId: string): Promise<MeetingRecord[]> {
    return await db.select().from(meetingRecords).where(eq(meetingRecords.meetingId, meetingId));
  }

  async getMeetingRecordsByUser(userId: string): Promise<MeetingRecord[]> {
    return await db.select().from(meetingRecords).where(eq(meetingRecords.recordedBy, userId));
  }

  async getMeetingRecordsByOrganization(organizationId: string): Promise<MeetingRecord[]> {
    return await db.select()
      .from(meetingRecords)
      .leftJoin(meetings, eq(meetingRecords.meetingId, meetings.id))
      .where(eq(meetings.organizationId, organizationId));
  }

  // Challenges
  async getChallenge(id: string): Promise<Challenge | undefined> {
    const [challenge] = await db.select().from(challenges).where(eq(challenges.id, id));
    return challenge || undefined;
  }

  async createChallenge(challenge: InsertChallenge): Promise<Challenge> {
    const [newChallenge] = await db.insert(challenges).values(challenge).returning();
    return newChallenge;
  }

  async updateChallenge(id: string, updates: Partial<Challenge>): Promise<Challenge | undefined> {
    const [updatedChallenge] = await db
      .update(challenges)
      .set(updates)
      .where(eq(challenges.id, id))
      .returning();
    return updatedChallenge || undefined;
  }

  async deleteChallenge(id: string): Promise<boolean> {
    const result = await db.delete(challenges).where(eq(challenges.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async getChallengesByOrganization(organizationId: string): Promise<Challenge[]> {
    return await db.select().from(challenges).where(eq(challenges.organizationId, organizationId));
  }

  async getActiveChallenges(organizationId: string): Promise<Challenge[]> {
    return await db.select().from(challenges)
      .where(and(eq(challenges.organizationId, organizationId), eq(challenges.isActive, true)));
  }

  // Challenge Rewards
  async getChallengeReward(id: string): Promise<ChallengeReward | undefined> {
    const [reward] = await db.select().from(challengeRewards).where(eq(challengeRewards.id, id));
    return reward || undefined;
  }

  async createChallengeReward(reward: InsertChallengeReward): Promise<ChallengeReward> {
    const [newReward] = await db.insert(challengeRewards).values(reward).returning();
    return newReward;
  }

  async updateChallengeReward(id: string, updates: Partial<ChallengeReward>): Promise<ChallengeReward | undefined> {
    const [updatedReward] = await db
      .update(challengeRewards)
      .set(updates)
      .where(eq(challengeRewards.id, id))
      .returning();
    return updatedReward || undefined;
  }

  async deleteChallengeReward(id: string): Promise<boolean> {
    const result = await db.delete(challengeRewards).where(eq(challengeRewards.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async getRewardsByChallenge(challengeId: string): Promise<ChallengeReward[]> {
    return await db.select().from(challengeRewards).where(eq(challengeRewards.challengeId, challengeId));
  }

  async getRewardsByBranch(branchId: string): Promise<ChallengeReward[]> {
    return await db.select().from(challengeRewards)
      .where(and(
        eq(challengeRewards.branchId, branchId),
        eq(challengeRewards.isActive, true)
      ))
      .orderBy(desc(challengeRewards.createdAt));
  }

  async getRewardsByOrganization(organizationId: string): Promise<ChallengeReward[]> {
    return await db.select().from(challengeRewards)
      .where(and(
        eq(challengeRewards.organizationId, organizationId),
        eq(challengeRewards.isActive, true)
      ))
      .orderBy(desc(challengeRewards.createdAt));
  }

  // Reward Claims (Approval Workflow)
  async getRewardClaim(id: string): Promise<RewardClaim | undefined> {
    const [claim] = await db.select().from(rewardClaims).where(eq(rewardClaims.id, id));
    return claim || undefined;
  }

  async createRewardClaim(claim: InsertRewardClaim): Promise<RewardClaim> {
    const [newClaim] = await db.insert(rewardClaims).values(claim).returning();
    return newClaim;
  }

  async updateRewardClaim(id: string, updates: Partial<RewardClaim>): Promise<RewardClaim | undefined> {
    const [updatedClaim] = await db.update(rewardClaims)
      .set({ ...updates, reviewedAt: new Date() })
      .where(eq(rewardClaims.id, id))
      .returning();
    return updatedClaim || undefined;
  }

  async getRewardClaimsByUser(userId: string): Promise<RewardClaim[]> {
    return await db.select().from(rewardClaims)
      .where(eq(rewardClaims.claimedBy, userId))
      .orderBy(desc(rewardClaims.claimedAt));
  }

  async getRewardClaimsByReward(rewardId: string): Promise<RewardClaim[]> {
    return await db.select().from(rewardClaims)
      .where(eq(rewardClaims.rewardId, rewardId))
      .orderBy(desc(rewardClaims.claimedAt));
  }

  async getPendingRewardClaims(approverId: string, role: string): Promise<RewardClaim[]> {
    // Get the user's scope for approval
    const [user] = await db.select().from(users).where(eq(users.id, approverId));
    if (!user) return [];

    let whereClause;
    if (role === 'Admin') {
      // Admin can approve all organization rewards
      whereClause = and(
        eq(rewardClaims.status, 'pending'),
        eq(rewardClaims.organizationId, user.organizationId!)
      );
    } else if (role === 'Branch Manager') {
      // Branch Manager can approve their branch rewards
      whereClause = and(
        eq(rewardClaims.status, 'pending'),
        eq(rewardClaims.branchId, user.branchId!)
      );
    } else if (role === 'Coordinator') {
      // Coordinator can approve their department rewards
      whereClause = and(
        eq(rewardClaims.status, 'pending'),
        eq(rewardClaims.departmentId, user.departmentId!)
      );
    } else {
      return [];
    }

    return await db.select().from(rewardClaims)
      .where(whereClause)
      .orderBy(desc(rewardClaims.claimedAt));
  }

  async approveRewardClaim(claimId: string, approverId: string, notes?: string): Promise<RewardClaim | undefined> {
    const [approver] = await db.select().from(users).where(eq(users.id, approverId));
    if (!approver) return undefined;

    const [updatedClaim] = await db.update(rewardClaims)
      .set({
        status: 'approved',
        approvedBy: approverId,
        approvedByRole: approver.role,
        approvalNotes: notes,
        reviewedAt: new Date()
      })
      .where(eq(rewardClaims.id, claimId))
      .returning();
    
    return updatedClaim || undefined;
  }

  async rejectRewardClaim(claimId: string, approverId: string, reason: string): Promise<RewardClaim | undefined> {
    const [approver] = await db.select().from(users).where(eq(users.id, approverId));
    if (!approver) return undefined;

    // Get the claim to refund points
    const [claim] = await db.select().from(rewardClaims).where(eq(rewardClaims.id, claimId));
    if (claim) {
      // Refund the points to the user
      await this.addUserPoints({
        userId: claim.claimedBy,
        points: claim.pointsUsed,
        source: 'reward_refund',
        description: `Refund for rejected reward claim: ${reason}`,
        challengeId: null
      });
    }

    const [updatedClaim] = await db.update(rewardClaims)
      .set({
        status: 'rejected',
        approvedBy: approverId,
        approvedByRole: approver.role,
        rejectionReason: reason,
        reviewedAt: new Date()
      })
      .where(eq(rewardClaims.id, claimId))
      .returning();
    
    return updatedClaim || undefined;
  }

  // User Challenges
  async getUserChallenge(id: string): Promise<UserChallenge | undefined> {
    const [userChallenge] = await db.select().from(userChallenges).where(eq(userChallenges.id, id));
    return userChallenge || undefined;
  }

  async createUserChallenge(userChallenge: InsertUserChallenge): Promise<UserChallenge> {
    const [newUserChallenge] = await db.insert(userChallenges).values(userChallenge).returning();
    return newUserChallenge;
  }

  async updateUserChallenge(id: string, updates: Partial<UserChallenge>): Promise<UserChallenge | undefined> {
    const [updatedUserChallenge] = await db
      .update(userChallenges)
      .set(updates)
      .where(eq(userChallenges.id, id))
      .returning();
    return updatedUserChallenge || undefined;
  }

  async deleteUserChallenge(id: string): Promise<boolean> {
    const result = await db.delete(userChallenges).where(eq(userChallenges.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async getUserChallengesByUser(userId: string): Promise<UserChallenge[]> {
    return await db.select().from(userChallenges).where(eq(userChallenges.userId, userId));
  }

  async getActiveChallengesByUser(userId: string): Promise<UserChallenge[]> {
    return await db.select().from(userChallenges)
      .where(and(eq(userChallenges.userId, userId), eq(userChallenges.status, "active")));
  }

  async getCompletedChallengesByUser(userId: string): Promise<UserChallenge[]> {
    return await db.select().from(userChallenges)
      .where(and(eq(userChallenges.userId, userId), eq(userChallenges.status, "completed")));
  }

  async updateChallengeProgress(userId: string, challengeId: string, progress: number): Promise<boolean> {
    const result = await db
      .update(userChallenges)
      .set({ progress, updatedAt: new Date() })
      .where(and(eq(userChallenges.userId, userId), eq(userChallenges.challengeId, challengeId)));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // User Points
  async getUserPoints(userId: string): Promise<UserPoints[]> {
    return await db.select().from(userPoints).where(eq(userPoints.userId, userId));
  }

  async createUserPoints(points: InsertUserPoints): Promise<UserPoints> {
    const [newPoints] = await db.insert(userPoints).values(points).returning();
    return newPoints;
  }

  async addUserPoints(points: InsertUserPoints): Promise<UserPoints> {
    const [newPoints] = await db.insert(userPoints).values(points).returning();
    return newPoints;
  }

  async getTotalPointsByUser(userId: string): Promise<number> {
    const result = await db
      .select({ total: userPoints.points })
      .from(userPoints)
      .where(eq(userPoints.userId, userId));
    return result.reduce((sum, row) => sum + row.total, 0);
  }

  async getLeaderboard(organizationId: string, limit: number = 10): Promise<Array<{ userId: string; totalPoints: number; name: string }>> {
    // Use a proper aggregation query instead of client-side grouping
    const result = await db
      .select({
        userId: userPoints.userId,
        totalPoints: sql<number>`SUM(${userPoints.points})`.as('totalPoints'),
        name: users.name
      })
      .from(userPoints)
      .leftJoin(users, eq(userPoints.userId, users.id))
      .where(eq(users.organizationId, organizationId))
      .groupBy(userPoints.userId, users.name)
      .orderBy(sql`SUM(${userPoints.points}) DESC`)
      .limit(limit);
    
    return result.map(row => ({
      userId: row.userId,
      totalPoints: row.totalPoints || 0,
      name: row.name || 'Unknown'
    }));
  }

  // Game Scores
  async getGameScore(id: string): Promise<GameScore | undefined> {
    const [gameScore] = await db.select().from(gameScores).where(eq(gameScores.id, id));
    return gameScore || undefined;
  }

  async createGameScore(score: InsertGameScore): Promise<GameScore> {
    const [newScore] = await db.insert(gameScores).values(score).returning();
    return newScore;
  }

  async getGameScoresByUser(userId: string): Promise<GameScore[]> {
    return await db.select().from(gameScores).where(eq(gameScores.userId, userId));
  }

  async getGameScoresByType(gameType: string, userId: string): Promise<GameScore[]> {
    return await db.select().from(gameScores)
      .where(and(eq(gameScores.gameType, gameType), eq(gameScores.userId, userId)));
  }

  async getTopGameScores(gameType: string, limit: number = 10): Promise<GameScore[]> {
    return await db.select().from(gameScores)
      .where(eq(gameScores.gameType, gameType))
      .orderBy(gameScores.score)
      .limit(limit);
  }

  // Audit Logs
  async createAuditLog(auditLog: InsertAuditLog): Promise<AuditLog> {
    const [created] = await db.insert(auditLogs).values(auditLog).returning();
    return created;
  }

  async getAuditLogs(
    organizationId?: string,
    startDate?: string,
    endDate?: string,
    action?: string,
    resourceType?: string,
    userId?: string,
    limit: number = 1000
  ): Promise<AuditLog[]> {
    let query = db.select().from(auditLogs);
    const conditions = [];

    // Filter by organization through user relationship
    if (organizationId) {
      query = query.leftJoin(users, eq(auditLogs.userId, users.id));
      conditions.push(eq(users.organizationId, organizationId));
    }

    // Date range filter
    if (startDate) {
      conditions.push(sql`${auditLogs.timestamp} >= ${new Date(startDate)}`);
    }
    if (endDate) {
      const endDateTime = new Date(endDate);
      endDateTime.setHours(23, 59, 59, 999); // Include the entire end day
      conditions.push(sql`${auditLogs.timestamp} <= ${endDateTime}`);
    }

    // Action filter
    if (action && action !== 'all') {
      conditions.push(eq(auditLogs.action, action));
    }

    // Resource type filter
    if (resourceType && resourceType !== 'all') {
      conditions.push(eq(auditLogs.resourceType, resourceType));
    }

    // User filter
    if (userId && userId !== 'all') {
      conditions.push(eq(auditLogs.userId, userId));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    return await query
      .orderBy(desc(auditLogs.timestamp))
      .limit(limit);
  }

  // Priority Engine Methods
  async getTaskPriorityScore(taskId: string): Promise<any> {
    const [score] = await db.select().from(taskPriorityScores).where(eq(taskPriorityScores.taskId, taskId));
    return score || undefined;
  }

  async upsertTaskPriorityScore(score: any): Promise<any> {
    const existing = await this.getTaskPriorityScore(score.taskId);
    
    if (existing) {
      const [updated] = await db
        .update(taskPriorityScores)
        .set({ ...score, updatedAt: new Date(), calculatedAt: new Date() })
        .where(eq(taskPriorityScores.taskId, score.taskId))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(taskPriorityScores).values(score).returning();
      return created;
    }
  }

  async createAutoAssignmentLog(log: any): Promise<any> {
    const [created] = await db.insert(autoAssignmentLogs).values(log).returning();
    return created;
  }

  async getAutoAssignmentLogs(organizationId: string): Promise<any[]> {
    // Get logs through user organization relationship
    const result = await db
      .select()
      .from(autoAssignmentLogs)
      .leftJoin(users, eq(autoAssignmentLogs.toUserId, users.id))
      .where(eq(users.organizationId, organizationId))
      .orderBy(desc(autoAssignmentLogs.createdAt));
    
    return result.map(r => r.auto_assignment_logs);
  }

  async getPendingAutoAssignments(userId: string): Promise<any[]> {
    return await db
      .select()
      .from(autoAssignmentLogs)
      .where(
        and(
          eq(autoAssignmentLogs.toUserId, userId),
          eq(autoAssignmentLogs.status, 'pending')
        )
      )
      .orderBy(desc(autoAssignmentLogs.createdAt));
  }

  // Behavior Analytics Implementation
  // Behavior Patterns
  async getBehaviorPattern(id: string): Promise<BehaviorPattern | undefined> {
    const [pattern] = await db.select().from(behaviorPatterns).where(eq(behaviorPatterns.id, id));
    return pattern;
  }

  async createBehaviorPattern(pattern: InsertBehaviorPattern): Promise<BehaviorPattern> {
    const [created] = await db.insert(behaviorPatterns).values(pattern).returning();
    return created;
  }

  async updateBehaviorPattern(id: string, updates: Partial<BehaviorPattern>): Promise<BehaviorPattern | undefined> {
    const [updated] = await db
      .update(behaviorPatterns)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(behaviorPatterns.id, id))
      .returning();
    return updated;
  }

  async deleteBehaviorPattern(id: string): Promise<boolean> {
    const result = await db.delete(behaviorPatterns).where(eq(behaviorPatterns.id, id));
    return result.rowCount > 0;
  }

  async getBehaviorPatternsByUser(userId: string): Promise<BehaviorPattern[]> {
    return await db
      .select()
      .from(behaviorPatterns)
      .where(eq(behaviorPatterns.userId, userId))
      .orderBy(desc(behaviorPatterns.lastObserved));
  }

  async getBehaviorPatternsByType(userId: string, patternType: string): Promise<BehaviorPattern[]> {
    return await db
      .select()
      .from(behaviorPatterns)
      .where(
        and(
          eq(behaviorPatterns.userId, userId),
          eq(behaviorPatterns.patternType, patternType)
        )
      )
      .orderBy(desc(behaviorPatterns.lastObserved));
  }

  // Productivity Trends
  async getProductivityTrend(id: string): Promise<ProductivityTrend | undefined> {
    const [trend] = await db.select().from(productivityTrends).where(eq(productivityTrends.id, id));
    return trend;
  }

  async createProductivityTrend(trend: InsertProductivityTrend): Promise<ProductivityTrend> {
    const [created] = await db.insert(productivityTrends).values(trend).returning();
    return created;
  }

  async updateProductivityTrend(id: string, updates: Partial<ProductivityTrend>): Promise<ProductivityTrend | undefined> {
    const [updated] = await db
      .update(productivityTrends)
      .set(updates)
      .where(eq(productivityTrends.id, id))
      .returning();
    return updated;
  }

  async deleteProductivityTrend(id: string): Promise<boolean> {
    const result = await db.delete(productivityTrends).where(eq(productivityTrends.id, id));
    return result.rowCount > 0;
  }

  async getProductivityTrendsByUser(userId: string): Promise<ProductivityTrend[]> {
    return await db
      .select()
      .from(productivityTrends)
      .where(eq(productivityTrends.userId, userId))
      .orderBy(desc(productivityTrends.calculatedAt));
  }

  async getProductivityTrendsByMetric(userId: string, metric: string): Promise<ProductivityTrend[]> {
    return await db
      .select()
      .from(productivityTrends)
      .where(
        and(
          eq(productivityTrends.userId, userId),
          eq(productivityTrends.metric, metric)
        )
      )
      .orderBy(desc(productivityTrends.calculatedAt));
  }

  // Behavior Insights
  async getBehaviorInsight(id: string): Promise<BehaviorInsight | undefined> {
    const [insight] = await db.select().from(behaviorInsights).where(eq(behaviorInsights.id, id));
    return insight;
  }

  async createBehaviorInsight(insight: InsertBehaviorInsight): Promise<BehaviorInsight> {
    const [created] = await db.insert(behaviorInsights).values(insight).returning();
    return created;
  }

  async updateBehaviorInsight(id: string, updates: Partial<BehaviorInsight>): Promise<BehaviorInsight | undefined> {
    const [updated] = await db
      .update(behaviorInsights)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(behaviorInsights.id, id))
      .returning();
    return updated;
  }

  async deleteBehaviorInsight(id: string): Promise<boolean> {
    const result = await db.delete(behaviorInsights).where(eq(behaviorInsights.id, id));
    return result.rowCount > 0;
  }

  async getBehaviorInsightsByUser(userId: string): Promise<BehaviorInsight[]> {
    return await db
      .select()
      .from(behaviorInsights)
      .where(eq(behaviorInsights.userId, userId))
      .orderBy(desc(behaviorInsights.createdAt));
  }

  async getActiveBehaviorInsightsByUser(userId: string): Promise<BehaviorInsight[]> {
    return await db
      .select()
      .from(behaviorInsights)
      .where(
        and(
          eq(behaviorInsights.userId, userId),
          eq(behaviorInsights.status, 'active')
        )
      )
      .orderBy(desc(behaviorInsights.createdAt));
  }

  async acknowledgeBehaviorInsight(id: string): Promise<boolean> {
    const result = await db
      .update(behaviorInsights)
      .set({ 
        status: 'acknowledged', 
        acknowledgedAt: new Date(),
        updatedAt: new Date() 
      })
      .where(eq(behaviorInsights.id, id));
    return result.rowCount > 0;
  }

  async resolveBehaviorInsight(id: string): Promise<boolean> {
    const result = await db
      .update(behaviorInsights)
      .set({ 
        status: 'resolved', 
        resolvedAt: new Date(),
        updatedAt: new Date() 
      })
      .where(eq(behaviorInsights.id, id));
    return result.rowCount > 0;
  }

  // User Behavior Profiles
  async getUserBehaviorProfile(userId: string): Promise<UserBehaviorProfile | undefined> {
    const [profile] = await db
      .select()
      .from(userBehaviorProfiles)
      .where(eq(userBehaviorProfiles.userId, userId));
    return profile;
  }

  async createUserBehaviorProfile(profile: InsertUserBehaviorProfile): Promise<UserBehaviorProfile> {
    const [created] = await db.insert(userBehaviorProfiles).values(profile).returning();
    return created;
  }

  async updateUserBehaviorProfile(userId: string, updates: Partial<UserBehaviorProfile>): Promise<UserBehaviorProfile | undefined> {
    const [updated] = await db
      .update(userBehaviorProfiles)
      .set({ ...updates, lastUpdated: new Date() })
      .where(eq(userBehaviorProfiles.userId, userId))
      .returning();
    return updated;
  }

  async deleteUserBehaviorProfile(userId: string): Promise<boolean> {
    const result = await db.delete(userBehaviorProfiles).where(eq(userBehaviorProfiles.userId, userId));
    return result.rowCount > 0;
  }

  // Subscriptions
  async getSubscription(id: string): Promise<Subscription | undefined> {
    const [subscription] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.id, id));
    return subscription;
  }

  async createSubscription(subscription: InsertSubscription): Promise<Subscription> {
    const [created] = await db.insert(subscriptions).values(subscription).returning();
    return created;
  }

  async updateSubscription(id: string, updates: Partial<Subscription>): Promise<Subscription | undefined> {
    const [updated] = await db
      .update(subscriptions)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(subscriptions.id, id))
      .returning();
    return updated;
  }

  async deleteSubscription(id: string): Promise<boolean> {
    const result = await db.delete(subscriptions).where(eq(subscriptions.id, id));
    return result.rowCount > 0;
  }

  async getUserSubscription(userId: string): Promise<Subscription | undefined> {
    const [subscription] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
      .orderBy(desc(subscriptions.createdAt));
    return subscription;
  }

  async getOrganizationSubscription(organizationId: string): Promise<Subscription | undefined> {
    const [subscription] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.organizationId, organizationId))
      .orderBy(desc(subscriptions.createdAt));
    return subscription;
  }

  // Payment Transactions
  async getPaymentTransaction(id: string): Promise<PaymentTransaction | undefined> {
    const [transaction] = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.id, id));
    return transaction;
  }

  async createPaymentTransaction(transaction: InsertPaymentTransaction): Promise<PaymentTransaction> {
    const [created] = await db.insert(paymentTransactions).values(transaction).returning();
    return created;
  }

  async updatePaymentTransaction(id: string, updates: Partial<PaymentTransaction>): Promise<PaymentTransaction | undefined> {
    const [updated] = await db
      .update(paymentTransactions)
      .set(updates)
      .where(eq(paymentTransactions.id, id))
      .returning();
    return updated;
  }

  async getPaymentTransactionsByUser(userId: string): Promise<PaymentTransaction[]> {
    return await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.userId, userId))
      .orderBy(desc(paymentTransactions.createdAt));
  }

  async getPaymentTransactionsBySubscription(subscriptionId: string): Promise<PaymentTransaction[]> {
    return await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.subscriptionId, subscriptionId))
      .orderBy(desc(paymentTransactions.createdAt));
  }

  // Crypto Payments
  async getCryptoPayment(id: string): Promise<CryptoPayment | undefined> {
    const [payment] = await db
      .select()
      .from(cryptoPayments)
      .where(eq(cryptoPayments.id, id));
    return payment;
  }

  async createCryptoPayment(payment: InsertCryptoPayment): Promise<CryptoPayment> {
    const [created] = await db.insert(cryptoPayments).values(payment).returning();
    return created;
  }

  async updateCryptoPayment(id: string, updates: Partial<CryptoPayment>): Promise<CryptoPayment | undefined> {
    const [updated] = await db
      .update(cryptoPayments)
      .set(updates)
      .where(eq(cryptoPayments.id, id))
      .returning();
    return updated;
  }

  async getCryptoPaymentsByUser(userId: string): Promise<CryptoPayment[]> {
    return await db
      .select()
      .from(cryptoPayments)
      .where(eq(cryptoPayments.userId, userId))
      .orderBy(desc(cryptoPayments.createdAt));
  }

  async getCryptoPaymentByTransaction(transactionId: string): Promise<CryptoPayment | undefined> {
    const [payment] = await db
      .select()
      .from(cryptoPayments)
      .where(eq(cryptoPayments.transactionId, transactionId));
    return payment;
  }

  // Subscription Features
  async getSubscriptionFeature(id: string): Promise<SubscriptionFeature | undefined> {
    const [feature] = await db
      .select()
      .from(subscriptionFeatures)
      .where(eq(subscriptionFeatures.id, id));
    return feature;
  }

  async createSubscriptionFeature(feature: InsertSubscriptionFeature): Promise<SubscriptionFeature> {
    const [created] = await db.insert(subscriptionFeatures).values(feature).returning();
    return created;
  }

  async updateSubscriptionFeature(id: string, updates: Partial<SubscriptionFeature>): Promise<SubscriptionFeature | undefined> {
    const [updated] = await db
      .update(subscriptionFeatures)
      .set(updates)
      .where(eq(subscriptionFeatures.id, id))
      .returning();
    return updated;
  }

  async getSubscriptionFeaturesByPlan(plan: string): Promise<SubscriptionFeature[]> {
    return await db
      .select()
      .from(subscriptionFeatures)
      .where(eq(subscriptionFeatures.plan, plan))
      .orderBy(subscriptionFeatures.featureName);
  }

  // Platform Surveys
  async getPlatformSurvey(id: string): Promise<PlatformSurvey | undefined> {
    const result = await db.select().from(platformSurveys).where(eq(platformSurveys.id, id)).limit(1);
    return result[0];
  }

  async createPlatformSurvey(survey: InsertPlatformSurvey): Promise<PlatformSurvey> {
    const result = await db.insert(platformSurveys).values(survey).returning();
    return result[0];
  }

  async updatePlatformSurvey(id: string, updates: Partial<PlatformSurvey>): Promise<PlatformSurvey | undefined> {
    const [updated] = await db
      .update(platformSurveys)
      .set(updates)
      .where(eq(platformSurveys.id, id))
      .returning();
    return updated;
  }

  async getAllPlatformSurveys(): Promise<PlatformSurvey[]> {
    return await db.select().from(platformSurveys).orderBy(desc(platformSurveys.createdAt));
  }

  async getActivePlatformSurveys(): Promise<PlatformSurvey[]> {
    return await db
      .select()
      .from(platformSurveys)
      .where(and(eq(platformSurveys.isActive, true), eq(platformSurveys.status, 'active')))
      .orderBy(desc(platformSurveys.createdAt));
  }

  async deletePlatformSurvey(id: string): Promise<void> {
    await db.delete(platformSurveys).where(eq(platformSurveys.id, id));
  }

  // Survey Responses (for the platformSurveys table)
  async createSurveyResponse(response: InsertSurveyResponse): Promise<SurveyResponse> {
    const result = await db.insert(surveyResponses).values(response).returning();
    return result[0];
  }

  async getSurveyResponses(surveyId: string): Promise<SurveyResponse[]> {
    return await db
      .select()
      .from(surveyResponses)
      .where(eq(surveyResponses.surveyId, surveyId))
      .orderBy(desc(surveyResponses.submittedAt));
  }

  async getUserSurveyResponse(surveyId: string, userId: string): Promise<SurveyResponse | undefined> {
    const result = await db
      .select()
      .from(surveyResponses)
      .where(and(eq(surveyResponses.surveyId, surveyId), eq(surveyResponses.userId, userId)))
      .limit(1);
    return result[0];
  }

  async createSurveyQuestion(questionData: any): Promise<any> {
    try {
      const [question] = await db.insert(surveyQuestions).values({
        surveyId: questionData.surveyId,
        questionText: questionData.questionText,
        questionType: questionData.questionType,
        orderIndex: questionData.orderIndex,
        options: questionData.options,
        isRequired: questionData.isRequired
      }).returning();
      
      return question;
    } catch (error) {
      console.error('Error creating survey question:', error);
      throw error;
    }
  }

  async getPulseSurveysForUser(userId: string, userRole: string, organizationId: string, branchId?: string, departmentId?: string): Promise<any[]> {
    try {
      // Get all active surveys for the organization
      const allSurveys = await db.select().from(pulseSurveys).where(
        and(
          eq(pulseSurveys.organizationId, organizationId),
          eq(pulseSurveys.status, 'active')
        )
      );
      
      // Filter surveys based on targeting
      const filteredSurveys = allSurveys.filter(survey => {
        // Check if user matches target audience
        if (survey.targetAudience === 'all_employees') {
          return true;
        }
        
        if (survey.targetAudience === 'branch' && survey.targetBranchIds && branchId) {
          return survey.targetBranchIds.includes(branchId);
        }
        
        if (survey.targetAudience === 'department' && survey.targetDepartmentIds && departmentId) {
          return survey.targetDepartmentIds.includes(departmentId);
        }
        
        if (survey.targetAudience === 'role_based' && survey.targetRoles) {
          return survey.targetRoles.includes(userRole);
        }
        
        return false;
      });

      // For each survey, check if user has responded
      const surveysWithResponseStatus = await Promise.all(
        filteredSurveys.map(async (survey) => {
          const userResponse = await this.getUserSurveyResponse(survey.id, userId);
          return {
            ...survey,
            has_responded: !!userResponse
          };
        })
      );

      return surveysWithResponseStatus;
    } catch (error) {
      console.error('Error fetching pulse surveys for user:', error);
      return [];
    }
  }

  // Platform Survey Responses
  async createPlatformSurveyResponse(response: InsertPlatformSurveyResponse): Promise<PlatformSurveyResponse> {
    const result = await db.insert(platformSurveyResponses).values(response).returning();
    return result[0];
  }

  async getActivePlatformSurveys(): Promise<PlatformSurvey[]> {
    return await db
      .select()
      .from(platformSurveys)
      .where(and(eq(platformSurveys.isActive, true), eq(platformSurveys.status, 'active')))
      .orderBy(desc(platformSurveys.createdAt));
  }

  async getPlatformSurvey(id: string): Promise<PlatformSurvey | undefined> {
    const result = await db
      .select()
      .from(platformSurveys)
      .where(eq(platformSurveys.id, id))
      .limit(1);
    return result[0];
  }

  async getUserPlatformSurveyResponse(surveyId: string, userId: string): Promise<PlatformSurveyResponse | undefined> {
    const result = await db
      .select()
      .from(platformSurveyResponses)
      .where(and(eq(platformSurveyResponses.surveyId, surveyId), eq(platformSurveyResponses.userId, userId)))
      .limit(1);
    return result[0];
  }

  async getPlatformSurveyResponses(surveyId: string): Promise<PlatformSurveyResponse[]> {
    return await db
      .select()
      .from(platformSurveyResponses)
      .where(eq(platformSurveyResponses.surveyId, surveyId))
      .orderBy(desc(platformSurveyResponses.submittedAt));
  }

  async getPlatformSurveyResponses(surveyId: string): Promise<PlatformSurveyResponse[]> {
    return await db
      .select()
      .from(platformSurveyResponses)
      .where(eq(platformSurveyResponses.surveyId, surveyId))
      .orderBy(desc(platformSurveyResponses.submittedAt));
  }

  async getUserPlatformSurveyResponse(surveyId: string, userId: string): Promise<PlatformSurveyResponse | undefined> {
    const result = await db
      .select()
      .from(platformSurveyResponses)
      .where(and(eq(platformSurveyResponses.surveyId, surveyId), eq(platformSurveyResponses.userId, userId)))
      .limit(1);
    return result[0];
  }

  // Platform Survey Analytics
  async getPlatformSurveyAnalytics(surveyId: string): Promise<PlatformSurveyAnalytics | undefined> {
    const result = await db
      .select()
      .from(platformSurveyAnalytics)
      .where(eq(platformSurveyAnalytics.surveyId, surveyId))
      .limit(1);
    return result[0];
  }

  async updatePlatformSurveyAnalytics(surveyId: string, updates: Partial<PlatformSurveyAnalytics>): Promise<void> {
    await db
      .update(platformSurveyAnalytics)
      .set(updates)
      .where(eq(platformSurveyAnalytics.surveyId, surveyId));
  }

  // Pulse Survey Methods
  async getPulseSurvey(id: string): Promise<PulseSurvey | undefined> {
    const result = await db.select().from(pulseSurveys).where(eq(pulseSurveys.id, id));
    return result[0];
  }

  async createPulseSurvey(survey: InsertPulseSurvey): Promise<PulseSurvey> {
    const result = await db.insert(pulseSurveys).values(survey).returning();
    return result[0];
  }

  async updatePulseSurvey(id: string, updates: Partial<PulseSurvey>): Promise<PulseSurvey | undefined> {
    const result = await db
      .update(pulseSurveys)
      .set({
        ...updates,
        updatedAt: new Date()
      })
      .where(eq(pulseSurveys.id, id))
      .returning();
    return result[0];
  }

  async getPulseSurveysByOrganization(organizationId: string): Promise<PulseSurvey[]> {
    return await db
      .select()
      .from(pulseSurveys)
      .where(eq(pulseSurveys.organizationId, organizationId))
      .orderBy(desc(pulseSurveys.createdAt));
  }

  async deletePulseSurvey(id: string): Promise<void> {
    await db.delete(pulseSurveys).where(eq(pulseSurveys.id, id));
  }

  // API Usage Tracking Methods
  async logApiUsage(data: InsertApiUsage): Promise<ApiUsage> {
    // Check if this is a unique visitor (first time seeing this IP)
    const existingUsage = await db
      .select()
      .from(apiUsage)
      .where(eq(apiUsage.clientIP, data.clientIP))
      .limit(1);
    
    const isUniqueVisitor = existingUsage.length === 0;
    
    // Parse user agent to extract device and browser info
    const userAgent = data.userAgent || '';
    const deviceType = this.parseDeviceType(userAgent);
    const browserName = this.parseBrowserName(userAgent);
    
    const [usage] = await db
      .insert(apiUsage)
      .values({
        ...data,
        isUniqueVisitor,
        deviceType,
        browserName,
      })
      .returning();
    
    return usage;
  }

  async getApiUsageStats(days: number = 30): Promise<any> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    const stats = await db
      .select({
        totalRequests: sql<number>`count(*)`,
        uniqueVisitors: sql<number>`count(distinct ${apiUsage.clientIP})`,
        topEndpoints: sql<string>`array_agg(distinct ${apiUsage.endpoint})`,
        topCountries: sql<string>`array_agg(distinct ${apiUsage.country})`,
        deviceBreakdown: sql<string>`json_agg(distinct ${apiUsage.deviceType})`,
        browserBreakdown: sql<string>`json_agg(distinct ${apiUsage.browserName})`,
      })
      .from(apiUsage)
      .where(sql`${apiUsage.timestamp} >= ${startDate}`);
    
    return stats[0] || {
      totalRequests: 0,
      uniqueVisitors: 0,
      topEndpoints: [],
      topCountries: [],
      deviceBreakdown: [],
      browserBreakdown: [],
    };
  }

  async getApiUsageByEndpoint(days: number = 30): Promise<any[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    return await db
      .select({
        endpoint: apiUsage.endpoint,
        method: apiUsage.method,
        requests: sql<number>`count(*)`,
        uniqueUsers: sql<number>`count(distinct ${apiUsage.clientIP})`,
        avgResponseTime: sql<number>`avg(${apiUsage.responseTime})`,
        lastAccessed: sql<Date>`max(${apiUsage.timestamp})`,
      })
      .from(apiUsage)
      .where(sql`${apiUsage.timestamp} >= ${startDate}`)
      .groupBy(apiUsage.endpoint, apiUsage.method)
      .orderBy(sql`count(*) desc`);
  }

  async getApiUsageTimeline(days: number = 30): Promise<any[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    return await db
      .select({
        date: sql<string>`date(${apiUsage.timestamp})`,
        requests: sql<number>`count(*)`,
        uniqueVisitors: sql<number>`count(distinct ${apiUsage.clientIP})`,
      })
      .from(apiUsage)
      .where(sql`${apiUsage.timestamp} >= ${startDate}`)
      .groupBy(sql`date(${apiUsage.timestamp})`)
      .orderBy(sql`date(${apiUsage.timestamp})`);
  }

  private parseDeviceType(userAgent: string): string {
    const ua = userAgent.toLowerCase();
    if (ua.includes('mobile') || ua.includes('android') || ua.includes('iphone')) {
      return 'mobile';
    } else if (ua.includes('tablet') || ua.includes('ipad')) {
      return 'tablet';
    } else if (ua.includes('bot') || ua.includes('crawler') || ua.includes('spider')) {
      return 'bot';
    } else {
      return 'desktop';
    }
  }

  private parseBrowserName(userAgent: string): string {
    const ua = userAgent.toLowerCase();
    if (ua.includes('chrome') && !ua.includes('edge')) {
      return 'Chrome';
    } else if (ua.includes('firefox')) {
      return 'Firefox';
    } else if (ua.includes('safari') && !ua.includes('chrome')) {
      return 'Safari';
    } else if (ua.includes('edge')) {
      return 'Edge';
    } else if (ua.includes('opera')) {
      return 'Opera';
    } else {
      return 'Unknown';
    }
  }

  // Developer Authentication Methods
  async getDeveloperByEmail(email: string): Promise<Developer | undefined> {
    const result = await db.select().from(developers).where(eq(developers.email, email)).limit(1);
    return result[0];
  }

  async createDeveloper(developer: any): Promise<Developer> {
    const result = await db.insert(developers).values(developer).returning();
    return result[0];
  }

  async updateDeveloper(id: string, updates: Partial<Developer>): Promise<Developer | undefined> {
    const result = await db.update(developers)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(developers.id, id))
      .returning();
    return result[0];
  }

  async updateDeveloperResetToken(id: string, resetToken: string | null, resetTokenExpiry: Date | null): Promise<void> {
    await db.update(developers)
      .set({ 
        resetToken,
        resetTokenExpiry,
        updatedAt: new Date()
      })
      .where(eq(developers.id, id));
  }

  async verifyDeveloperEmail(id: string): Promise<void> {
    await db.update(developers)
      .set({ 
        emailVerified: true,
        updatedAt: new Date()
      })
      .where(eq(developers.id, id));
  }

  // Banner Management Implementation
  async getBanner(id: string): Promise<Banner | undefined> {
    const result = await db.select().from(banners).where(eq(banners.id, id)).limit(1);
    return result[0];
  }

  async createBanner(banner: InsertBanner): Promise<Banner> {
    const result = await db.insert(banners).values(banner).returning();
    return result[0];
  }

  async updateBanner(id: string, updates: Partial<Banner>): Promise<Banner | undefined> {
    const result = await db.update(banners)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(banners.id, id))
      .returning();
    return result[0];
  }

  async deleteBanner(id: string): Promise<boolean> {
    const result = await db.delete(banners).where(eq(banners.id, id));
    return result.rowCount > 0;
  }

  async getAllBanners(): Promise<Banner[]> {
    return await db.select().from(banners).orderBy(desc(banners.priority), desc(banners.createdAt));
  }

  async getActiveBanners(): Promise<Banner[]> {
    const now = new Date();
    return await db.select().from(banners)
      .where(
        and(
          eq(banners.isActive, true),
          or(
            sql`${banners.startDate} IS NULL`,
            sql`${banners.startDate} <= ${now}`
          ),
          or(
            sql`${banners.endDate} IS NULL`,
            sql`${banners.endDate} >= ${now}`
          )
        )
      )
      .orderBy(desc(banners.priority), desc(banners.createdAt));
  }

  async getBannersForUser(userId: string, userRole: string, userPlan: string, organizationId: string): Promise<Banner[]> {
    const activeBanners = await this.getActiveBanners();
    
    return activeBanners.filter(banner => {
      // If showToEveryone is true, show to all users
      if (banner.showToEveryone) {
        return true;
      }
      
      // Check role targeting
      const targetRoles = Array.isArray(banner.targetRoles) ? banner.targetRoles : [];
      const roleMatches = targetRoles.length === 0 || targetRoles.includes(userRole);
      
      // Check plan targeting
      const targetPlans = Array.isArray(banner.targetPlans) ? banner.targetPlans : [];
      const planMatches = targetPlans.length === 0 || targetPlans.includes(userPlan);
      
      // Check organization targeting
      const targetOrganizations = Array.isArray(banner.targetOrganizations) ? banner.targetOrganizations : [];
      const orgMatches = targetOrganizations.length === 0 || targetOrganizations.includes(organizationId);
      
      return roleMatches && planMatches && orgMatches;
    });
  }

  // Banner Analytics Implementation
  async createBannerView(view: InsertBannerView): Promise<BannerView> {
    const result = await db.insert(bannerViews).values(view).returning();
    
    // Update analytics summary
    await this.updateBannerAnalyticsSummary(view.bannerId);
    
    return result[0];
  }

  async createBannerClick(click: InsertBannerClick): Promise<BannerClick> {
    const result = await db.insert(bannerClicks).values(click).returning();
    
    // Update analytics summary
    await this.updateBannerAnalyticsSummary(click.bannerId);
    
    return result[0];
  }

  async trackBannerView(viewData: any): Promise<BannerView> {
    const view = {
      bannerId: viewData.bannerId,
      userId: viewData.userId,
      ipAddress: viewData.ipAddress,
      userAgent: viewData.userAgent,
      viewedAt: new Date()
    };
    return await this.createBannerView(view);
  }

  async dismissBanner(dismissalData: any): Promise<any> {
    // For simplicity, we'll track dismissals as special banner views
    const dismissal = {
      bannerId: dismissalData.bannerId,
      userId: dismissalData.userId,
      ipAddress: null,
      userAgent: null,
      viewedAt: dismissalData.dismissedAt
    };
    return await this.createBannerView(dismissal);
  }

  async getBannerAnalytics(bannerId: string): Promise<BannerAnalytics | undefined> {
    const result = await db.select().from(bannerAnalytics).where(eq(bannerAnalytics.bannerId, bannerId)).limit(1);
    return result[0];
  }

  async updateBannerAnalytics(bannerId: string, updates: Partial<BannerAnalytics>): Promise<BannerAnalytics | undefined> {
    const result = await db.update(bannerAnalytics)
      .set({ ...updates, lastUpdated: new Date() })
      .where(eq(bannerAnalytics.bannerId, bannerId))
      .returning();
    return result[0];
  }

  async getBannerViews(bannerId: string, startDate?: Date, endDate?: Date): Promise<BannerView[]> {
    let query = db.select().from(bannerViews).where(eq(bannerViews.bannerId, bannerId));
    
    if (startDate && endDate) {
      query = query.where(
        and(
          sql`${bannerViews.viewedAt} >= ${startDate}`,
          sql`${bannerViews.viewedAt} <= ${endDate}`
        )
      );
    }
    
    return await query.orderBy(desc(bannerViews.viewedAt));
  }

  async getBannerClicks(bannerId: string, startDate?: Date, endDate?: Date): Promise<BannerClick[]> {
    let query = db.select().from(bannerClicks).where(eq(bannerClicks.bannerId, bannerId));
    
    if (startDate && endDate) {
      query = query.where(
        and(
          sql`${bannerClicks.clickedAt} >= ${startDate}`,
          sql`${bannerClicks.clickedAt} <= ${endDate}`
        )
      );
    }
    
    return await query.orderBy(desc(bannerClicks.clickedAt));
  }

  // Subscription management methods for email automation
  async getOrganizationsByPlan(plan: string): Promise<Organization[]> {
    return await db.select().from(organizations).where(eq(organizations.plan, plan));
  }

  async getOrganizationAdmin(organizationId: string): Promise<User | undefined> {
    const [admin] = await db.select().from(users).where(
      and(eq(users.organizationId, organizationId), eq(users.role, 'Admin'))
    );
    return admin;
  }

  async getOrganizationMemberCount(organizationId: string): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(users)
      .where(eq(users.organizationId, organizationId));
    return result[0]?.count || 0;
  }

  async getOrganizationsExpiringInDays(days: number): Promise<Organization[]> {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + days);
    
    return await db.select().from(organizations).where(
      and(
        isNotNull(organizations.currentPeriodEnd),
        sql`${organizations.currentPeriodEnd} <= ${futureDate}`
      )
    );
  }

  async getExpiredOrganizations(): Promise<Organization[]> {
    const now = new Date();
    
    return await db.select().from(organizations).where(
      and(
        isNotNull(organizations.currentPeriodEnd),
        sql`${organizations.currentPeriodEnd} < ${now}`
      )
    );
  }

  // Platform Admin methods
  async getTotalOrganizations(): Promise<number> {
    try {
      const result = await db.select().from(organizations);
      return result.length;
    } catch (error) {
      console.error('Error getting total organizations:', error);
      return 0;
    }
  }

  async getTotalUsers(): Promise<number> {
    try {
      const result = await db.select().from(users);
      return result.length;
    } catch (error) {
      console.error('Error getting total users:', error);
      return 0;
    }
  }

  async getMonthlyActiveUsers(): Promise<number> {
    try {
      const oneMonthAgo = new Date();
      oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
      
      const result = await db.select().from(users).where(
        sql`${users.lastLogin} >= ${oneMonthAgo}`
      );
      return result.length;
    } catch (error) {
      console.error('Error getting monthly active users:', error);
      return 0;
    }
  }

  async getTotalPlatformRevenue(): Promise<number> {
    try {
      // This would typically calculate subscription revenue
      // For now, return estimated revenue based on organizations
      const orgs = await db.select().from(organizations);
      return orgs.length * 35; // Assuming average $35/month per organization
    } catch (error) {
      console.error('Error getting total platform revenue:', error);
      return 0;
    }
  }

  async getAllOrganizations(): Promise<any[]> {
    try {
      const result = await db.select().from(organizations);
      return result.map(org => ({
        id: org.id,
        name: org.name,
        email: org.email,
        phone: org.phone,
        phoneNumber: org.phoneNumber,
        countryCode: org.countryCode,
        country: org.country,
        address: org.address,
        website: org.website,
        createdAt: org.createdAt,
        plan: org.plan || 'free',
        billingCycle: org.billingCycle,
        subscriptionStatus: org.subscriptionStatus,
        currentPeriodStart: org.currentPeriodStart,
        currentPeriodEnd: org.currentPeriodEnd,
        cancelAtPeriodEnd: org.cancelAtPeriodEnd,
        memberLimit: org.memberLimit
      }));
    } catch (error) {
      console.error('Error getting all organizations:', error);
      return [];
    }
  }

  async getAllBanners(): Promise<any[]> {
    try {
      const result = await db.select().from(banners);
      return result;
    } catch (error) {
      console.error('Error getting all banners:', error);
      return [];
    }
  }

  async createBanner(bannerData: any): Promise<any> {
    try {
      const banner = {
        id: crypto.randomUUID(),
        title: bannerData.title,
        content: bannerData.content,
        type: bannerData.type || 'info',
        imageUrl: bannerData.imageUrl,
        link: bannerData.linkUrl || bannerData.link,
        targetAudience: bannerData.targetAudience || 'all',
        priority: bannerData.priority || 1,
        isActive: bannerData.isActive !== false,
        startDate: bannerData.startDate ? new Date(bannerData.startDate) : new Date(),
        endDate: bannerData.endDate ? new Date(bannerData.endDate) : null,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const [result] = await db.insert(banners).values(banner).returning();
      return result;
    } catch (error) {
      console.error('Error creating banner:', error);
      throw error;
    }
  }

  async sendEmailCampaign(campaignData: any): Promise<any> {
    try {
      // Import email service and object storage
      const { EmailCampaignService } = await import('./emailCampaignService.js');
      const { ObjectStorageService } = await import('./objectStorage.js');
      
      // Extract recipient emails
      const recipients = campaignData.specificEmails || campaignData.recipients || [];
      
      if (recipients.length === 0) {
        throw new Error('No recipients specified for email campaign');
      }

      // Process HTML content to convert object paths to public URLs
      let processedHtmlContent = campaignData.htmlContent || '<p>Default email content</p>';
      
      // Convert /objects/ image sources to public URLs for email compatibility
      const objectStorageService = new ObjectStorageService();
      const imgRegex = /<img[^>]+src=["']([^"']*\/objects\/[^"']+)["'][^>]*>/gi;
      const matches = processedHtmlContent.match(imgRegex);
      
      if (matches) {
        for (const match of matches) {
          const srcMatch = match.match(/src=["']([^"']*\/objects\/[^"']+)["']/);
          if (srcMatch) {
            const objectPath = srcMatch[1];
            try {
              const publicUrl = await objectStorageService.getPublicImageUrl(objectPath);
              processedHtmlContent = processedHtmlContent.replace(objectPath, publicUrl);
              console.log(`🖼️ Converted image URL: ${objectPath} -> ${publicUrl}`);
            } catch (error) {
              console.error(`Failed to convert image URL: ${objectPath}`, error);
            }
          }
        }
      }

      // Create email template
      const template = {
        subject: campaignData.subject || 'Al Basel Group Campaign',
        html: processedHtmlContent,
        text: campaignData.textContent || 'Default email content'
      };

      // Send emails to all recipients
      let successCount = 0;
      let failedCount = 0;

      for (const recipient of recipients) {
        try {
          // Get user information for personalization
          let userName = 'User';
          let organizationName = 'Al Basel Group';
          
          // Try to find user in database by email
          const user = await this.getUserByEmail(recipient);
          if (user) {
            userName = user.name || 'User';
            
            // Get organization name
            if (user.organizationId) {
              const org = await this.getOrganization(user.organizationId);
              if (org) {
                organizationName = org.name;
              }
            }
          }
          
          // Personalize the template
          const personalizedTemplate = {
            subject: template.subject.replace(/\{\{userName\}\}/g, userName).replace(/\{\{organizationName\}\}/g, organizationName),
            html: template.html.replace(/\{\{userName\}\}/g, userName).replace(/\{\{organizationName\}\}/g, organizationName),
            text: template.text.replace(/\{\{userName\}\}/g, userName).replace(/\{\{organizationName\}\}/g, organizationName)
          };
          
          const success = await EmailCampaignService.sendEmail(
            recipient, 
            personalizedTemplate, 
            campaignData.senderIdentity || 'default'
          );
          
          if (success) {
            successCount++;
          } else {
            failedCount++;
          }
          
          // Add delay to avoid rate limiting
          await new Promise(resolve => setTimeout(resolve, 500));
        } catch (error) {
          console.error(`Failed to send email to ${recipient}:`, error);
          failedCount++;
        }
      }

      const result = {
        success: true,
        message: 'Email campaign sent successfully',
        campaignId: crypto.randomUUID(),
        recipientCount: successCount,
        successCount: successCount,
        failedCount: failedCount,
        totalTargeted: recipients.length,
        sentAt: new Date().toISOString(),
        subject: campaignData.subject || 'Al Basel Group Campaign',
        template: campaignData.template || 'default',
        senderIdentity: campaignData.senderIdentity || 'default',
        deliveryRate: recipients.length > 0 ? `${Math.round((successCount / recipients.length) * 100)}%` : '0%'
      };

      console.log('Email campaign sent:', result);
      return result;
    } catch (error) {
      console.error('Error sending email campaign:', error);
      throw error;
    }
  }

  // Private helper method to update banner analytics summary
  private async updateBannerAnalyticsSummary(bannerId: string): Promise<void> {
    const views = await db.select().from(bannerViews).where(eq(bannerViews.bannerId, bannerId));
    const clicks = await db.select().from(bannerClicks).where(eq(bannerClicks.bannerId, bannerId));
    
    const totalViews = views.length;
    const totalClicks = clicks.length;
    const clickThroughRate = totalViews > 0 ? (totalClicks / totalViews) * 100 : 0;
    
    const uniqueViewers = new Set(views.map(v => v.userId).filter(Boolean)).size;
    const uniqueClickers = new Set(clicks.map(c => c.userId).filter(Boolean)).size;
    
    // Upsert analytics record
    const existingAnalytics = await this.getBannerAnalytics(bannerId);
    
    if (existingAnalytics) {
      await this.updateBannerAnalytics(bannerId, {
        totalViews,
        totalClicks,
        clickThroughRate: clickThroughRate.toFixed(2),
        uniqueViewers,
        uniqueClickers
      });
    } else {
      await db.insert(bannerAnalytics).values({
        bannerId,
        totalViews,
        totalClicks,
        clickThroughRate: clickThroughRate.toFixed(2),
        uniqueViewers,
        uniqueClickers
      });
    }
  }
  // Pulse Survey methods - Using Drizzle ORM
  async createPulseSurvey(surveyData: any): Promise<any> {
    try {
      const [survey] = await db.insert(pulseSurveys).values({
        organizationId: surveyData.organizationId,
        title: surveyData.title,
        description: surveyData.description,
        surveyType: surveyData.surveyType,
        frequency: surveyData.frequency,
        status: surveyData.status || 'active',
        targetAudience: surveyData.targetAudience,
        isAnonymous: surveyData.isAnonymous,
        scheduledDate: surveyData.scheduledDate,
        expiryDate: surveyData.expiryDate,
        reminderEnabled: surveyData.reminderEnabled,
        createdBy: surveyData.createdBy,
        settings: surveyData.settings || {}
      }).returning();
      
      // Create survey questions if provided
      if (surveyData.questions && surveyData.questions.length > 0) {
        const questionData = surveyData.questions.map((q: any, index: number) => ({
          surveyId: survey.id,
          questionText: q.questionText,
          questionType: q.questionType,
          orderIndex: index + 1,
          options: q.options || [],
          isRequired: q.isRequired || true
        }));
        
        await db.insert(surveyQuestions).values(questionData);
      }
      
      return survey;
    } catch (error) {
      console.error('Error creating pulse survey:', error);
      throw error;
    }
  }

  async getPulseSurveysByOrganization(organizationId: string): Promise<any[]> {
    try {
      // Use raw SQL to handle string/UUID comparison properly
      const surveys = await db.execute(sql`
        SELECT * FROM pulse_surveys 
        WHERE organization_id = ${organizationId}
        ORDER BY created_at DESC
      `);
      
      return surveys.rows;
    } catch (error) {
      console.error('Error fetching pulse surveys by organization:', error);
      return [];
    }
  }

  async getAvailableSurveysForUser(userId: string, organizationId: string): Promise<any[]> {
    try {
      // Get user details first
      const user = await this.getUser(userId);
      if (!user) {
        console.log('User not found:', userId);
        return [];
      }

      // Get all active surveys for the organization
      const allSurveys = await db.select().from(pulseSurveys).where(
        and(
          eq(pulseSurveys.organizationId, organizationId),
          eq(pulseSurveys.status, 'active')
        )
      );

      // Filter surveys based on targeting and check if user has already responded
      const availableSurveys = [];
      
      for (const survey of allSurveys) {
        // Skip surveys created by the current user - creators shouldn't see their own surveys as pending
        if (survey.createdBy === userId) {
          continue;
        }

        // Check if user has already responded to this survey
        const existingResponse = await this.getUserSurveyResponse(survey.id, userId);
        if (existingResponse) {
          continue; // Skip surveys user has already responded to
        }

        // Check if user matches target audience
        let isTargeted = false;
        
        if (survey.targetAudience === 'all_employees') {
          isTargeted = true;
        } else if (survey.targetAudience === 'specific_users') {
          const targetUserIds = this.safeJsonParse(survey.targetUserIds, []);
          isTargeted = targetUserIds.includes(userId);
        } else if (survey.targetAudience === 'branch' && survey.targetBranchIds && user.branchId) {
          const targetBranches = this.safeJsonParse(survey.targetBranchIds, []);
          isTargeted = targetBranches.includes(user.branchId);
        } else if (survey.targetAudience === 'department' && survey.targetDepartmentIds && user.departmentId) {
          const targetDepartments = this.safeJsonParse(survey.targetDepartmentIds, []);
          isTargeted = targetDepartments.includes(user.departmentId);
        } else if (survey.targetAudience === 'role_based' && survey.targetRoles) {
          const targetRoles = this.safeJsonParse(survey.targetRoles, []);
          isTargeted = targetRoles.includes(user.role);
        }

        if (isTargeted) {
          availableSurveys.push({
            id: survey.id,
            title: survey.title,
            description: survey.description,
            surveyType: survey.surveyType,
            frequency: survey.frequency,
            status: survey.status,
            targetAudience: survey.targetAudience,
            isAnonymous: survey.isAnonymous,
            scheduledDate: survey.scheduledDate,
            expiryDate: survey.expiryDate,
            reminderEnabled: survey.reminderEnabled,
            organizationId: survey.organizationId,
            createdBy: survey.createdBy,
            createdAt: survey.createdAt,
            updatedAt: survey.updatedAt
          });
        }
      }

      return availableSurveys;
    } catch (error) {
      console.error('Error fetching available surveys for user:', error);
      return [];
    }
  }

  async updatePulseSurveyStatus(surveyId: string, status: string): Promise<any> {
    const [survey] = await db.update(pulseSurveys)
      .set({ status })
      .where(eq(pulseSurveys.id, surveyId))
      .returning();
    
    return survey;
  }

  async createSurveyResponse(responseData: any): Promise<any> {
    // Use actual database schema with user_id and responses fields
    const response = await db.execute(sql`
      INSERT INTO survey_responses (
        survey_id, user_id, responses, submitted_at, organization_id
      )
      VALUES (
        ${responseData.surveyId}, ${responseData.respondentId}, ${JSON.stringify({
          selectedOption: responseData.selectedOption,
          textReason: responseData.textReason,
          isAnonymous: responseData.isAnonymous,
          timeSpent: responseData.timeSpent
        })}, 
        NOW(), ${responseData.organizationId}
      )
      RETURNING *
    `);
    
    return response.rows[0];
  }

  async getUserSurveyResponse(surveyId: string, userId: string): Promise<any> {
    try {
      // Use enhanced survey response structure
      const response = await db.execute(sql`
        SELECT * FROM survey_responses 
        WHERE survey_id = ${surveyId} AND user_id = ${userId}
        LIMIT 1
      `);
      
      return response.rows[0] || null;
    } catch (error) {
      console.error('Error fetching user survey response:', error);
      return null;
    }
  }

  async getSurveyResponses(surveyId: string): Promise<any[]> {
    try {
      console.log(`[SURVEY RESPONSES] Fetching responses for survey: ${surveyId}`);
      // Use enhanced survey response structure
      const responses = await db.execute(sql`
        SELECT * FROM survey_responses 
        WHERE survey_id = ${surveyId}
        ORDER BY submitted_at DESC
      `);
      
      console.log(`[SURVEY RESPONSES] Found ${responses.rows.length} responses for survey ${surveyId}`);
      return responses.rows;
    } catch (error) {
      console.error('Error fetching survey responses:', error);
      return [];
    }
  }

  // Enhanced methods for role-based survey management
  async getPulseSurveysForUser(userId: string, userRole: string, organizationId: string, branchId?: string, departmentId?: string): Promise<any[]> {
    try {
      // Get surveys that this user should be able to see and respond to
      const userSurveys = await db.execute(sql`
        SELECT ps.*, 
               CASE 
                 WHEN sr.id IS NOT NULL THEN true 
                 ELSE false 
               END as has_responded
        FROM pulse_surveys ps
        LEFT JOIN survey_responses sr ON ps.id = sr.survey_id AND sr.respondent_id = ${userId}
        WHERE ps.organization_id = ${organizationId}
          AND ps.status = 'active'
          AND (
            ps.target_audience = 'all_employees'
            OR (ps.target_audience = 'branch' AND ps.target_branch_ids::jsonb ? ${branchId})
            OR (ps.target_audience = 'department' AND ps.target_department_ids::jsonb ? ${departmentId})
            OR (ps.target_audience = 'role_based' AND ps.target_roles::jsonb ? ${userRole})
          )
        ORDER BY ps.created_at DESC
      `);

      return userSurveys.rows;
    } catch (error) {
      console.error('Error fetching user surveys:', error);
      return [];
    }
  }

  async getPulseSurveysForManager(userId: string, userRole: string, organizationId: string, branchId?: string, departmentId?: string): Promise<any[]> {
    try {
      // Get surveys that this manager can see (created by them or their level)
      let visibilityFilter = '';
      
      if (userRole === 'Admin') {
        // Admin can see all surveys in organization
        visibilityFilter = 'ps.organization_id = $1';
      } else if (userRole === 'Branch Manager') {
        // Branch Manager can see surveys created by them or other branch managers in their branch
        visibilityFilter = `(ps.created_by = $2 OR (ps.created_by_role = 'Branch Manager' AND ps.branch_id = $3))`;
      } else if (userRole === 'Coordinator') {
        // Coordinator can see surveys created by them
        visibilityFilter = 'ps.created_by = $2';
      }

      const surveys = await db.execute(sql.raw(`
        SELECT ps.*, 
               COUNT(sr.id) as response_count,
               users.name as created_by_name
        FROM pulse_surveys ps
        LEFT JOIN survey_responses sr ON ps.id = sr.survey_id
        LEFT JOIN users ON ps.created_by = users.id
        WHERE ${visibilityFilter}
        GROUP BY ps.id, users.name
        ORDER BY ps.created_at DESC
      `), userRole === 'Admin' ? [organizationId] : [organizationId, userId, branchId]);

      return surveys.rows;
    } catch (error) {
      console.error('Error fetching manager surveys:', error);
      return [];
    }
  }

  async createPulseSurveyWithRoleBasedTargeting(surveyData: any): Promise<any> {
    try {
      console.log('Creating survey with data:', surveyData);
      
      // Store targetUserIds if provided, otherwise all_employees
      const hasTargetUsers = surveyData.targetUserIds && surveyData.targetUserIds.length > 0;
      const targetAudience = hasTargetUsers ? 'specific_users' : 'all_employees';
      
      const survey = await db.insert(pulseSurveys).values({
        organizationId: surveyData.organizationId,
        title: surveyData.question || 'Daily Mood Check-in',
        description: 'Team mood and wellness check-in',
        question: surveyData.question || 'How are you feeling today?',
        surveyType: 'engagement',
        frequency: 'daily',
        status: 'active',
        targetAudience: targetAudience,
        targetUserIds: hasTargetUsers ? JSON.stringify(surveyData.targetUserIds) : null,
        isAnonymous: true,
        checkboxOptions: ['Very Low', 'Low', 'Neutral', 'Good', 'Excellent'],
        createdBy: surveyData.createdBy,
        createdByRole: surveyData.createdByRole || 'Admin',
        visibilityLevel: 'organization'
      }).returning();

      const createdSurvey = survey[0];
      console.log('Survey created successfully:', createdSurvey.id);

      return createdSurvey;
    } catch (error) {
      console.error('Error in createPulseSurveyWithRoleBasedTargeting:', error);
      throw error;
    }
  }

  async getSurveyQuestions(surveyId: string): Promise<any[]> {
    try {
      const questions = await db.execute(sql`
        SELECT * FROM survey_questions 
        WHERE survey_id = ${surveyId} 
        ORDER BY order_index ASC
      `);
      
      // Map database fields to frontend expected field names
      return questions.rows.map((row: any) => {
        let parsedOptions = [];
        try {
          if (row.options && row.options.trim() !== '') {
            parsedOptions = JSON.parse(row.options);
          }
        } catch (error) {
          console.warn('Failed to parse options for question:', row.id, 'options:', row.options);
          parsedOptions = [];
        }
        
        return {
          id: row.id,
          surveyId: row.survey_id,
          questionText: row.question_text,
          questionType: row.question_type,
          orderIndex: row.order_index,
          isRequired: row.is_required,
          options: parsedOptions,
          minValue: row.min_value,
          maxValue: row.max_value,
          category: row.category,
          createdAt: row.created_at
        };
      });
    } catch (error) {
      console.error('Error fetching survey questions:', error);
      return [];
    }
  }

  async getPulseSurveysForUser(userId: string, userRole: string, organizationId: string, branchId?: string, departmentId?: string): Promise<any[]> {
    try {
      // Get active surveys that target this user based on role, branch, or department
      // First get all matching surveys, then check responses separately
      const surveys = await db.execute(sql`
        SELECT ps.*
        FROM pulse_surveys ps
        WHERE ps.organization_id = ${organizationId}
        AND ps.status = 'active'
        AND ps.created_by != ${userId}
        AND (
          ps.target_audience = 'all_employees'
          OR (ps.target_audience = 'specific_roles' AND ps.target_roles::text LIKE '%' || ${userRole} || '%')
          OR (ps.target_audience = 'specific_branches' AND ps.target_branch_ids::text LIKE '%' || COALESCE(${branchId}, '') || '%')
          OR (ps.target_audience = 'specific_departments' AND ps.target_department_ids::text LIKE '%' || COALESCE(${departmentId}, '') || '%')
        )
        AND (ps.expiry_date IS NULL OR ps.expiry_date > NOW())
        ORDER BY ps.created_at DESC
      `);

      // Fetch questions and check responses for each survey
      const surveysWithQuestions = await Promise.all(
        surveys.rows.map(async (survey: any) => {
          const questions = await this.getSurveyQuestions(survey.id);
          
          // Check if user has responded to this survey
          const responseCheck = await db.execute(sql`
            SELECT COUNT(*) as count 
            FROM survey_responses 
            WHERE survey_id = ${survey.id} AND user_id = ${userId}
          `);
          const hasResponded = responseCheck.rows[0]?.count > 0;
          
          return {
            id: survey.id,
            organizationId: survey.organization_id,
            branchId: survey.branch_id,
            departmentId: survey.department_id,
            title: survey.title,
            description: survey.description,
            surveyType: survey.survey_type,
            frequency: survey.frequency,
            status: survey.status,
            targetAudience: survey.target_audience,
            isAnonymous: survey.is_anonymous,
            expiryDate: survey.expiry_date,
            createdAt: survey.created_at,
            hasResponded: hasResponded,
            questions: questions || []
          };
        })
      );

      return surveysWithQuestions;
    } catch (error) {
      console.error('Error fetching surveys for user:', error);
      return [];
    }
  }

  async getUserSurveyResponses(userId: string): Promise<any[]> {
    try {
      const responses = await db.execute(sql`
        SELECT sr.*, ps.title as survey_title, ps.survey_type, ps.is_anonymous
        FROM survey_responses sr
        LEFT JOIN pulse_surveys ps ON sr.survey_id = ps.id
        WHERE sr.respondent_id = ${userId}
        ORDER BY sr.submitted_at DESC
      `);

      return responses.rows.map((row: any) => ({
        id: row.id,
        surveyId: row.survey_id,
        respondentId: row.respondent_id,
        responseData: row.response_data ? JSON.parse(row.response_data) : {},
        completionStatus: row.completion_status,
        timeSpent: row.time_spent,
        isAnonymous: row.is_anonymous,
        submittedAt: row.submitted_at,
        survey: {
          title: row.survey_title,
          surveyType: row.survey_type
        }
      }));
    } catch (error) {
      console.error('Error fetching user survey responses:', error);
      return [];
    }
  }

  async getAllSurveyResponses(organizationId: string): Promise<any[]> {
    try {
      const responses = await db.execute(sql`
        SELECT sr.*, ps.title as survey_title, ps.survey_type, ps.is_anonymous,
               u.name as respondent_name, u.email as respondent_email, u.role as respondent_role
        FROM survey_responses sr
        LEFT JOIN pulse_surveys ps ON sr.survey_id = ps.id
        LEFT JOIN users u ON sr.respondent_id = u.id
        WHERE ps.organization_id = ${organizationId}
        ORDER BY sr.submitted_at DESC
      `);

      return responses.rows.map((row: any) => ({
        id: row.id,
        surveyId: row.survey_id,
        respondentId: row.respondent_id,
        responseData: row.response_data ? JSON.parse(row.response_data) : {},
        completionStatus: row.completion_status,
        timeSpent: row.time_spent,
        isAnonymous: row.is_anonymous,
        submittedAt: row.submitted_at,
        survey: {
          title: row.survey_title,
          surveyType: row.survey_type
        },
        respondent: row.is_anonymous ? null : {
          name: row.respondent_name,
          email: row.respondent_email,
          role: row.respondent_role
        }
      }));
    } catch (error) {
      console.error('Error fetching all survey responses:', error);
      return [];
    }
  }

  async getPulseSurveysByCreator(creatorId: string): Promise<any[]> {
    try {
      const result = await db.execute(sql`
        SELECT * FROM pulse_surveys 
        WHERE created_by = ${creatorId}
        ORDER BY created_at DESC
      `);

      return result.rows.map((row: any) => ({
        id: row.id,
        title: row.title,
        description: row.description,
        question: row.question,
        surveyType: row.survey_type,
        frequency: row.frequency,
        status: row.status,
        targetAudience: row.target_audience,
        targetBranchIds: this.safeJsonParse(row.target_branch_ids, []),
        targetDepartmentIds: this.safeJsonParse(row.target_department_ids, []),
        targetRoles: this.safeJsonParse(row.target_roles, []),
        isAnonymous: row.is_anonymous,
        checkboxOptions: this.safeJsonParse(row.checkbox_options, []),
        scheduledDate: row.scheduled_date,
        expiryDate: row.expiry_date,
        reminderEnabled: row.reminder_enabled,
        organizationId: row.organization_id,
        branchId: row.branch_id,
        departmentId: row.department_id,
        createdBy: row.created_by,
        createdByRole: row.created_by_role,
        visibilityLevel: row.visibility_level,
        settings: this.safeJsonParse(row.settings, {}),
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }));
    } catch (error) {
      console.error('Error fetching surveys by creator:', error);
      return [];
    }
  }

  async getSurveyResponsesByCreator(creatorId: string): Promise<any[]> {
    try {
      const responses = await db.execute(sql`
        SELECT sr.*, ps.title as survey_title, ps.survey_type, ps.is_anonymous,
               u.name as respondent_name, u.email as respondent_email, u.role as respondent_role
        FROM survey_responses sr
        LEFT JOIN pulse_surveys ps ON sr.survey_id = ps.id
        LEFT JOIN users u ON sr.respondent_id = u.id
        WHERE ps.created_by = ${creatorId}
        ORDER BY sr.submitted_at DESC
      `);

      return responses.rows.map((row: any) => ({
        id: row.id,
        surveyId: row.survey_id,
        respondentId: row.respondent_id,
        responseData: row.response_data ? JSON.parse(row.response_data) : {},
        completionStatus: row.completion_status,
        timeSpent: row.time_spent,
        isAnonymous: row.is_anonymous,
        submittedAt: row.submitted_at,
        survey: {
          title: row.survey_title,
          surveyType: row.survey_type
        },
        respondent: row.is_anonymous ? null : {
          name: row.respondent_name,
          email: row.respondent_email,
          role: row.respondent_role
        }
      }));
    } catch (error) {
      console.error('Error fetching survey responses by creator:', error);
      return [];
    }
  }

  async getBranchManager(branchId: string): Promise<User | null> {
    try {
      const result = await db.execute(sql`
        SELECT * FROM users 
        WHERE branch_id = ${branchId} 
        AND role = 'Branch Manager' 
        AND is_active = true
        LIMIT 1
      `);

      if (result.rows.length === 0) return null;

      const row = result.rows[0] as any;
      return {
        id: row.id,
        name: row.name,
        email: row.email,
        role: row.role as Role,
        organizationId: row.organization_id,
        branchId: row.branch_id,
        departmentId: row.department_id,
        passwordHash: row.password_hash,
        isActive: row.is_active,
        jobTitle: row.job_title,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      };
    } catch (error) {
      console.error('Error fetching branch manager:', error);
      return null;
    }
  }

  async getDepartmentCoordinator(departmentId: string): Promise<User | null> {
    try {
      const result = await db.execute(sql`
        SELECT * FROM users 
        WHERE department_id = ${departmentId} 
        AND role = 'Coordinator' 
        AND is_active = true
        LIMIT 1
      `);

      if (result.rows.length === 0) return null;

      const row = result.rows[0] as any;
      return {
        id: row.id,
        name: row.name,
        email: row.email,
        role: row.role as Role,
        organizationId: row.organization_id,
        branchId: row.branch_id,
        departmentId: row.department_id,
        passwordHash: row.password_hash,
        isActive: row.is_active,
        jobTitle: row.job_title,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      };
    } catch (error) {
      console.error('Error fetching department coordinator:', error);
      return null;
    }
  }

  async getSurveyMetrics(organizationId: string): Promise<any> {
    try {
      const surveys = await this.getPulseSurveysByOrganization(organizationId);
      const activeSurveys = surveys.filter(s => s.status === 'active');
      
      // Get all responses for organization surveys
      let totalResponses = 0;
      let completedResponses = 0;
      
      for (const survey of surveys) {
        const responses = await this.getSurveyResponses(survey.id);
        totalResponses += responses.length;
        // Count completed responses (responses that have been submitted)
        completedResponses += responses.filter(r => r.submittedAt !== null).length;
      }
      
      const averageResponseRate = surveys.length > 0 ? Math.round((completedResponses / surveys.length) * 100) : 0;
      
      return {
        totalSurveys: surveys.length,
        activeSurveys: activeSurveys.length,
        averageResponseRate,
        totalResponses
      };
    } catch (error) {
      console.error('Error fetching survey metrics:', error);
      return {
        totalSurveys: 0,
        activeSurveys: 0,
        averageResponseRate: 0,
        totalResponses: 0
      };
    }
  }

  // =====================
  // TEAM STANDUPS METHODS
  // =====================









  async createStandupSession(sessionData: any): Promise<any> {
    try {
      const result = await db.execute(sql`
        INSERT INTO standup_sessions (
          standup_id, session_date, start_time, end_time,
          actual_duration, status, summary, blockers,
          action_items, facilitator_notes
        ) VALUES (
          ${sessionData.standupId}, ${sessionData.sessionDate}, ${sessionData.startTime},
          ${sessionData.endTime}, ${sessionData.actualDuration}, ${sessionData.status || 'scheduled'},
          ${sessionData.summary}, ${JSON.stringify(sessionData.blockers || [])},
          ${JSON.stringify(sessionData.actionItems || [])}, ${sessionData.facilitatorNotes}
        ) RETURNING *
      `);

      const row = result.rows[0] as any;
      return {
        id: row.id,
        standupId: row.standup_id,
        sessionDate: row.session_date,
        startTime: row.start_time,
        endTime: row.end_time,
        actualDuration: row.actual_duration,
        status: row.status,
        summary: row.summary,
        blockers: this.safeJsonParse(row.blockers),
        actionItems: this.safeJsonParse(row.action_items),
        facilitatorNotes: row.facilitator_notes,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      };
    } catch (error) {
      console.error('Error creating standup session:', error);
      throw error;
    }
  }

  async getStandupSessions(standupId: string): Promise<any[]> {
    try {
      const result = await db.execute(sql`
        SELECT * FROM standup_sessions 
        WHERE standup_id = ${standupId}
        ORDER BY session_date DESC
      `);

      return result.rows.map((row: any) => ({
        id: row.id,
        standupId: row.standup_id,
        sessionDate: row.session_date,
        startTime: row.start_time,
        endTime: row.end_time,
        actualDuration: row.actual_duration,
        status: row.status,
        summary: row.summary,
        blockers: this.safeJsonParse(row.blockers),
        actionItems: this.safeJsonParse(row.action_items),
        facilitatorNotes: row.facilitator_notes,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }));
    } catch (error) {
      console.error('Error fetching standup sessions:', error);
      return [];
    }
  }



  async getStandupParticipants(standupId: string): Promise<any[]> {
    try {
      const result = await db.execute(sql`
        SELECT sp.*, u.name, u.email, u.role as user_role
        FROM standup_participants sp
        JOIN users u ON sp.user_id = u.id
        WHERE sp.standup_id = ${standupId}
        ORDER BY u.name
      `);

      return result.rows.map((row: any) => ({
        id: row.id,
        standupId: row.standup_id,
        userId: row.user_id,
        userName: row.name,
        userEmail: row.email,
        userRole: row.user_role,
        participantRole: row.role,
        status: row.status,
        notificationPreferences: this.safeJsonParse(row.notification_preferences),
        createdAt: row.created_at
      }));
    } catch (error) {
      console.error('Error fetching standup participants:', error);
      return [];
    }
  }













  async getParticipationStats(standupId?: string, organizationId?: string): Promise<any> {
    try {
      let whereClause = '';
      let params = [];
      
      if (standupId) {
        whereClause = 'WHERE mp.standup_id = $1';
        params = [standupId];
      } else if (organizationId) {
        whereClause = `WHERE ts.organization_id = $1`;
        params = [organizationId];
      }
      
      const result = await db.execute(sql.raw(`
        SELECT 
          COUNT(DISTINCT mp.user_id) as total_participants,
          COUNT(CASE WHEN mp.participation_type = 'meeting_join' THEN 1 END) as meeting_joins,
          COUNT(CASE WHEN mp.participation_type = 'update_submit' THEN 1 END) as update_submissions,
          AVG(sa.duration) as avg_meeting_duration
        FROM meeting_participation mp
        JOIN team_standups ts ON mp.standup_id = ts.id
        LEFT JOIN standup_attendance sa ON mp.session_id = sa.session_id AND mp.user_id = sa.user_id
        ${whereClause}
        ${params.length > 0 ? '' : ''}
      `, params));

      const stats = result.rows[0] || {};
      
      return {
        totalParticipants: parseInt(stats.total_participants) || 0,
        meetingJoins: parseInt(stats.meeting_joins) || 0,
        updateSubmissions: parseInt(stats.update_submissions) || 0,
        avgMeetingDuration: parseFloat(stats.avg_meeting_duration) || 0,
        participationRate: stats.total_participants > 0 ? 
          Math.round((stats.meeting_joins / stats.total_participants) * 100) : 0
      };
    } catch (error) {
      console.error('Error fetching participation stats:', error);
      return {
        totalParticipants: 0,
        meetingJoins: 0,
        updateSubmissions: 0,
        avgMeetingDuration: 0,
        participationRate: 0
      };
    }
  }

  async getIndividualParticipation(organizationId: string): Promise<any[]> {
    try {
      const result = await db.execute(sql`
        SELECT 
          u.id,
          u.name,
          u.email,
          u.department_id,
          d.name as department_name,
          COUNT(DISTINCT mp.session_id) as sessions_joined,
          COUNT(CASE WHEN mp.participation_type = 'meeting_join' THEN 1 END) as meetings_attended,
          COUNT(CASE WHEN mp.participation_type = 'update_submit' THEN 1 END) as updates_submitted,
          AVG(sa.duration) as avg_duration,
          SUM(mp.points) as total_points
        FROM users u
        LEFT JOIN departments d ON u.department_id = d.id
        LEFT JOIN meeting_participation mp ON u.id = mp.user_id
        LEFT JOIN team_standups ts ON mp.standup_id = ts.id
        LEFT JOIN standup_attendance sa ON mp.session_id = sa.session_id AND mp.user_id = sa.user_id
        WHERE u.organization_id = ${organizationId}
        GROUP BY u.id, u.name, u.email, u.department_id, d.name
        ORDER BY meetings_attended DESC, u.name
      `);

      return result.rows.map((row: any) => ({
        id: row.id,
        name: row.name,
        email: row.email,
        departmentId: row.department_id,
        departmentName: row.department_name || 'No Department',
        sessionsJoined: parseInt(row.sessions_joined) || 0,
        meetingsAttended: parseInt(row.meetings_attended) || 0,
        updatesSubmitted: parseInt(row.updates_submitted) || 0,
        avgDuration: parseFloat(row.avg_duration) || 0,
        totalPoints: parseInt(row.total_points) || 0,
        participationRate: row.sessions_joined > 0 ? 
          Math.round((row.meetings_attended / row.sessions_joined) * 100) : 0
      }));
    } catch (error) {
      console.error('Error fetching individual participation:', error);
      return [];
    }
  }

  // Survey Response Trends and Insights Methods
  async getSurveyResponseTrends(organizationId: string): Promise<any[]> {
    try {
      // Get daily response counts for the past 30 days
      const result = await db.execute(sql`
        SELECT 
          DATE(sr.submitted_at) as date,
          COUNT(*) as responses,
          COUNT(DISTINCT sr.survey_id) as surveys_active,
          COUNT(DISTINCT sr.user_id) as unique_respondents
        FROM survey_responses sr
        LEFT JOIN pulse_surveys ps ON sr.survey_id = ps.id
        WHERE ps.organization_id = ${organizationId}
        AND sr.submitted_at >= NOW() - INTERVAL '30 days'
        GROUP BY DATE(sr.submitted_at)
        ORDER BY date DESC
        LIMIT 30
      `);

      return result.rows.map((row: any) => ({
        date: row.date,
        responses: parseInt(row.responses) || 0,
        surveysActive: parseInt(row.surveys_active) || 0,
        uniqueRespondents: parseInt(row.unique_respondents) || 0
      }));
    } catch (error) {
      console.error('Error fetching survey response trends:', error);
      return [];
    }
  }

  async getSurveyInsights(organizationId: string): Promise<any[]> {
    try {
      // Generate insights based on survey data
      const surveys = await this.getPulseSurveysByOrganization(organizationId);
      const insights = [];

      // Calculate response rates per survey type
      const surveyTypes = ['engagement', 'wellbeing', 'feedback', 'satisfaction'];
      
      for (const type of surveyTypes) {
        const typeSurveys = surveys.filter(s => s.surveyType === type);
        if (typeSurveys.length > 0) {
          let totalResponses = 0;
          for (const survey of typeSurveys) {
            const responses = await this.getSurveyResponses(survey.id);
            totalResponses += responses.length;
          }
          
          const avgResponseRate = Math.round(totalResponses / typeSurveys.length);
          
          insights.push({
            id: `insight-${type}`,
            type: 'response_rate',
            title: `${type.charAt(0).toUpperCase() + type.slice(1)} Survey Performance`,
            description: `Average response rate for ${type} surveys is ${avgResponseRate} responses per survey`,
            severity: avgResponseRate > 10 ? 'low' : avgResponseRate > 5 ? 'medium' : 'high',
            category: type,
            metric: avgResponseRate,
            trend: 'stable'
          });
        }
      }

      return insights;
    } catch (error) {
      console.error('Error generating survey insights:', error);
      return [];
    }
  }

  async deletePulseSurvey(surveyId: string): Promise<boolean> {
    try {
      // First delete associated questions
      await db.execute(sql`
        DELETE FROM survey_questions WHERE survey_id = ${surveyId}
      `);
      
      // Then delete survey responses
      await db.execute(sql`
        DELETE FROM survey_responses WHERE survey_id = ${surveyId}
      `);
      
      // Finally delete the survey
      const result = await db.execute(sql`
        DELETE FROM pulse_surveys WHERE id = ${surveyId}
      `);
      
      return result.rowCount > 0;
    } catch (error) {
      console.error('Error deleting pulse survey:', error);
      return false;
    }
  }

  // Helper method to get demo admin user consistently
  async getDemoAdminUser(): Promise<User | undefined> {
    const allUsers = await this.getAllUsers();
    const adminUsers = allUsers.filter(u => u.role === 'Admin');
    return adminUsers[0]; // Always return the first admin user for consistency
  }

  // Team Add-on Management Methods
  async installTeamAddon(installation: InsertTeamAddonInstallation): Promise<TeamAddonInstallation> {
    // Ensure isActive is set to true for new installations
    const installationData = {
      ...installation,
      isActive: true,
      installedAt: new Date()
    };
    
    console.log('Installing team addon with data:', installationData);
    
    const result = await db.insert(teamAddonInstallations).values(installationData).returning();
    console.log('Installation result:', result[0]);
    return result[0];
  }

  async uninstallTeamAddon(id: string): Promise<boolean> {
    const result = await db.delete(teamAddonInstallations).where(eq(teamAddonInstallations.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async getTeamAddonInstallations(userId: string): Promise<TeamAddonInstallation[]> {
    try {
      // Get user's organization/branch/department info
      const user = await this.getUser(userId);
      if (!user || !user.organizationId) {
        console.log('No user or organization found for userId:', userId);
        return [];
      }

      console.log('Fetching installations for user:', {
        userId: user.id,
        organizationId: user.organizationId,
        branchId: user.branchId,
        departmentId: user.departmentId,
        role: user.role
      });

      // Get all active installations for the user's organization
      const allInstallations = await db.select().from(teamAddonInstallations).where(
        and(
          eq(teamAddonInstallations.organizationId, user.organizationId),
          eq(teamAddonInstallations.isActive, true)
        )
      );

      console.log('All active installations:', allInstallations.length, allInstallations);

      // Filter installations that apply to this user
      const applicableInstallations = allInstallations.filter(installation => {
        // Organization-wide installations apply to everyone
        if (installation.scope === 'organization') {
          return true;
        }
        
        // Branch installations only apply if user is in the same branch
        if (installation.scope === 'branch') {
          return user.branchId === installation.branchId;
        }
        
        // Department installations only apply if user is in the same department
        if (installation.scope === 'department') {
          return user.departmentId === installation.departmentId;
        }
        
        return false;
      });

      console.log('Applicable installations:', applicableInstallations.length, applicableInstallations);
      return applicableInstallations;
    } catch (error) {
      console.error('Error fetching team addon installations:', error);
      return [];
    }
  }

  async getTeamAddonInstallationsByScope(organizationId: string, scope: string, scopeId?: string): Promise<TeamAddonInstallation[]> {
    let whereCondition = and(
      eq(teamAddonInstallations.organizationId, organizationId),
      eq(teamAddonInstallations.scope, scope),
      eq(teamAddonInstallations.isActive, true)
    );

    if (scope === 'branch' && scopeId) {
      whereCondition = and(whereCondition, eq(teamAddonInstallations.branchId, scopeId));
    } else if (scope === 'department' && scopeId) {
      whereCondition = and(whereCondition, eq(teamAddonInstallations.departmentId, scopeId));
    }

    return await db.select().from(teamAddonInstallations).where(whereCondition);
  }

  // Team Journal Methods
  async createTeamJournalEntry(entry: InsertTeamJournalEntry): Promise<TeamJournalEntry> {
    const result = await db.insert(teamJournalEntries).values(entry).returning();
    return result[0];
  }

  async updateTeamJournalEntry(id: string, updates: Partial<TeamJournalEntry>): Promise<TeamJournalEntry | undefined> {
    const result = await db.update(teamJournalEntries).set(updates).where(eq(teamJournalEntries.id, id)).returning();
    return result[0];
  }

  async getTeamJournalEntries(installationId: string): Promise<TeamJournalEntry[]> {
    return await db.select().from(teamJournalEntries)
      .where(eq(teamJournalEntries.installationId, installationId))
      .orderBy(desc(teamJournalEntries.date));
  }

  async getUserJournalEntries(userId: string, installationId: string): Promise<TeamJournalEntry[]> {
    return await db.select().from(teamJournalEntries)
      .where(and(
        eq(teamJournalEntries.userId, userId),
        eq(teamJournalEntries.installationId, installationId)
      ))
      .orderBy(desc(teamJournalEntries.date));
  }

  async getUserJournalEntryByDate(userId: string, date: string, installationId: string): Promise<TeamJournalEntry | undefined> {
    const result = await db.select().from(teamJournalEntries)
      .where(and(
        eq(teamJournalEntries.userId, userId),
        eq(teamJournalEntries.date, date),
        eq(teamJournalEntries.installationId, installationId)
      ))
      .limit(1);
    return result[0];
  }

  // Enhanced Team Journal - Feedback Requests Methods
  async createTeamJournalRequest(request: InsertTeamJournalRequest): Promise<TeamJournalRequest> {
    const result = await db.insert(teamJournalRequests).values(request).returning();
    return result[0];
  }

  async getTeamJournalRequestsByInstallation(installationId: string): Promise<TeamJournalRequest[]> {
    return await db.select().from(teamJournalRequests)
      .where(eq(teamJournalRequests.installationId, installationId))
      .orderBy(desc(teamJournalRequests.createdAt));
  }

  async updateTeamJournalRequest(id: string, updates: Partial<TeamJournalRequest>): Promise<TeamJournalRequest | undefined> {
    const result = await db.update(teamJournalRequests).set(updates).where(eq(teamJournalRequests.id, id)).returning();
    return result[0];
  }

  async deleteTeamJournalRequest(id: string): Promise<boolean> {
    const result = await db.delete(teamJournalRequests).where(eq(teamJournalRequests.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async createTeamJournalRequestStatus(status: InsertTeamJournalRequestStatus): Promise<TeamJournalRequestStatus> {
    const result = await db.insert(teamJournalRequestStatus).values(status).returning();
    return result[0];
  }

  async updateTeamJournalRequestStatus(id: string, updates: Partial<TeamJournalRequestStatus>): Promise<TeamJournalRequestStatus | undefined> {
    const result = await db.update(teamJournalRequestStatus).set(updates).where(eq(teamJournalRequestStatus.id, id)).returning();
    return result[0];
  }

  async getPendingTeamJournalRequests(userId: string, installationId: string): Promise<TeamJournalRequest[]> {
    // Get requests where user is a recipient and hasn't completed yet
    const result = await db.select({
      id: teamJournalRequests.id,
      title: teamJournalRequests.title,
      description: teamJournalRequests.description,
      requestedBy: teamJournalRequests.requestedBy,
      targetDate: teamJournalRequests.targetDate,
      dueDate: teamJournalRequests.dueDate,
      recipients: teamJournalRequests.recipients,
      questions: teamJournalRequests.questions,
      schedule: teamJournalRequests.schedule,
      installationId: teamJournalRequests.installationId,
      status: teamJournalRequests.status,
      createdAt: teamJournalRequests.createdAt,
      requestStatus: teamJournalRequestStatus.status
    })
    .from(teamJournalRequests)
    .innerJoin(teamJournalRequestStatus, eq(teamJournalRequests.id, teamJournalRequestStatus.requestId))
    .where(and(
      eq(teamJournalRequestStatus.userId, userId),
      eq(teamJournalRequests.installationId, installationId),
      eq(teamJournalRequests.status, 'active'),
      or(
        eq(teamJournalRequestStatus.status, 'pending'),
        eq(teamJournalRequestStatus.status, 'reminded')
      )
    ))
    .orderBy(teamJournalRequests.dueDate);

    return result.map(row => ({
      id: row.id,
      title: row.title,
      description: row.description,
      requestedBy: row.requestedBy,
      targetDate: row.targetDate,
      dueDate: row.dueDate,
      recipients: row.recipients,
      questions: row.questions,
      schedule: row.schedule,
      installationId: row.installationId,
      status: row.status,
      createdAt: row.createdAt
    }));
  }

  async getTeamJournalAnalytics(installationId: string): Promise<any> {
    // Get total requests
    const totalRequestsResult = await db.select({ count: sql<number>`count(*)` })
      .from(teamJournalRequests)
      .where(eq(teamJournalRequests.installationId, installationId));
    
    const totalRequests = totalRequestsResult[0]?.count || 0;

    // Get completed responses
    const completedResponsesResult = await db.select({ count: sql<number>`count(*)` })
      .from(teamJournalRequestStatus)
      .innerJoin(teamJournalRequests, eq(teamJournalRequestStatus.requestId, teamJournalRequests.id))
      .where(and(
        eq(teamJournalRequests.installationId, installationId),
        eq(teamJournalRequestStatus.status, 'completed')
      ));
    
    const completedResponses = completedResponsesResult[0]?.count || 0;

    // Get missed responses
    const missedResponsesResult = await db.select({ count: sql<number>`count(*)` })
      .from(teamJournalRequestStatus)
      .innerJoin(teamJournalRequests, eq(teamJournalRequestStatus.requestId, teamJournalRequests.id))
      .where(and(
        eq(teamJournalRequests.installationId, installationId),
        eq(teamJournalRequestStatus.status, 'missed')
      ));
    
    const missedResponses = missedResponsesResult[0]?.count || 0;

    // Calculate response rate
    const totalExpectedResponses = completedResponses + missedResponses;
    const responseRate = totalExpectedResponses > 0 ? Math.round((completedResponses / totalExpectedResponses) * 100) : 0;

    return {
      totalRequests,
      completedResponses,
      missedResponses,
      responseRate,
      avgResponseTime: 'N/A' // Can be calculated with more complex query if needed
    };
  }

  async getPendingTeamJournalRequestsGlobal(userId: string): Promise<TeamJournalRequest[]> {
    // Get all pending requests for this user across all installations
    const result = await db.select({
      id: teamJournalRequests.id,
      title: teamJournalRequests.title,
      description: teamJournalRequests.description,
      requestedBy: teamJournalRequests.requestedBy,
      targetDate: teamJournalRequests.targetDate,
      dueDate: teamJournalRequests.dueDate,
      recipients: teamJournalRequests.recipients,
      questions: teamJournalRequests.questions,
      schedule: teamJournalRequests.schedule,
      installationId: teamJournalRequests.installationId,
      status: teamJournalRequests.status,
      createdAt: teamJournalRequests.createdAt,
      requestStatus: teamJournalRequestStatus.status
    })
    .from(teamJournalRequests)
    .innerJoin(teamJournalRequestStatus, eq(teamJournalRequests.id, teamJournalRequestStatus.requestId))
    .where(and(
      eq(teamJournalRequestStatus.userId, userId),
      eq(teamJournalRequests.status, 'active'),
      or(
        eq(teamJournalRequestStatus.status, 'pending'),
        eq(teamJournalRequestStatus.status, 'reminded')
      )
    ))
    .orderBy(teamJournalRequests.dueDate);

    return result.map(row => ({
      id: row.id,
      title: row.title,
      description: row.description,
      requestedBy: row.requestedBy,
      targetDate: row.targetDate,
      dueDate: row.dueDate,
      recipients: row.recipients,
      questions: row.questions,
      schedule: row.schedule,
      installationId: row.installationId,
      status: row.status,
      createdAt: row.createdAt
    }));
  }

  // Team Celebrations Methods
  async createTeamCelebration(celebration: InsertTeamCelebration): Promise<TeamCelebration> {
    const result = await db.insert(teamCelebrations).values(celebration).returning();
    return result[0];
  }

  async getScheduledCelebrations(installationId: string): Promise<TeamCelebration[]> {
    return await db.select().from(teamCelebrations)
      .where(and(
        eq(teamCelebrations.installationId, installationId),
        eq(teamCelebrations.status, 'scheduled')
      ))
      .orderBy(teamCelebrations.scheduledDateTime);
  }

  async executeCelebration(id: string): Promise<TeamCelebration | undefined> {
    const result = await db.update(teamCelebrations)
      .set({ status: 'executed', executedAt: new Date() })
      .where(eq(teamCelebrations.id, id))
      .returning();
    return result[0];
  }

  async cancelCelebration(id: string): Promise<boolean> {
    const result = await db.update(teamCelebrations)
      .set({ status: 'cancelled' })
      .where(eq(teamCelebrations.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Pulse Survey Methods
  async createPulseSurveyResponse(response: InsertPulseSurveyResponse): Promise<PulseSurveyResponse> {
    const result = await db.insert(pulseSurveyResponses).values(response).returning();
    return result[0];
  }

  async getPulseSurveyResponses(installationId: string): Promise<PulseSurveyResponse[]> {
    return await db.select().from(pulseSurveyResponses)
      .where(eq(pulseSurveyResponses.installationId, installationId))
      .orderBy(desc(pulseSurveyResponses.date));
  }

  async getUserPulseSurveyResponse(userId: string, date: string, installationId: string): Promise<PulseSurveyResponse | undefined> {
    const result = await db.select().from(pulseSurveyResponses)
      .where(and(
        eq(pulseSurveyResponses.userId, userId),
        eq(pulseSurveyResponses.date, date),
        eq(pulseSurveyResponses.installationId, installationId)
      ))
      .limit(1);
    return result[0];
  }

  // Enhanced Feedback System Methods
  async createFeedbackRequest(request: InsertFeedbackRequest): Promise<FeedbackRequest> {
    const result = await db.insert(feedbackRequests).values(request).returning();
    return result[0];
  }

  async getFeedbackRequestsByOrganization(organizationId: string): Promise<FeedbackRequest[]> {
    return await db.select().from(feedbackRequests)
      .where(eq(feedbackRequests.organizationId, organizationId))
      .orderBy(desc(feedbackRequests.createdAt));
  }

  async getActiveFeedbackRequests(organizationId: string): Promise<FeedbackRequest[]> {
    return await db.select().from(feedbackRequests)
      .where(and(
        eq(feedbackRequests.organizationId, organizationId),
        eq(feedbackRequests.isActive, true)
      ))
      .orderBy(desc(feedbackRequests.createdAt));
  }

  async getPendingFeedbackRequestsForUser(userId: string): Promise<FeedbackRequest[]> {
    // Get user info to determine their organization and scope
    const user = await this.getUser(userId);
    if (!user) return [];

    // Get all active feedback requests from user's organization
    const orgRequests = await this.getActiveFeedbackRequests(user.organizationId!);
    
    // Filter requests that apply to this user and haven't been submitted
    const applicableRequests: FeedbackRequest[] = [];
    
    for (const request of orgRequests) {
      // Check if request has expired
      if (new Date() > new Date(request.expiresAt)) {
        continue;
      }

      // Check if user is in target scope
      let isTargeted = false;
      if (request.targetScope === 'all') {
        isTargeted = true;
      } else if (request.targetScope === 'selected' && request.targetUsers) {
        const targetUsers = Array.isArray(request.targetUsers) ? request.targetUsers : JSON.parse(request.targetUsers as string || '[]');
        isTargeted = targetUsers.includes(userId);
      }

      if (isTargeted) {
        // Check if user has already submitted response
        const existingSubmissions = await this.getFeedbackSubmissionsByRequest(request.id);
        const userSubmitted = existingSubmissions.some(sub => sub.userId === userId);
        
        if (!userSubmitted) {
          applicableRequests.push(request);
        }
      }
    }

    return applicableRequests;
  }

  async updateFeedbackRequest(id: string, updates: Partial<FeedbackRequest>): Promise<FeedbackRequest | undefined> {
    const result = await db.update(feedbackRequests).set(updates).where(eq(feedbackRequests.id, id)).returning();
    return result[0];
  }

  async deleteFeedbackRequest(id: string): Promise<boolean> {
    const result = await db.delete(feedbackRequests).where(eq(feedbackRequests.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }
  
  async createFeedbackSubmission(submission: InsertFeedbackSubmission): Promise<FeedbackSubmission> {
    const result = await db.insert(feedbackSubmissions).values(submission).returning();
    return result[0];
  }

  async getFeedbackSubmissionsByRequest(requestId: string): Promise<FeedbackSubmission[]> {
    return await db.select().from(feedbackSubmissions)
      .where(eq(feedbackSubmissions.requestId, requestId))
      .orderBy(desc(feedbackSubmissions.submittedAt));
  }

  async getFeedbackSubmissionsByUser(userId: string): Promise<FeedbackSubmission[]> {
    return await db.select().from(feedbackSubmissions)
      .where(eq(feedbackSubmissions.userId, userId))
      .orderBy(desc(feedbackSubmissions.submittedAt));
  }

  async getFeedbackSubmissionsByOrganization(organizationId: string): Promise<FeedbackSubmission[]> {
    // Join with feedback requests to filter by organization
    const result = await db.select({
      id: feedbackSubmissions.id,
      requestId: feedbackSubmissions.requestId,
      userId: feedbackSubmissions.userId,
      userName: feedbackSubmissions.userName,
      responses: feedbackSubmissions.responses,
      isLate: feedbackSubmissions.isLate,
      submittedAt: feedbackSubmissions.submittedAt
    })
    .from(feedbackSubmissions)
    .innerJoin(feedbackRequests, eq(feedbackSubmissions.requestId, feedbackRequests.id))
    .where(eq(feedbackRequests.organizationId, organizationId))
    .orderBy(desc(feedbackSubmissions.submittedAt));
    
    return result;
  }
  
  async createFeedbackNotification(notification: InsertFeedbackNotification): Promise<FeedbackNotification> {
    const result = await db.insert(feedbackNotifications).values(notification).returning();
    return result[0];
  }

  async getFeedbackNotificationsByUser(userId: string): Promise<FeedbackNotification[]> {
    return await db.select().from(feedbackNotifications)
      .where(eq(feedbackNotifications.userId, userId))
      .orderBy(desc(feedbackNotifications.createdAt));
  }

  async updateFeedbackNotification(id: string, updates: Partial<FeedbackNotification>): Promise<FeedbackNotification | undefined> {
    const result = await db.update(feedbackNotifications).set(updates).where(eq(feedbackNotifications.id, id)).returning();
    return result[0];
  }

  async getTeamMembersByLeadership(userId: string, userRole: string, userBranchId?: string, userDepartmentId?: string): Promise<User[]> {
    console.log(`Getting team members for leadership - User: ${userId}, Role: ${userRole}, Branch: ${userBranchId}, Department: ${userDepartmentId}`);
    
    // Return users based on leadership hierarchy
    if (userRole === 'Admin') {
      // Admins can see all users in their organization
      const user = await this.getUser(userId);
      console.log(`Admin user fetched:`, user);
      if (!user?.organizationId) return [];
      const orgUsers = await this.getUsersByOrganization(user.organizationId);
      console.log(`Found ${orgUsers.length} users in organization ${user.organizationId}`);
      return orgUsers;
    } else if (userRole === 'Branch Manager') {
      // Branch managers can see users in their branch
      if (!userBranchId) return [];
      return await this.getUsersByBranch(userBranchId);
    } else if (userRole === 'Coordinator') {
      // Coordinators can see users in their department
      if (!userDepartmentId) return [];
      return await this.getUsersByDepartment(userDepartmentId);
    }
    
    return [];
  }

  // Team Add-on Installation Methods - User-based

  async getTeamAddonInstallation(installationId: string): Promise<TeamAddonInstallation | undefined> {
    const result = await db.select().from(teamAddonInstallations).where(eq(teamAddonInstallations.id, installationId));
    return result[0];
  }

  async getUserTeamAddonInstallations(userId: string): Promise<TeamAddonInstallation[]> {
    return await db.select().from(teamAddonInstallations)
      .where(
        and(
          eq(teamAddonInstallations.userId, userId),
          eq(teamAddonInstallations.isActive, true)
        )
      )
      .orderBy(desc(teamAddonInstallations.createdAt));
  }

  async getUserAddonInstallation(userId: string, addonId: string): Promise<TeamAddonInstallation | undefined> {
    const result = await db.select().from(teamAddonInstallations)
      .where(
        and(
          eq(teamAddonInstallations.userId, userId),
          eq(teamAddonInstallations.addonId, addonId)
        )
      );
    return result[0];
  }

  async getOrganizationAddonInstallations(organizationId: string): Promise<TeamAddonInstallation[]> {
    return await db.select().from(teamAddonInstallations)
      .where(
        and(
          eq(teamAddonInstallations.organizationId, organizationId),
          eq(teamAddonInstallations.isActive, true)
        )
      )
      .orderBy(desc(teamAddonInstallations.createdAt));
  }
  // CRM Implementation
  async getAllClients(organizationId: string): Promise<Client[]> {
    try {
      // Alias for assigned by user to avoid conflicts
      const assignedByUser = alias(users, 'assignedByUser');
      
      const result = await db.select({
        client: clients,
        assignedUser: users,
        assignedByUser: assignedByUser
      }).from(clients)
        .leftJoin(users, eq(clients.assignedUserId, users.id))
        .leftJoin(assignedByUser, eq(clients.assignedByUserId, assignedByUser.id))
        .where(eq(clients.organizationId, organizationId))
        .orderBy(desc(clients.createdAt));
      
      return result.map(row => ({
        ...row.client,
        assignedUserName: row.assignedUser?.name || null,
        assignedByUserName: row.assignedByUser?.name || null,
        assignedUser: row.assignedUser ? {
          name: row.assignedUser.name,
          role: row.assignedUser.role
        } : undefined
      }));
    } catch (error) {
      console.error('Error getting all clients:', error);
      return [];
    }
  }

  async getClientsByBranch(branchId: string, branchManagerId?: string): Promise<Client[]> {
    try {
      // Get all user IDs in this branch
      const branchUsers = await db.select({ id: users.id }).from(users).where(eq(users.branchId, branchId));
      const branchUserIds = branchUsers.map(u => u.id);

      // Include clients where:
      // 1. The client's branchId column matches this branch (explicit branch assignment), OR
      // 2. The assigned user is in this branch, OR
      // 3. The client was created/imported by the branch manager themselves
      const conditions: any[] = [];
      conditions.push(eq(clients.branchId, branchId));
      if (branchUserIds.length > 0) {
        conditions.push(inArray(clients.assignedUserId, branchUserIds));
      }
      if (branchManagerId) {
        conditions.push(eq(clients.createdByUserId, branchManagerId));
      }

      const result = await db.select({
        client: clients,
        assignedUser: users
      }).from(clients)
        .leftJoin(users, eq(clients.assignedUserId, users.id))
        .where(or(...conditions))
        .orderBy(desc(clients.createdAt));
      
      // Deduplicate by client ID (a client could match both conditions)
      const seen = new Set<string>();
      const deduped = result.filter(row => {
        if (seen.has(row.client.id)) return false;
        seen.add(row.client.id);
        return true;
      });

      return deduped.map(row => ({
        ...row.client,
        assignedUserName: row.assignedUser?.name || null,
        assignedUser: row.assignedUser ? {
          name: row.assignedUser.name,
          role: row.assignedUser.role
        } : undefined
      }));
    } catch (error) {
      console.error('Error getting clients by branch:', error);
      return [];
    }
  }

  async getClientsByDepartment(departmentId: string): Promise<Client[]> {
    try {
      const result = await db.select({
        client: clients,
        assignedUser: users
      }).from(clients)
        .leftJoin(users, eq(clients.assignedUserId, users.id))
        .where(eq(users.departmentId, departmentId))
        .orderBy(desc(clients.createdAt));
      
      return result.map(row => ({
        ...row.client,
        assignedUserName: row.assignedUser?.name || null,
        assignedUser: row.assignedUser ? {
          name: row.assignedUser.name,
          role: row.assignedUser.role
        } : undefined
      }));
    } catch (error) {
      console.error('Error getting clients by department:', error);
      return [];
    }
  }

  async getClientsByUser(userId: string): Promise<Client[]> {
    try {
      const result = await db.select({
        client: clients,
        assignedUser: users
      }).from(clients)
        .leftJoin(users, eq(clients.assignedUserId, users.id))
        .where(or(
          eq(clients.assignedUserId, userId),
          eq(clients.createdByUserId, userId)
        ))
        .orderBy(desc(clients.createdAt));
      
      // Deduplicate (client could match both conditions)
      const seen = new Set<string>();
      const unique = result.filter(row => {
        if (seen.has(row.client.id)) return false;
        seen.add(row.client.id);
        return true;
      });

      return unique.map(row => ({
        ...row.client,
        assignedUserName: row.assignedUser?.name || null,
        assignedUser: row.assignedUser ? {
          name: row.assignedUser.name,
          role: row.assignedUser.role
        } : undefined
      }));
    } catch (error) {
      console.error('Error getting clients by user:', error);
      return [];
    }
  }

  async getClientsByDeal(organizationId: string): Promise<Client[]> {
    try {
      const assignedByUser = alias(users, 'assignedByUser');
      const result = await db.selectDistinct({
        client: clients,
        assignedUser: users,
        assignedByUser: assignedByUser
      }).from(clients)
        .innerJoin(deals, and(
          eq(deals.clientId, clients.id),
          ne(deals.stage, 'closed_lost')
        ))
        .leftJoin(users, eq(clients.assignedUserId, users.id))
        .leftJoin(assignedByUser, eq(clients.assignedByUserId, assignedByUser.id))
        .where(eq(clients.organizationId, organizationId))
        .orderBy(desc(clients.createdAt));

      // Deduplicate by client id (a client could have multiple deals)
      const seen = new Set<string>();
      const unique = result.filter(row => {
        if (seen.has(row.client.id)) return false;
        seen.add(row.client.id);
        return true;
      });

      return unique.map(row => ({
        ...row.client,
        assignedUserName: row.assignedUser?.name || null,
        assignedByUserName: row.assignedByUser?.name || null,
        assignedUser: row.assignedUser ? {
          name: row.assignedUser.name,
          role: row.assignedUser.role
        } : undefined
      }));
    } catch (error) {
      console.error('Error getting deal clients:', error);
      return [];
    }
  }

  async createClient(clientData: InsertClient): Promise<Client> {
    try {
      const [client] = await db.insert(clients).values(clientData).returning();
      return client;
    } catch (error) {
      console.error('Error creating client:', error);
      throw error;
    }
  }

  async assignClient(clientId: string, userId: string | null): Promise<Client> {
    try {
      console.log('Storage assignClient called:', { clientId, userId });
      
      // Update the client
      await db.update(clients)
        .set({ 
          assignedUserId: userId || null, 
          updatedAt: new Date() 
        })
        .where(eq(clients.id, clientId));
      
      // Get the updated client with user info
      const result = await db.select({
        client: clients,
        assignedUser: users
      }).from(clients)
        .leftJoin(users, eq(clients.assignedUserId, users.id))
        .where(eq(clients.id, clientId));
      
      if (result.length === 0) {
        throw new Error(`Client with ID ${clientId} not found`);
      }
      
      const row = result[0];
      const client = {
        ...row.client,
        assignedUserName: row.assignedUser?.name || null,
        assignedUser: row.assignedUser ? {
          name: row.assignedUser.name,
          role: row.assignedUser.role
        } : undefined
      };
      
      console.log('Client assigned successfully:', client);
      return client;
    } catch (error) {
      console.error('Error assigning client:', error);
      throw error;
    }
  }

  async updateClient(clientId: string, updates: Partial<Client>): Promise<Client | null> {
    try {
      console.log('Storage updateClient called:', { clientId, updates });
      
      // Update the client
      await db.update(clients)
        .set({ 
          ...updates,
          updatedAt: new Date() 
        })
        .where(eq(clients.id, clientId));
      
      // Get the updated client with user info
      const result = await db.select({
        client: clients,
        assignedUser: users
      }).from(clients)
        .leftJoin(users, eq(clients.assignedUserId, users.id))
        .where(eq(clients.id, clientId));
      
      if (result.length === 0) {
        return null;
      }
      
      const row = result[0];
      const client = {
        ...row.client,
        assignedUserName: row.assignedUser?.name || null,
        assignedUser: row.assignedUser ? {
          name: row.assignedUser.name,
          role: row.assignedUser.role
        } : undefined
      };
      
      console.log('Client updated successfully:', client);
      return client;
    } catch (error) {
      console.error('Error updating client:', error);
      throw error;
    }
  }

  async getClientById(clientId: string): Promise<Client | undefined> {
    try {
      const result = await db.select({
        client: clients,
        assignedUser: users
      }).from(clients)
        .leftJoin(users, eq(clients.assignedUserId, users.id))
        .where(eq(clients.id, clientId))
        .limit(1);
      
      if (result.length === 0) {
        return undefined;
      }
      
      const row = result[0];
      return {
        ...row.client,
        assignedUserName: row.assignedUser?.name || null,
        assignedUser: row.assignedUser ? {
          name: row.assignedUser.name,
          role: row.assignedUser.role
        } : undefined
      };
    } catch (error) {
      console.error('Error getting client by ID:', error);
      return undefined;
    }
  }

  async deleteClient(clientId: string): Promise<boolean> {
    try {
      console.log('Deleting client from storage:', clientId);
      
      // Check if client exists first
      const existingClient = await this.getClientById(clientId);
      if (!existingClient) {
        console.log('Client not found for deletion:', clientId);
        return false;
      }
      
      // Delete the client
      const result = await db.delete(clients).where(eq(clients.id, clientId));
      
      // Check if any rows were affected
      const success = result.rowCount > 0;
      console.log('Client deletion result:', { clientId, success, rowCount: result.rowCount });
      
      return success;
    } catch (error) {
      console.error('Error deleting client:', error);
      return false;
    }
  }

  async getUserById(userId: string): Promise<User | undefined> {
    try {
      const result = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      return result[0];
    } catch (error) {
      console.error('Error getting user by ID:', error);
      return undefined;
    }
  }

  async getAllClientsForReminders(): Promise<Client[]> {
    try {
      const result = await db.select({
        client: clients,
        assignedUser: users
      }).from(clients)
        .leftJoin(users, eq(clients.assignedUserId, users.id))
        .where(
          and(
            isNotNull(clients.assignedUserId),
            isNotNull(clients.lastReachedOut)
          )
        )
        .orderBy(desc(clients.lastReachedOut));
      
      return result.map(row => ({
        ...row.client,
        assignedUserName: row.assignedUser?.name || null,
        assignedUser: row.assignedUser ? {
          name: row.assignedUser.name,
          role: row.assignedUser.role
        } : undefined
      }));
    } catch (error) {
      console.error('Error getting clients for reminders:', error);
      return [];
    }
  }

  async getClientInteractions(clientId: string): Promise<ClientInteraction[]> {
    try {
      const result = await db.select({
        interaction: clientInteractions,
        user: users
      }).from(clientInteractions)
        .leftJoin(users, eq(clientInteractions.userId, users.id))
        .where(eq(clientInteractions.clientId, clientId))
        .orderBy(desc(clientInteractions.createdAt));
      
      return result.map(row => ({
        ...row.interaction,
        user: row.user ? {
          name: row.user.name
        } : undefined
      }));
    } catch (error) {
      console.error('Error getting client interactions:', error);
      return [];
    }
  }

  async createClientInteraction(interactionData: InsertClientInteraction): Promise<ClientInteraction> {
    try {
      const [interaction] = await db.insert(clientInteractions).values(interactionData).returning();
      return interaction;
    } catch (error) {
      console.error('Error creating client interaction:', error);
      throw error;
    }
  }

  // Anonymous Reports Implementation
  async createAnonymousReport(report: InsertAnonymousReport): Promise<AnonymousReport> {
    try {
      const [created] = await db.insert(anonymousReports).values(report).returning();
      return created;
    } catch (error) {
      console.error('Error creating anonymous report:', error);
      throw error;
    }
  }

  async getAnonymousReports(organizationId: string, options?: {
    status?: string;
    category?: string;
    shareWith?: string;
  }): Promise<any[]> {
    try {
      let query = db
        .select({
          id: anonymousReports.id,
          category: anonymousReports.category,
          shareWith: anonymousReports.shareWith,
          anonymousMode: anonymousReports.anonymousMode,
          conversationSummary: anonymousReports.conversationSummary,
          userBranch: anonymousReports.userBranch,
          userDepartment: anonymousReports.userDepartment,
          organizationId: anonymousReports.organizationId,
          reportedByUserId: anonymousReports.reportedByUserId,
          status: anonymousReports.status,
          reviewedBy: anonymousReports.reviewedBy,
          reviewedAt: anonymousReports.reviewedAt,
          adminNotes: anonymousReports.adminNotes,
          reportDate: anonymousReports.reportDate,
          createdAt: anonymousReports.createdAt,
          updatedAt: anonymousReports.updatedAt,
          // Join fields
          submitterName: users.name,
          branchName: branches.name,
          departmentName: departments.name
        })
        .from(anonymousReports)
        .leftJoin(users, eq(anonymousReports.reportedByUserId, users.id))
        .leftJoin(branches, eq(anonymousReports.userBranch, branches.id))
        .leftJoin(departments, eq(anonymousReports.userDepartment, departments.id))
        .where(eq(anonymousReports.organizationId, organizationId));

      if (options?.status) {
        query = query.where(eq(anonymousReports.status, options.status));
      }
      if (options?.category) {
        query = query.where(eq(anonymousReports.category, options.category));
      }
      if (options?.shareWith) {
        query = query.where(eq(anonymousReports.shareWith, options.shareWith));
      }

      const result = await query.orderBy(desc(anonymousReports.reportDate));
      
      // Process results to handle anonymous mode
      return result.map(row => ({
        ...row,
        submitterName: row.anonymousMode ? 'Anonymous' : (row.submitterName || 'Unknown'),
        branchName: row.branchName || 'N/A',
        departmentName: row.departmentName || 'N/A'
      }));
    } catch (error) {
      console.error('Error getting anonymous reports:', error);
      return [];
    }
  }

  async getAnonymousReport(id: string): Promise<AnonymousReport | undefined> {
    try {
      const [result] = await db
        .select()
        .from(anonymousReports)
        .where(eq(anonymousReports.id, id))
        .limit(1);
      return result;
    } catch (error) {
      console.error('Error getting anonymous report:', error);
      return undefined;
    }
  }

  async updateAnonymousReport(id: string, updates: Partial<AnonymousReport>): Promise<AnonymousReport | undefined> {
    try {
      const [updated] = await db
        .update(anonymousReports)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(anonymousReports.id, id))
        .returning();
      return updated;
    } catch (error) {
      console.error('Error updating anonymous report:', error);
      return undefined;
    }
  }

  // User Profile Methods
  async getUserProfile(userId: string): Promise<UserProfile | undefined> {
    try {
      const [profile] = await db
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.userId, userId))
        .limit(1);
      return profile;
    } catch (error) {
      console.error('Error getting user profile:', error);
      return undefined;
    }
  }

  async createUserProfile(profile: InsertUserProfile): Promise<UserProfile> {
    try {
      const [created] = await db
        .insert(userProfiles)
        .values(profile)
        .returning();
      return created;
    } catch (error) {
      console.error('Error creating user profile:', error);
      throw error;
    }
  }

  async updateUserProfile(userId: string, updates: Partial<UserProfile>): Promise<UserProfile | undefined> {
    try {
      const [updated] = await db
        .update(userProfiles)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(userProfiles.userId, userId))
        .returning();
      return updated;
    } catch (error) {
      console.error('Error updating user profile:', error);
      return undefined;
    }
  }

  async updateUserMemories(userId: string, memories: any[], conversationHistory: any[]): Promise<UserProfile | undefined> {
    try {
      const [updated] = await db
        .update(userProfiles)
        .set({ 
          keyMemories: memories,
          conversationHistory: conversationHistory,
          updatedAt: new Date() 
        })
        .where(eq(userProfiles.userId, userId))
        .returning();
      return updated;
    } catch (error) {
      console.error('Error updating user memories:', error);
      return undefined;
    }
  }

  async getUserProfiles(organizationId: string): Promise<UserProfile[]> {
    try {
      const profiles = await db
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.organizationId, organizationId));
      return profiles;
    } catch (error) {
      console.error('Error getting user profiles:', error);
      return [];
    }
  }

  // Workboard methods
  async getWorkboard(id: string): Promise<Workboard | undefined> {
    return await db.select().from(workboards).where(eq(workboards.id, id)).then(r => r[0]);
  }

  async createWorkboard(workboard: InsertWorkboard): Promise<Workboard> {
    const [created] = await db.insert(workboards).values(workboard).returning();
    return created;
  }

  async updateWorkboard(id: string, updates: Partial<Workboard>): Promise<Workboard | undefined> {
    const [updated] = await db.update(workboards).set({ ...updates, updatedAt: new Date() }).where(eq(workboards.id, id)).returning();
    return updated;
  }

  async deleteWorkboard(id: string): Promise<boolean> {
    await db.delete(workboards).where(eq(workboards.id, id));
    return true;
  }

  async getWorkboardsByUser(userId: string, organizationId: string): Promise<Workboard[]> {
    return await db.select().from(workboards).where(and(eq(workboards.userId, userId), eq(workboards.organizationId, organizationId)));
  }

  async getWorkboardByTask(taskId: string): Promise<Workboard | undefined> {
    const result = await db.select().from(workboards).where(eq(workboards.taskId, taskId));
    return result[0];
  }

  async getWorkboardByLead(crmLeadId: string): Promise<Workboard | undefined> {
    const result = await db.select().from(workboards).where(eq(workboards.crmLeadId, crmLeadId));
    return result[0];
  }

  // User Integrations (Connected Apps) Methods
  async getUserIntegration(userId: string, provider: string): Promise<UserIntegration | undefined> {
    const result = await db
      .select()
      .from(userIntegrations)
      .where(and(eq(userIntegrations.userId, userId), eq(userIntegrations.provider, provider)))
      .limit(1);
    return result[0];
  }

  async getUserIntegrations(userId: string): Promise<UserIntegration[]> {
    return await db
      .select()
      .from(userIntegrations)
      .where(eq(userIntegrations.userId, userId));
  }

  async createUserIntegration(integration: InsertUserIntegration): Promise<UserIntegration> {
    const [created] = await db.insert(userIntegrations).values(integration).returning();
    return created;
  }

  async updateUserIntegration(userId: string, provider: string, updates: Partial<UserIntegration>): Promise<UserIntegration | undefined> {
    const [updated] = await db
      .update(userIntegrations)
      .set({ ...updates, updatedAt: new Date() })
      .where(and(eq(userIntegrations.userId, userId), eq(userIntegrations.provider, provider)))
      .returning();
    return updated;
  }

  async deleteUserIntegration(userId: string, provider: string): Promise<boolean> {
    await db
      .delete(userIntegrations)
      .where(and(eq(userIntegrations.userId, userId), eq(userIntegrations.provider, provider)));
    return true;
  }

  async upsertUserIntegration(integration: InsertUserIntegration): Promise<UserIntegration> {
    const existing = await this.getUserIntegration(integration.userId, integration.provider);
    if (existing) {
      const updated = await this.updateUserIntegration(integration.userId, integration.provider, integration);
      return updated!;
    }
    return await this.createUserIntegration(integration);
  }

}

export const storage = new DatabaseStorage();
