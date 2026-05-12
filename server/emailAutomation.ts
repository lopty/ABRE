import formData from 'form-data';
import Mailgun from 'mailgun.js';

const mailgun = new Mailgun(formData);

const MAILGUN_CONFIGURED = !!(process.env.MAILGUN_API_KEY && process.env.MAILGUN_DOMAIN);

const mg = MAILGUN_CONFIGURED ? mailgun.client({
  username: 'api',
  key: process.env.MAILGUN_API_KEY!,
}) : null;

const domain = process.env.MAILGUN_DOMAIN || '';

export interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export interface DeveloperActivity {
  id: string;
  email: string;
  name: string;
  registrationDate: string;
  lastLogin?: string;
  lastApiCall?: string;
  lastDownload?: string;
  downloadCount: number;
  apiCallCount: number;
  emailVerified: boolean;
  isActive: boolean;
}

export class EmailAutomationService {
  // Welcome email for new developers
  static getWelcomeTemplate(developerName: string): EmailTemplate {
    return {
      subject: 'Welcome to Al Basel Real Estate Brokers!',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #2563eb; margin-bottom: 10px;">Welcome to Al Basel Real Estate Brokers!</h1>
            <p style="color: #666; font-size: 16px;">Your gateway to powerful productivity APIs</p>
          </div>
          
          <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #1e293b; margin-top: 0;">Hi ${developerName}! 👋</h2>
            <p style="color: #475569; line-height: 1.6;">
              Thank you for joining our developer community! You now have access to our comprehensive suite of APIs for:
            </p>
            <ul style="color: #475569; line-height: 1.8;">
              <li><strong>Task Management</strong> - Create, assign, and track tasks</li>
              <li><strong>Team Collaboration</strong> - Messaging and communication tools</li>
              <li><strong>Analytics & Performance</strong> - Get insights on productivity metrics</li>
              <li><strong>Gamification</strong> - Engage users with challenges and points</li>
              <li><strong>Organization Management</strong> - Manage branches, departments, and users</li>
            </ul>
          </div>

          <div style="background: #dbeafe; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h3 style="color: #1e40af; margin-top: 0;">Quick Start Guide</h3>
            <ol style="color: #1e40af; line-height: 1.8;">
              <li>Verify your email address (if not already done)</li>
              <li>Download our JavaScript or Python SDK</li>
              <li>Check out our comprehensive API documentation</li>
              <li>Start building amazing productivity applications!</li>
            </ol>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.teamitsuite.com/developers" style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">
              Explore API Documentation
            </a>
          </div>

          <p style="color: #64748b; font-size: 14px; text-align: center;">
            Need help? Reply to this email or contact our developer relations team.
          </p>
        </div>
      `,
      text: `Welcome to Al Basel Real Estate Brokers!

Hi ${developerName}!

Thank you for joining our developer community! You now have access to our comprehensive suite of APIs for task management, team collaboration, analytics, gamification, and organization management.

Quick Start:
1. Verify your email address
2. Download our SDK (JavaScript or Python)
3. Check out our API documentation
4. Start building!

Visit: https://app.teamitsuite.com/developers

Need help? Reply to this email anytime.

Best regards,
Al Basel Real Estate Brokers`
    };
  }

  // Welcome email for organization administrators
  static getOrganizationAdminWelcomeTemplate(adminName: string, organizationName: string): EmailTemplate {
    return {
      subject: `Welcome - ${organizationName}!`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #2563eb;">Welcome!</h1>
          <p>Welcome ${adminName}!</p>
          <p>Your organization <strong>${organizationName}</strong> has been successfully set up.</p>
          
          <p>To get you started, you can structure your organization by adding branches and departments under each branch. Go to the <strong>Organization</strong> tab in your dashboard and create your company branches (different locations, divisions, or main operational units). Under each branch, add departments that reflect your team structure and set up any department hierarchies as needed (marketing, sales, development, HR, etc.).</p>
          
          <p>Then to add and assign users, navigate to the <strong>Users</strong> section where you can add team members individually by email or import multiple users from a CSV file. Assign each user to their appropriate branch and department, set user roles (Coordinators, Branch Managers, or Team Members), and send invitations to your team members to join the platform.</p>
          
          <p>To assign tasks, go to the <strong>Tasks</strong> section and create your first project or task categories. Add individual tasks with detailed descriptions, deadlines, and priority levels. Assign tasks to specific team members or entire departments and track progress through the platform.</p>
          
          <p>Start small with one branch and department, add a few team members, and create some initial tasks. You can always expand and refine your structure as you get comfortable with the platform.</p>
          
          <a href="https://app.teamitsuite.com/dashboard" style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">Access Dashboard</a>
        </div>
      `,
      text: `Welcome!

Hello ${adminName}!

Your organization ${organizationName} has been successfully set up.

To get you started, you can structure your organization by adding branches and departments under each branch. Go to the Organization tab in your dashboard and:
- Create your company branches (different locations, divisions, or main operational units)
- Under each branch, add departments that reflect your team structure
- Set up any department hierarchies as needed (marketing, sales, development, HR, etc.)

Then to add and assign users, navigate to the Users section where you can:
- Add team members individually by email or import multiple users from a CSV file
- Assign each user to their appropriate branch and department
- Set user roles: Coordinators, Branch Managers, or Team Members
- Send invitations to your team members to join the platform

To assign tasks, go to the Tasks section and:
- Create your first project or task categories
- Add individual tasks with detailed descriptions, deadlines, and priority levels
- Assign tasks to specific team members or entire departments
- Track progress and communicate with your team through the platform

Start small with one branch and department, add a few team members, and create some initial tasks. You can always expand and refine your structure as you get comfortable with the platform.

Access your dashboard: https://app.teamitsuite.com/dashboard

Best regards,
Al Basel Real Estate Brokers`
    };
  }

  // Email verification reminder
  static getVerificationReminderTemplate(developerName: string): EmailTemplate {
    return {
      subject: 'Please Verify Your Email - Al Basel Real Estate Brokers',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #dc2626; margin-bottom: 10px;">Email Verification Required</h1>
          </div>
          
          <div style="background: #fef2f2; border: 1px solid #fecaca; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #991b1b; margin-top: 0;">Hi ${developerName},</h2>
            <p style="color: #7f1d1d; line-height: 1.6;">
              We noticed that your email address hasn't been verified yet. To ensure you receive important updates about our API platform and maintain full access to your developer account, please verify your email address.
            </p>
          </div>

          <div style="background: #f0f9ff; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h3 style="color: #0369a1; margin-top: 0;">Why Verify Your Email?</h3>
            <ul style="color: #0c4a6e; line-height: 1.8;">
              <li>Receive important API updates and announcements</li>
              <li>Get notified about new features and improvements</li>
              <li>Ensure account security and recovery options</li>
              <li>Access premium developer resources and support</li>
            </ul>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.teamitsuite.com/verify-email" style="background: #dc2626; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">
              Verify Email Address
            </a>
          </div>

          <p style="color: #64748b; font-size: 14px; text-align: center;">
            This verification helps us maintain a high-quality developer community.
          </p>
        </div>
      `,
      text: `Email Verification Required - Al Basel Real Estate Brokers

Hi ${developerName},

We noticed that your email address hasn't been verified yet. Please verify your email to:

- Receive important API updates
- Get notified about new features
- Ensure account security
- Access premium developer resources

Verify now: https://app.teamitsuite.com/verify-email

Best regards,
Al Basel Real Estate Brokers`
    };
  }

  // Inactive developer re-engagement
  static getReEngagementTemplate(developerName: string, daysSinceLastActivity: number): EmailTemplate {
    return {
      subject: 'We Miss You! New API Features Await - Al Basel Real Estate Brokers',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #7c3aed; margin-bottom: 10px;">We Miss You! 💜</h1>
            <p style="color: #666; font-size: 16px;">New features and improvements are waiting for you</p>
          </div>
          
          <div style="background: #faf5ff; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #6b21a8; margin-top: 0;">Hi ${developerName},</h2>
            <p style="color: #7c2d92; line-height: 1.6;">
              It's been ${daysSinceLastActivity} days since we last saw you on Al Basel Real Estate Brokers. We've been busy adding new features and improvements that we think you'll love!
            </p>
          </div>

          <div style="background: #ecfdf5; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h3 style="color: #059669; margin-top: 0;">What's New Since You Left:</h3>
            <ul style="color: #047857; line-height: 1.8;">
              <li><strong>Enhanced Analytics APIs</strong> - New performance metrics and insights</li>
              <li><strong>Real-time Messaging</strong> - WebSocket support for instant communication</li>
              <li><strong>Advanced Gamification</strong> - New challenge types and reward systems</li>
              <li><strong>Smart Suggestions API</strong> - AI-powered productivity insights</li>
              <li><strong>Improved Documentation</strong> - Better examples and SDK updates</li>
            </ul>
          </div>

          <div style="background: #fef3c7; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h3 style="color: #d97706; margin-top: 0;">🎁 Welcome Back Bonus</h3>
            <p style="color: #92400e; line-height: 1.6;">
              Come back this week and get access to our premium API features for FREE for the next 30 days!
            </p>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.teamitsuite.com/developers" style="background: #7c3aed; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">
              Explore New Features
            </a>
          </div>

          <p style="color: #64748b; font-size: 14px; text-align: center;">
            We'd love to hear about what you're building! Reply and tell us about your projects.
          </p>
        </div>
      `,
      text: `We Miss You! New API Features Await - Al Basel Real Estate Brokers

Hi ${developerName},

It's been ${daysSinceLastActivity} days since your last visit. Here's what's new:

New Features:
- Enhanced Analytics APIs
- Real-time Messaging with WebSocket support
- Advanced Gamification features
- Smart Suggestions API
- Improved Documentation

Welcome Back Bonus: Get premium API features FREE for 30 days!

Explore now: https://app.teamitsuite.com/developers

We'd love to hear about your projects! Reply anytime.

Best regards,
Al Basel Real Estate Brokers`
    };
  }

  // High-activity developer appreciation
  static getAppreciationTemplate(developerName: string, apiCallCount: number, downloadCount: number): EmailTemplate {
    return {
      subject: 'Thank You for Being an Amazing Developer! 🌟',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #059669; margin-bottom: 10px;">You're Amazing! 🌟</h1>
            <p style="color: #666; font-size: 16px;">Thank you for being such an active developer</p>
          </div>
          
          <div style="background: #ecfdf5; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #047857; margin-top: 0;">Hi ${developerName},</h2>
            <p style="color: #065f46; line-height: 1.6;">
              We wanted to take a moment to thank you for being such an active and engaged member of our developer community!
            </p>
          </div>

          <div style="background: #dbeafe; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h3 style="color: #1e40af; margin-top: 0;">Your Impressive Stats:</h3>
            <div style="display: flex; justify-content: space-around; text-align: center; margin: 20px 0;">
              <div>
                <div style="font-size: 28px; font-weight: bold; color: #1e40af;">${apiCallCount}</div>
                <div style="color: #3730a3; font-size: 14px;">API Calls</div>
              </div>
              <div>
                <div style="font-size: 28px; font-weight: bold; color: #1e40af;">${downloadCount}</div>
                <div style="color: #3730a3; font-size: 14px;">SDK Downloads</div>
              </div>
            </div>
          </div>

          <div style="background: #fef3c7; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h3 style="color: #d97706; margin-top: 0;">🎁 Exclusive Benefits</h3>
            <p style="color: #92400e; line-height: 1.6;">
              As one of our most active developers, you're invited to:
            </p>
            <ul style="color: #92400e; line-height: 1.8;">
              <li>Early access to new API features and beta releases</li>
              <li>Direct line to our engineering team for feedback</li>
              <li>Potential partnership opportunities</li>
              <li>Featured showcase of your applications</li>
            </ul>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.teamitsuite.com/developer-program" style="background: #059669; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">
              Join VIP Developer Program
            </a>
          </div>

          <p style="color: #64748b; font-size: 14px; text-align: center;">
            Keep building amazing things! We're excited to see what you create next.
          </p>
        </div>
      `,
      text: `Thank You for Being an Amazing Developer! 🌟

Hi ${developerName},

Thank you for being such an active member of our developer community!

Your Stats:
- API Calls: ${apiCallCount}
- SDK Downloads: ${downloadCount}

VIP Benefits Available:
- Early access to new features
- Direct engineering team access
- Partnership opportunities
- App showcase opportunities

Join VIP Program: https://app.teamitsuite.com/developer-program

Keep building amazing things!

Best regards,
Al Basel Real Estate Brokers`
    };
  }

  // New feature announcement
  static getFeatureAnnouncementTemplate(developerName: string, featureName: string, featureDescription: string): EmailTemplate {
    return {
      subject: `🚀 New Feature: ${featureName} - Al Basel Real Estate Brokers`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #2563eb; margin-bottom: 10px;">🚀 New Feature Launch!</h1>
            <h2 style="color: #1e40af; margin-top: 0;">${featureName}</h2>
          </div>
          
          <div style="background: #f0f9ff; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #1e40af; margin-top: 0;">Hi ${developerName},</h2>
            <p style="color: #1e3a8a; line-height: 1.6;">
              We're excited to announce a powerful new feature that will enhance your development experience:
            </p>
            <p style="color: #1e3a8a; line-height: 1.6; font-weight: bold;">
              ${featureDescription}
            </p>
          </div>

          <div style="background: #ecfdf5; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h3 style="color: #059669; margin-top: 0;">What This Means for You:</h3>
            <ul style="color: #047857; line-height: 1.8;">
              <li>Enhanced application capabilities</li>
              <li>Better user experience in your apps</li>
              <li>More comprehensive data insights</li>
              <li>Improved development efficiency</li>
            </ul>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.teamitsuite.com/developers/docs" style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">
              View Documentation
            </a>
          </div>

          <p style="color: #64748b; font-size: 14px; text-align: center;">
            Have questions? Our developer support team is here to help!
          </p>
        </div>
      `,
      text: `🚀 New Feature: ${featureName} - Al Basel Real Estate Brokers

Hi ${developerName},

We're excited to announce: ${featureName}

${featureDescription}

Benefits:
- Enhanced application capabilities
- Better user experience
- More comprehensive insights
- Improved development efficiency

Documentation: https://app.teamitsuite.com/developers/docs

Questions? Contact our support team!

Best regards,
Al Basel Real Estate Brokers`
    };
  }

  // Send email using Mailgun
  static async sendEmail(to: string, template: EmailTemplate): Promise<boolean> {
    try {
      const emailData = {
        from: 'Al Basel Real Estate Brokers <developers@teamitsuite.com>',
        to: to,
        subject: template.subject,
        text: template.text,
        html: template.html,
      };

      await mg.messages.create(domain, emailData);
      console.log(`Email sent successfully to ${to}: ${template.subject}`);
      return true;
    } catch (error) {
      console.error(`Failed to send email to ${to}:`, error);
      return false;
    }
  }

  // Automated email campaigns based on developer activity
  static async runAutomatedCampaigns(developers: DeveloperActivity[]): Promise<void> {
    const now = new Date();
    
    for (const developer of developers) {
      try {
        const registrationDate = new Date(developer.registrationDate);
        const daysSinceRegistration = Math.floor((now.getTime() - registrationDate.getTime()) / (1000 * 60 * 60 * 24));
        
        // Welcome email for new developers (registered in last 24 hours)
        if (daysSinceRegistration <= 1 && developer.emailVerified) {
          const template = this.getWelcomeTemplate(developer.name);
          await this.sendEmail(developer.email, template);
          continue;
        }

        // Email verification reminder (registered 3+ days ago, not verified)
        if (daysSinceRegistration >= 3 && !developer.emailVerified) {
          const template = this.getVerificationReminderTemplate(developer.name);
          await this.sendEmail(developer.email, template);
          continue;
        }

        // Re-engagement for inactive developers
        if (developer.lastApiCall) {
          const lastActivity = new Date(developer.lastApiCall);
          const daysSinceLastActivity = Math.floor((now.getTime() - lastActivity.getTime()) / (1000 * 60 * 60 * 24));
          
          if (daysSinceLastActivity >= 30 && daysSinceLastActivity <= 35) {
            const template = this.getReEngagementTemplate(developer.name, daysSinceLastActivity);
            await this.sendEmail(developer.email, template);
            continue;
          }
        }

        // Appreciation for high-activity developers
        if (developer.apiCallCount >= 100 && developer.downloadCount >= 10) {
          // Send appreciation email (could be monthly)
          const template = this.getAppreciationTemplate(developer.name, developer.apiCallCount, developer.downloadCount);
          await this.sendEmail(developer.email, template);
        }

      } catch (error) {
        console.error(`Error processing automated email for ${developer.email}:`, error);
      }
    }
  }

  // Send feature announcements to all active developers
  static async sendFeatureAnnouncement(
    developers: DeveloperActivity[], 
    featureName: string, 
    featureDescription: string
  ): Promise<void> {
    const activeDevelopers = developers.filter(dev => dev.isActive && dev.emailVerified);
    
    for (const developer of activeDevelopers) {
      try {
        const template = this.getFeatureAnnouncementTemplate(developer.name, featureName, featureDescription);
        await this.sendEmail(developer.email, template);
        
        // Add delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error) {
        console.error(`Error sending feature announcement to ${developer.email}:`, error);
      }
    }
  }

  // Send organization admin welcome email
  static async sendOrganizationAdminWelcome(adminEmail: string, adminName: string, organizationName: string): Promise<boolean> {
    try {
      const template = this.getOrganizationAdminWelcomeTemplate(adminName, organizationName);
      return await this.sendEmail(adminEmail, template);
    } catch (error) {
      console.error(`Failed to send organization admin welcome email to ${adminEmail}:`, error);
      return false;
    }
  }

  // Send employee welcome email
  static async sendEmployeeWelcome(employeeEmail: string, employeeName: string, organizationName: string, role: string): Promise<boolean> {
    try {
      const template = this.getEmployeeWelcomeTemplate(employeeName, organizationName, role);
      return await this.sendEmail(employeeEmail, template);
    } catch (error) {
      console.error(`Failed to send employee welcome email to ${employeeEmail}:`, error);
      return false;
    }
  }

  // Employee welcome template
  static getEmployeeWelcomeTemplate(employeeName: string, organizationName: string, role: string): EmailTemplate {
    const roleText = role === 'Intern' ? 'intern' : 'team member';
    const welcomeMessage = role === 'Intern' 
      ? 'Welcome to your internship journey with us! This is an exciting opportunity to learn, grow, and contribute to meaningful projects.'
      : 'Welcome to the team! We\'re excited to have you on board and look forward to your contributions.';

    return {
      subject: `Welcome to ${organizationName} - Your ${role} Journey Begins!`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #2563eb; margin-bottom: 10px;">Welcome to ${organizationName}!</h1>
            <p style="color: #666; font-size: 16px;">Your ${roleText} account is now active</p>
          </div>
          
          <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #1e293b; margin-top: 0;">Hi ${employeeName}! 👋</h2>
            <p style="color: #475569; line-height: 1.6;">
              ${welcomeMessage}
            </p>
          </div>

          <div style="background: #dbeafe; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h3 style="color: #1e40af; margin-top: 0;">Getting Started</h3>
            <ul style="color: #1e40af; line-height: 1.8;">
              <li>Check your dashboard for assigned tasks and upcoming deadlines</li>
              <li>Explore the team communication tools and connect with colleagues</li>
              <li>Review your performance metrics and track your progress</li>
              <li>Participate in team challenges and earn rewards</li>
              ${role === 'Intern' ? '<li>Complete your learning objectives and track your development</li>' : '<li>Set up your profile and customize your workspace</li>'}
            </ul>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.teamitsuite.com/dashboard" style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">
              Access Your Dashboard
            </a>
          </div>

          <p style="color: #64748b; font-size: 14px; text-align: center;">
            Need help getting started? Contact your manager or reply to this email.
          </p>
        </div>
      `,
      text: `Welcome to ${organizationName}!

Hi ${employeeName}!

${welcomeMessage}

Getting Started:
- Check your dashboard for assigned tasks and upcoming deadlines
- Explore team communication tools and connect with colleagues  
- Review your performance metrics and track your progress
- Participate in team challenges and earn rewards
${role === 'Intern' ? '- Complete your learning objectives and track your development' : '- Set up your profile and customize your workspace'}

Access your dashboard: https://app.teamitsuite.com/dashboard

Need help? Contact your manager or reply to this email.

Best regards,
${organizationName} Team`
    };
  }
}