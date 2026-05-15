import formData from 'form-data';
import Mailgun from 'mailgun.js';
import { storage } from './storage';

const mailgun = new Mailgun(formData);

const MAILGUN_CONFIGURED = !!(process.env.MAILGUN_API_KEY && process.env.MAILGUN_DOMAIN);

const mg = MAILGUN_CONFIGURED ? mailgun.client({
  username: 'api',
  key: process.env.MAILGUN_API_KEY!,
}) : null;

const domain = process.env.MAILGUN_DOMAIN || '';

export interface DailyEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export class DailyEmailService {
  
  // 1. Organization Admin/Owner - No Team Members Added Yet
  static getOrganizationOnboardingTemplate(userName: string, organizationName: string): DailyEmailTemplate {
    return {
      subject: `${userName}, let's build your team on Al Basel Group! 🚀`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin-bottom: 10px; font-size: 28px;">Ready to Build Your Dream Team? 🎯</h1>
            <p style="color: #e2e8f0; font-size: 16px;">Your organization ${organizationName} is waiting for team members!</p>
          </div>
          
          <div style="background: #ffffff; padding: 25px; border-radius: 12px; margin-bottom: 25px; border: 2px solid #e2e8f0;">
            <h2 style="color: #1e293b; margin-top: 0; font-size: 22px;">Hi ${userName}! 👋</h2>
            <p style="color: #475569; line-height: 1.6; font-size: 16px;">
              You've successfully created ${organizationName} on Al Basel Group, but you're missing the most important part - your team! 
            </p>
            <p style="color: #475569; line-height: 1.6; font-size: 16px;">
              Here's what you can achieve when you add team members:
            </p>
            <ul style="color: #475569; line-height: 1.8; font-size: 15px;">
              <li><strong>Task Assignment & Tracking</strong> - Delegate work efficiently</li>
              <li><strong>Real-time Collaboration</strong> - Keep everyone in sync</li>
              <li><strong>Performance Analytics</strong> - See how your team performs</li>
              <li><strong>Goal Achievement</strong> - Track milestones together</li>
              <li><strong>Team Communication</strong> - Built-in messaging system</li>
            </ul>
          </div>

          <div style="background: #f0fdf4; padding: 20px; border-radius: 8px; border-left: 4px solid #10b981; margin-bottom: 25px;">
            <h3 style="color: #10b981; margin-top: 0; font-size: 18px;">Quick Start: Add Your First Team Member</h3>
            <ol style="color: #065f46; line-height: 1.8; font-size: 15px;">
              <li>Log into your Al Basel Group dashboard</li>
              <li>Go to "Users" section</li>
              <li>Click "Add User" and invite team members</li>
              <li>Assign roles: Branch Manager, Coordinator, or Employee</li>
              <li>Start creating and assigning tasks!</li>
            </ol>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.albaselrealestate.ae/users" style="background: #10b981; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold; font-size: 16px;">
              Add Team Members Now
            </a>
          </div>

          <div style="text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 30px;">
            <p style="color: #cbd5e1; font-size: 14px; margin-bottom: 5px;">Need help? We're here for you!</p>
            <p style="color: #cbd5e1; font-size: 12px;">Al Basel Group Support • support@albaselrealestate.ae</p>
          </div>
        </div>
      `,
      text: `Hi ${userName}! Your organization ${organizationName} is ready for team members. Add your first team member today and start collaborating! Visit: https://app.albaselrealestate.ae/users`
    };
  }

  // 2. Employee - New to Platform
  static getEmployeeWelcomeTemplate(userName: string, organizationName: string): DailyEmailTemplate {
    return {
      subject: `Welcome to ${organizationName}, ${userName}! Let's get you started 🌟`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: linear-gradient(135deg, #3b82f6 0%, #1e40af 100%); color: white;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin-bottom: 10px; font-size: 28px;">Welcome to Your New Workspace! 🎉</h1>
            <p style="color: #dbeafe; font-size: 16px;">You're now part of ${organizationName}'s team</p>
          </div>
          
          <div style="background: #ffffff; padding: 25px; border-radius: 12px; margin-bottom: 25px; border: 2px solid #e2e8f0;">
            <h2 style="color: #1e293b; margin-top: 0; font-size: 22px;">Hi ${userName}! 👋</h2>
            <p style="color: #475569; line-height: 1.6; font-size: 16px;">
              Welcome to Al Basel Group! You're now connected with ${organizationName} and ready to boost your productivity.
            </p>
            <p style="color: #475569; line-height: 1.6; font-size: 16px;">
              Here's what you can do right away:
            </p>
            <ul style="color: #475569; line-height: 1.8; font-size: 15px;">
              <li><strong>View Your Tasks</strong> - See what's assigned to you</li>
              <li><strong>Update Task Progress</strong> - Mark tasks complete</li>
              <li><strong>Communicate with Team</strong> - Send messages and updates</li>
              <li><strong>Track Your Performance</strong> - Monitor your achievements</li>
              <li><strong>Join Meetings</strong> - Participate in team discussions</li>
            </ul>
          </div>

          <div style="background: #faf5ff; padding: 20px; border-radius: 8px; border-left: 4px solid #a855f7; margin-bottom: 25px;">
            <h3 style="color: #6b21a8; margin-top: 0; font-size: 18px;">Your Daily Routine on Al Basel Group</h3>
            <ol style="color: #7c2d92; line-height: 1.8; font-size: 15px;">
              <li>Check your dashboard for new tasks</li>
              <li>Update progress on ongoing work</li>
              <li>Communicate with your team</li>
              <li>Review your performance metrics</li>
              <li>Complete daily challenges for rewards!</li>
            </ol>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.albaselrealestate.ae/dashboard" style="background: #a855f7; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold; font-size: 16px;">
              View Your Dashboard
            </a>
          </div>

          <div style="text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 30px;">
            <p style="color: #cbd5e1; font-size: 14px; margin-bottom: 5px;">Questions? Your team lead is here to help!</p>
            <p style="color: #cbd5e1; font-size: 12px;">Al Basel Group • support@albaselrealestate.ae</p>
          </div>
        </div>
      `,
      text: `Welcome ${userName}! You're now part of ${organizationName}. Check your dashboard to get started: https://app.albaselrealestate.ae/dashboard`
    };
  }

  // 3. Branch Manager - Leadership Tips
  static getBranchManagerTemplate(userName: string, branchName: string): DailyEmailTemplate {
    return {
      subject: `${userName}, leading ${branchName} to success! 💼`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: linear-gradient(135deg, #059669 0%, #065f46 100%); color: white;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin-bottom: 10px; font-size: 28px;">Leadership Excellence Update 🏆</h1>
            <p style="color: #a7f3d0; font-size: 16px;">Your daily insight for leading ${branchName}</p>
          </div>
          
          <div style="background: #ffffff; padding: 25px; border-radius: 12px; margin-bottom: 25px; border: 2px solid #e2e8f0;">
            <h2 style="color: #1e293b; margin-top: 0; font-size: 22px;">Hi ${userName}! 👑</h2>
            <p style="color: #475569; line-height: 1.6; font-size: 16px;">
              As the Branch Manager of ${branchName}, you have the power to drive exceptional results. 
              Here's today's focus for maximum impact:
            </p>
          </div>

          <div style="background: #fffbeb; padding: 20px; border-radius: 8px; border-left: 4px solid #f59e0b; margin-bottom: 25px;">
            <h3 style="color: #92400e; margin-top: 0; font-size: 18px;">Today's Leadership Priorities</h3>
            <ul style="color: #78350f; line-height: 1.8; font-size: 15px;">
              <li><strong>Team Performance Review</strong> - Check individual and team metrics</li>
              <li><strong>Task Distribution Analysis</strong> - Ensure balanced workloads</li>
              <li><strong>Communication Check</strong> - Connect with coordinators and team members</li>
              <li><strong>Goal Progress Assessment</strong> - Review branch objectives</li>
              <li><strong>Resource Planning</strong> - Anticipate team needs</li>
            </ul>
          </div>

          <div style="background: #eff6ff; padding: 20px; border-radius: 8px; border-left: 4px solid #3b82f6; margin-bottom: 25px;">
            <h3 style="color: #1e40af; margin-top: 0; font-size: 18px;">Power Tools for Managers</h3>
            <ol style="color: #1e3a8a; line-height: 1.8; font-size: 15px;">
              <li>Use Analytics dashboard for data-driven decisions</li>
              <li>Create and assign tasks across departments</li>
              <li>Monitor team communication patterns</li>
              <li>Track performance trends and bottlenecks</li>
              <li>Schedule team meetings and reviews</li>
            </ol>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.albaselrealestate.ae/analytics" style="background: #f59e0b; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold; font-size: 16px;">
              View Branch Analytics
            </a>
          </div>

          <div style="text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 30px;">
            <p style="color: #cbd5e1; font-size: 14px; margin-bottom: 5px;">Leading with excellence every day</p>
            <p style="color: #cbd5e1; font-size: 12px;">Al Basel Group Leadership • support@albaselrealestate.ae</p>
          </div>
        </div>
      `,
      text: `Hi ${userName}! Lead ${branchName} to success today. Check your analytics and connect with your team: https://app.albaselrealestate.ae/analytics`
    };
  }

  // 4. Coordinator - Team Coordination Tips
  static getCoordinatorTemplate(userName: string, departmentName: string): DailyEmailTemplate {
    return {
      subject: `${userName}, coordinate ${departmentName} like a pro! 🎯`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%); color: white;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin-bottom: 10px; font-size: 28px;">Coordination Excellence! 🎪</h1>
            <p style="color: #ddd6fe; font-size: 16px;">Orchestrating success in ${departmentName}</p>
          </div>
          
          <div style="background: #ffffff; padding: 25px; border-radius: 12px; margin-bottom: 25px; border: 2px solid #e2e8f0;">
            <h2 style="color: #1e293b; margin-top: 0; font-size: 22px;">Hi ${userName}! 🎭</h2>
            <p style="color: #475569; line-height: 1.6; font-size: 16px;">
              As the Coordinator for ${departmentName}, you're the vital link that keeps everything flowing smoothly. 
              Today's coordination focus:
            </p>
          </div>

          <div style="background: #fdf2f8; padding: 20px; border-radius: 8px; border-left: 4px solid #ec4899; margin-bottom: 25px;">
            <h3 style="color: #9f1239; margin-top: 0; font-size: 18px;">Today's Coordination Checklist</h3>
            <ul style="color: #831843; line-height: 1.8; font-size: 15px;">
              <li><strong>Team Synchronization</strong> - Ensure everyone is aligned</li>
              <li><strong>Task Progress Updates</strong> - Follow up on assignments</li>
              <li><strong>Resource Coordination</strong> - Manage team resources</li>
              <li><strong>Communication Flow</strong> - Facilitate team discussions</li>
              <li><strong>Issue Resolution</strong> - Address blockers quickly</li>
            </ul>
          </div>

          <div style="background: #f0fdf4; padding: 20px; border-radius: 8px; border-left: 4px solid #22c55e; margin-bottom: 25px;">
            <h3 style="color: #166534; margin-top: 0; font-size: 18px;">Coordination Best Practices</h3>
            <ol style="color: #14532d; line-height: 1.8; font-size: 15px;">
              <li>Start with a quick team status check</li>
              <li>Prioritize urgent tasks and blockers</li>
              <li>Facilitate cross-team communication</li>
              <li>Update task statuses and deadlines</li>
              <li>Plan tomorrow's coordination activities</li>
            </ol>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.albaselrealestate.ae/tasks" style="background: #ec4899; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold; font-size: 16px;">
              Coordinate Tasks
            </a>
          </div>

          <div style="text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 30px;">
            <p style="color: #cbd5e1; font-size: 14px; margin-bottom: 5px;">Coordination excellence every day</p>
            <p style="color: #cbd5e1; font-size: 12px;">Al Basel Group Coordination • support@albaselrealestate.ae</p>
          </div>
        </div>
      `,
      text: `Hi ${userName}! Coordinate ${departmentName} effectively today. Check tasks and team status: https://app.albaselrealestate.ae/tasks`
    };
  }

  // 5. Admin - Platform Oversight
  static getAdminTemplate(userName: string, organizationName: string): DailyEmailTemplate {
    return {
      subject: `${userName}, your daily admin briefing for ${organizationName} 🛡️`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: linear-gradient(135deg, #dc2626 0%, #991b1b 100%); color: white;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin-bottom: 10px; font-size: 28px;">Admin Command Center 🛡️</h1>
            <p style="color: #fecaca; font-size: 16px;">Your daily oversight of ${organizationName}</p>
          </div>
          
          <div style="background: #ffffff; padding: 25px; border-radius: 12px; margin-bottom: 25px; border: 2px solid #e2e8f0;">
            <h2 style="color: #1e293b; margin-top: 0; font-size: 22px;">Hi ${userName}! ⚡</h2>
            <p style="color: #475569; line-height: 1.6; font-size: 16px;">
              As the Admin of ${organizationName}, you have complete oversight and control. 
              Here's your daily management focus:
            </p>
          </div>

          <div style="background: #fffbeb; padding: 20px; border-radius: 8px; border-left: 4px solid #f59e0b; margin-bottom: 25px;">
            <h3 style="color: #92400e; margin-top: 0; font-size: 18px;">Daily Admin Priorities</h3>
            <ul style="color: #78350f; line-height: 1.8; font-size: 15px;">
              <li><strong>System Health Check</strong> - Monitor platform performance</li>
              <li><strong>User Management</strong> - Review new users and permissions</li>
              <li><strong>Security Overview</strong> - Check access logs and security</li>
              <li><strong>Performance Analytics</strong> - Organization-wide metrics</li>
              <li><strong>Resource Planning</strong> - Capacity and subscription status</li>
            </ul>
          </div>

          <div style="background: #faf5ff; padding: 20px; border-radius: 8px; border-left: 4px solid #a855f7; margin-bottom: 25px;">
            <h3 style="color: #6b21a8; margin-top: 0; font-size: 18px;">Admin Power Features</h3>
            <ol style="color: #581c87; line-height: 1.8; font-size: 15px;">
              <li>Manage all users, roles, and permissions</li>
              <li>Access comprehensive analytics dashboard</li>
              <li>Configure organization settings and policies</li>
              <li>Monitor system performance and usage</li>
              <li>Generate reports and export data</li>
            </ol>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.albaselrealestate.ae/organization" style="background: #f59e0b; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold; font-size: 16px;">
              Admin Dashboard
            </a>
          </div>

          <div style="text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 30px;">
            <p style="color: #cbd5e1; font-size: 14px; margin-bottom: 5px;">Command and control excellence</p>
            <p style="color: #cbd5e1; font-size: 12px;">Al Basel Group Admin • support@albaselrealestate.ae</p>
          </div>
        </div>
      `,
      text: `Hi ${userName}! Your daily admin briefing for ${organizationName}. Monitor and manage: https://app.albaselrealestate.ae/organization`
    };
  }

  // 6. Trial User - Conversion Focus
  static getTrialUserTemplate(userName: string, daysLeft: number): DailyEmailTemplate {
    return {
      subject: `${userName}, ${daysLeft} days left in your Al Basel Group trial! 🚀`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: white;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin-bottom: 10px; font-size: 28px;">Your Trial is Almost Over! ⏰</h1>
            <p style="color: #fed7aa; font-size: 18px; font-weight: bold;">${daysLeft} days remaining</p>
          </div>
          
          <div style="background: #ffffff; padding: 25px; border-radius: 12px; margin-bottom: 25px; border: 2px solid #e2e8f0;">
            <h2 style="color: #1e293b; margin-top: 0; font-size: 22px;">Hi ${userName}! ⚡</h2>
            <p style="color: #475569; line-height: 1.6; font-size: 16px;">
              You've been exploring Al Basel Group's powerful features, and we hope you're loving the productivity boost! 
              Don't let this momentum stop - upgrade now to keep the success going.
            </p>
          </div>

          <div style="background: #fef2f2; padding: 20px; border-radius: 8px; border-left: 4px solid #ef4444; margin-bottom: 25px;">
            <h3 style="color: #991b1b; margin-top: 0; font-size: 18px;">What You'll Keep With Upgrade</h3>
            <ul style="color: #7f1d1d; line-height: 1.8; font-size: 15px;">
              <li><strong>Unlimited Team Members</strong> - Scale without limits</li>
              <li><strong>Advanced Analytics</strong> - Deep performance insights</li>
              <li><strong>Priority Support</strong> - Get help when you need it</li>
              <li><strong>Custom Integrations</strong> - Connect your tools</li>
              <li><strong>Data Security</strong> - Enterprise-grade protection</li>
            </ul>
          </div>

          <div style="background: #f0fdf4; padding: 20px; border-radius: 8px; border-left: 4px solid #10b981; margin-bottom: 25px;">
            <h3 style="color: #166534; margin-top: 0; font-size: 18px;">Special Upgrade Offer</h3>
            <p style="color: #14532d; line-height: 1.8; font-size: 16px;">
              <strong>🎁 Upgrade now and get 20% off your first 3 months!</strong><br>
              Plus, seamless transition - no data loss, no downtime.
            </p>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.albaselrealestate.ae/subscription" style="background: #10b981; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold; font-size: 16px; border: 2px solid #10b981;">
              Upgrade Now - 20% Off!
            </a>
          </div>

          <div style="text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 30px;">
            <p style="color: #cbd5e1; font-size: 14px; margin-bottom: 5px;">Questions about upgrading? We're here to help!</p>
            <p style="color: #cbd5e1; font-size: 12px;">Al Basel Group Sales • sales@albaselrealestate.ae</p>
          </div>
        </div>
      `,
      text: `Hi ${userName}! ${daysLeft} days left in your trial. Upgrade now for 20% off: https://app.albaselrealestate.ae/subscription`
    };
  }

  // Main method to send daily emails
  async sendDailyEmails() {
    console.log('📧 Starting daily email automation at 12:00 PM...');
    
    try {
      // Get all users from all organizations
      const users = await storage.getAllUsers();
      const organizations = await storage.getAllOrganizations();
      
      let emailsSent = 0;
      let emailsFailed = 0;

      for (const user of users) {
        try {
          let template: DailyEmailTemplate | null = null;
          
          // Find user's organization
          const organization = organizations.find(org => org.id === user.organizationId);
          const organizationName = organization?.name || 'Your Organization';
          
          // Determine email template based on user role and status
          if (user.role === 'Admin') {
            // Admin gets platform oversight email
            template = DailyEmailService.getAdminTemplate(user.name, organizationName);
            
          } else if (user.role === 'Branch Manager') {
            // Branch Manager gets leadership tips
            const userBranch = await storage.getUserBranch(user.id);
            const branchName = userBranch?.name || 'Your Branch';
            template = DailyEmailService.getBranchManagerTemplate(user.name, branchName);
            
          } else if (user.role === 'Coordinator') {
            // Coordinator gets coordination tips
            const userDepartment = await storage.getUserDepartment(user.id);
            const departmentName = userDepartment?.name || 'Your Department';
            template = DailyEmailService.getCoordinatorTemplate(user.name, departmentName);
            
          } else if (user.role === 'Employee') {
            // Employee gets welcome/familiarization email
            template = DailyEmailService.getEmployeeWelcomeTemplate(user.name, organizationName);
          }
          
          // Check if organization admin has no team members yet
          if (user.role === 'Admin' && organization) {
            const orgUsers = users.filter(u => u.organizationId === organization.id && u.id !== user.id);
            if (orgUsers.length === 0) {
              // Override with onboarding template for admins with no team
              template = DailyEmailService.getOrganizationOnboardingTemplate(user.name, organizationName);
            }
          }
          
          // Check for trial users
          if (organization?.plan === 'free' && organization.trialEndDate) {
            const trialEndDate = new Date(organization.trialEndDate);
            const today = new Date();
            const daysLeft = Math.ceil((trialEndDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
            
            if (daysLeft > 0 && daysLeft <= 3) {
              // Override with trial conversion email
              template = DailyEmailService.getTrialUserTemplate(user.name, daysLeft);
            }
          }
          
          // Send email if template is determined
          if (template && user.email) {
            await this.sendEmail(user.email, template);
            emailsSent++;
            console.log(`✅ Daily email sent to ${user.email} (${user.role})`);
          }
          
        } catch (userError) {
          console.error(`❌ Failed to send daily email to user ${user.id}:`, userError);
          emailsFailed++;
        }
      }
      
      console.log(`📧 Daily email automation completed: ${emailsSent} sent, ${emailsFailed} failed`);
      return { success: true, emailsSent, emailsFailed };
      
    } catch (error) {
      console.error('❌ Daily email automation failed:', error);
      return { success: false, error: error.message };
    }
  }

  // Helper method to send individual email
  private async sendEmail(to: string, template: DailyEmailTemplate): Promise<boolean> {
    try {
      const emailData = {
        from: 'Al Basel Group Daily <noreply@albaselrealestate.ae>',
        to: to,
        subject: template.subject,
        text: template.text,
        html: template.html,
      };

      await mg.messages.create(domain, emailData);
      return true;
    } catch (error) {
      console.error(`Failed to send email to ${to}:`, error);
      return false;
    }
  }

  // Task Reminder Templates

  // Employee Task Reminder
  static getEmployeeTaskReminderTemplate(userName: string, tasks: any[]): DailyEmailTemplate {
    const taskCount = tasks.length;
    const overdueTasks = tasks.filter(task => new Date(task.dueDate) < new Date());
    const dueTodayTasks = tasks.filter(task => {
      const today = new Date().toDateString();
      return new Date(task.dueDate).toDateString() === today;
    });

    return {
      subject: `${userName}, you have ${taskCount} tasks that need your attention! 📋`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); color: white;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin-bottom: 10px; font-size: 28px;">Task Reminder! ⏰</h1>
            <p style="color: #fecaca; font-size: 16px;">You have ${taskCount} tasks requiring attention</p>
          </div>
          
          <div style="background: #ffffff; padding: 25px; border-radius: 12px; margin-bottom: 25px; border: 2px solid #e2e8f0;">
            <h2 style="color: #1e293b; margin-top: 0; font-size: 22px;">Hi ${userName}! 📝</h2>
            <p style="color: #475569; line-height: 1.6; font-size: 16px;">
              Don't let your tasks pile up! Here's your task summary for today:
            </p>
            ${overdueTasks.length > 0 ? `
            <div style="background: #fef2f2; padding: 15px; border-radius: 8px; margin: 15px 0;">
              <h4 style="color: #991b1b; margin: 0 0 10px 0;">🚨 Overdue Tasks (${overdueTasks.length})</h4>
              ${overdueTasks.slice(0, 3).map(task => `
                <p style="color: #7f1d1d; margin: 5px 0; font-size: 14px;">• ${task.title} (Due: ${new Date(task.dueDate).toLocaleDateString()})</p>
              `).join('')}
              ${overdueTasks.length > 3 ? `<p style="color: #991b1b; font-size: 12px;">... and ${overdueTasks.length - 3} more</p>` : ''}
            </div>
            ` : ''}
            ${dueTodayTasks.length > 0 ? `
            <div style="background: #fffbeb; padding: 15px; border-radius: 8px; margin: 15px 0;">
              <h4 style="color: #92400e; margin: 0 0 10px 0;">📅 Due Today (${dueTodayTasks.length})</h4>
              ${dueTodayTasks.slice(0, 3).map(task => `
                <p style="color: #78350f; margin: 5px 0; font-size: 14px;">• ${task.title}</p>
              `).join('')}
            </div>
            ` : ''}
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.albaselrealestate.ae/tasks" style="background: #f59e0b; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold; font-size: 16px;">
              View All Tasks
            </a>
          </div>

          <div style="text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 30px;">
            <p style="color: #cbd5e1; font-size: 14px;">Stay productive with Al Basel Group</p>
          </div>
        </div>
      `,
      text: `Hi ${userName}! You have ${taskCount} tasks requiring attention. ${overdueTasks.length > 0 ? `${overdueTasks.length} are overdue. ` : ''}View your tasks: https://app.albaselrealestate.ae/tasks`
    };
  }

  // Manager/Coordinator Task Approval Reminder
  static getManagerApprovalReminderTemplate(userName: string, pendingTasks: any[], userRole: string): DailyEmailTemplate {
    const taskCount = pendingTasks.length;
    
    return {
      subject: `${userName}, ${taskCount} tasks need your review and approval! 👑`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%); color: white;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin-bottom: 10px; font-size: 28px;">Tasks Awaiting Your Review! 👑</h1>
            <p style="color: #ddd6fe; font-size: 16px;">${taskCount} completed tasks need approval</p>
          </div>
          
          <div style="background: #ffffff; padding: 25px; border-radius: 12px; margin-bottom: 25px; border: 2px solid #e2e8f0;">
            <h2 style="color: #1e293b; margin-top: 0; font-size: 22px;">Hi ${userName}! 📋</h2>
            <p style="color: #475569; line-height: 1.6; font-size: 16px;">
              As a ${userRole}, your team is waiting for your feedback. These completed tasks need your review and rating:
            </p>
            <div style="background: #faf5ff; padding: 15px; border-radius: 8px; margin: 15px 0;">
              <h4 style="color: #6b21a8; margin: 0 0 15px 0;">📝 Pending Reviews (${taskCount})</h4>
              ${pendingTasks.slice(0, 5).map(task => `
                <div style="background: #ffffff; padding: 10px; border-radius: 6px; margin: 8px 0; border: 1px solid #e2e8f0;">
                  <p style="color: #1e293b; margin: 0; font-weight: bold; font-size: 14px;">${task.title}</p>
                  <p style="color: #64748b; margin: 5px 0 0 0; font-size: 12px;">Completed by: ${task.assigneeName} • ${task.completedDate ? new Date(task.completedDate).toLocaleDateString() : 'Recently'}</p>
                </div>
              `).join('')}
              ${taskCount > 5 ? `<p style="color: #6b21a8; font-size: 12px; margin-top: 10px;">... and ${taskCount - 5} more tasks waiting</p>` : ''}
            </div>
          </div>

          <div style="background: #f0fdf4; padding: 20px; border-radius: 8px; border-left: 4px solid #22c55e; margin-bottom: 25px;">
            <h3 style="color: #166534; margin-top: 0; font-size: 18px;">Why Your Review Matters</h3>
            <ul style="color: #14532d; line-height: 1.8; font-size: 15px;">
              <li>Provides valuable feedback to team members</li>
              <li>Ensures quality standards are maintained</li>
              <li>Helps track team performance accurately</li>
              <li>Motivates employees with recognition</li>
            </ul>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.albaselrealestate.ae/tasks" style="background: #22c55e; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold; font-size: 16px;">
              Review Tasks Now
            </a>
          </div>

          <div style="text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 30px;">
            <p style="color: #cbd5e1; font-size: 14px;">Your team depends on your leadership</p>
          </div>
        </div>
      `,
      text: `Hi ${userName}! You have ${taskCount} completed tasks waiting for your review and approval. Your team is counting on your feedback: https://app.albaselrealestate.ae/tasks`
    };
  }

  // Admin Oversight Reminder
  static getAdminOversightReminderTemplate(userName: string, stats: any): DailyEmailTemplate {
    return {
      subject: `${userName}, your daily admin oversight report 📊`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: linear-gradient(135deg, #1f2937 0%, #111827 100%); color: white;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin-bottom: 10px; font-size: 28px;">Daily Admin Report 📊</h1>
            <p style="color: #d1d5db; font-size: 16px;">Your organization oversight summary</p>
          </div>
          
          <div style="background: #ffffff; padding: 25px; border-radius: 12px; margin-bottom: 25px; border: 2px solid #e2e8f0;">
            <h2 style="color: #1e293b; margin-top: 0; font-size: 22px;">Hi ${userName}! ⚡</h2>
            <p style="color: #475569; line-height: 1.6; font-size: 16px;">
              Here's what needs your administrative attention today:
            </p>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 25px;">
            <div style="background: #fef2f2; padding: 15px; border-radius: 8px; text-align: center;">
              <h3 style="color: #991b1b; margin: 0; font-size: 24px;">${stats.pendingApprovals || 0}</h3>
              <p style="color: #7f1d1d; margin: 5px 0 0 0; font-size: 12px;">Pending Approvals</p>
            </div>
            <div style="background: #fffbeb; padding: 15px; border-radius: 8px; text-align: center;">
              <h3 style="color: #92400e; margin: 0; font-size: 24px;">${stats.overdueTasks || 0}</h3>
              <p style="color: #78350f; margin: 5px 0 0 0; font-size: 12px;">Overdue Tasks</p>
            </div>
            <div style="background: #f0fdf4; padding: 15px; border-radius: 8px; text-align: center;">
              <h3 style="color: #166534; margin: 0; font-size: 24px;">${stats.activeUsers || 0}</h3>
              <p style="color: #14532d; margin: 5px 0 0 0; font-size: 12px;">Active Users</p>
            </div>
            <div style="background: #eff6ff; padding: 15px; border-radius: 8px; text-align: center;">
              <h3 style="color: #1e40af; margin: 0; font-size: 24px;">${stats.completedToday || 0}</h3>
              <p style="color: #1e3a8a; margin: 5px 0 0 0; font-size: 12px;">Completed Today</p>
            </div>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.albaselrealestate.ae/analytics" style="background: #3b82f6; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold; font-size: 16px;">
              View Full Analytics
            </a>
          </div>

          <div style="text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 30px;">
            <p style="color: #cbd5e1; font-size: 14px;">Data-driven leadership with Al Basel Group</p>
          </div>
        </div>
      `,
      text: `Hi ${userName}! Daily admin report: ${stats.pendingApprovals || 0} pending approvals, ${stats.overdueTasks || 0} overdue tasks. View analytics: https://app.albaselrealestate.ae/analytics`
    };
  }

  // Enhanced daily emails with task reminders
  async sendDailyEmailsWithTaskReminders() {
    console.log('📧 Starting enhanced daily email automation with task reminders at 12:00 PM...');
    
    try {
      const users = await storage.getAllUsers();
      const organizations = await storage.getAllOrganizations();
      const allTasks = await storage.getAllTasks();
      
      let emailsSent = 0;
      let emailsFailed = 0;

      for (const user of users) {
        try {
          let template: DailyEmailTemplate | null = null;
          
          const organization = organizations.find(org => org.id === user.organizationId);
          const organizationName = organization?.name || 'Your Organization';
          
          // Get user's tasks
          const userTasks = allTasks.filter(task => task.assigneeId === user.id);
          const pendingUserTasks = userTasks.filter(task => task.status !== 'completed');
          
          // Get tasks pending approval for managers
          const pendingApprovalTasks = allTasks.filter(task => 
            task.status === 'completed' && !task.rating && (
              (user.role === 'Branch Manager' && task.branchId === user.branchId) ||
              (user.role === 'Coordinator' && task.departmentId === user.departmentId) ||
              (user.role === 'Admin' && task.organizationId === user.organizationId)
            )
          );

          // Determine email template based on priorities
          if (pendingUserTasks.length > 0 && user.role === 'Employee') {
            // Employee has pending tasks - send task reminder
            template = DailyEmailService.getEmployeeTaskReminderTemplate(user.name, pendingUserTasks);
            
          } else if (pendingApprovalTasks.length > 0 && ['Branch Manager', 'Coordinator', 'Admin'].includes(user.role)) {
            // Manager has tasks to approve - send approval reminder
            template = DailyEmailService.getManagerApprovalReminderTemplate(user.name, pendingApprovalTasks, user.role);
            
          } else if (user.role === 'Admin') {
            // Admin gets oversight summary
            const adminStats = {
              pendingApprovals: allTasks.filter(t => t.status === 'completed' && !t.rating && t.organizationId === user.organizationId).length,
              overdueTasks: allTasks.filter(t => t.organizationId === user.organizationId && new Date(t.dueDate) < new Date() && t.status !== 'completed').length,
              activeUsers: users.filter(u => u.organizationId === user.organizationId && u.isActive).length,
              completedToday: allTasks.filter(t => t.organizationId === user.organizationId && t.status === 'completed' && new Date(t.completedAt).toDateString() === new Date().toDateString()).length
            };
            template = DailyEmailService.getAdminOversightReminderTemplate(user.name, adminStats);
            
          } else {
            // Fall back to regular role-based emails
            if (user.role === 'Branch Manager') {
              const userBranch = await storage.getUserBranch(user.id);
              const branchName = userBranch?.name || 'Your Branch';
              template = DailyEmailService.getBranchManagerTemplate(user.name, branchName);
              
            } else if (user.role === 'Coordinator') {
              const userDepartment = await storage.getUserDepartment(user.id);
              const departmentName = userDepartment?.name || 'Your Department';
              template = DailyEmailService.getCoordinatorTemplate(user.name, departmentName);
              
            } else if (user.role === 'Employee') {
              template = DailyEmailService.getEmployeeWelcomeTemplate(user.name, organizationName);
            }
          }
          
          // Check for trial users (override other templates)
          if (organization?.plan === 'free' && organization.trialEndDate) {
            const trialEndDate = new Date(organization.trialEndDate);
            const today = new Date();
            const daysLeft = Math.ceil((trialEndDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
            
            if (daysLeft > 0 && daysLeft <= 3) {
              template = DailyEmailService.getTrialUserTemplate(user.name, daysLeft);
            }
          }
          
          // Check for organization admin with no team members
          if (user.role === 'Admin' && organization) {
            const orgUsers = users.filter(u => u.organizationId === organization.id && u.id !== user.id);
            if (orgUsers.length === 0) {
              template = DailyEmailService.getOrganizationOnboardingTemplate(user.name, organizationName);
            }
          }
          
          // Send email if template is determined
          if (template && user.email) {
            await this.sendEmail(user.email, template);
            emailsSent++;
            console.log(`✅ Daily email sent to ${user.email} (${user.role})`);
          }
          
        } catch (userError) {
          console.error(`❌ Failed to send daily email to user ${user.id}:`, userError);
          emailsFailed++;
        }
      }
      
      console.log(`📧 Enhanced daily email automation completed: ${emailsSent} sent, ${emailsFailed} failed`);
      return { success: true, emailsSent, emailsFailed };
      
    } catch (error) {
      console.error('❌ Enhanced daily email automation failed:', error);
      return { success: false, error: error.message };
    }
  }

  // Override the main method to use enhanced version
  async sendDailyEmails() {
    return await this.sendDailyEmailsWithTaskReminders();
  }

  // Manual trigger for testing
  async triggerDailyEmails() {
    console.log('🔧 Manually triggering daily emails...');
    return await this.sendDailyEmails();
  }
}

export const dailyEmailService = new DailyEmailService();