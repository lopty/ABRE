import FormData from 'form-data';
import Mailgun from 'mailgun.js';
import { sendEmail } from './mailgun.js';

// Initialize Mailgun
const mailgun = new Mailgun(FormData);

// Function to get Mailgun client with fresh credentials (called each time)
function getMailgunClient() {
  if (!process.env.MAILGUN_API_KEY) {
    throw new Error('MAILGUN_API_KEY environment variable is not set');
  }
  
  return mailgun.client({
    username: 'api',
    key: process.env.MAILGUN_API_KEY,
  });
}

// Get domain fresh each time to ensure latest env vars
function getDomain() {
  return process.env.MAILGUN_DOMAIN || 'albaselrealestate.ae';
}

// Get production platform URL - app subdomain for authenticated features
function getPlatformUrl() {
  return process.env.PLATFORM_URL || 'https://app.albaselrealestate.ae';
}

export interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export interface EmailCampaign {
  id: string;
  name: string;
  subject: string;
  htmlContent: string;
  textContent: string;
  senderIdentity: string;
  targetGroups: string[];
  filters: {
    roles?: string[];
    departments?: string[];
    branches?: string[];
    dateRange?: {
      from: Date;
      to: Date;
    };
    status?: string;
    isActive?: boolean;
  };
  scheduledDate?: Date;
  status: 'draft' | 'scheduled' | 'sent' | 'failed';
  createdAt: Date;
  sentCount: number;
  failedCount: number;
}

export class EmailCampaignService {
  // Sender identities for different email types
  private static getSenderIdentity(type: string): string {
    const domain = getDomain();
    const senders = {
      'support': `Al Basel Real Estate Brokers <support@${domain}>`,
      'survey': `Al Basel Real Estate Brokers <survey@${domain}>`,
      'marketing': `Al Basel Real Estate Brokers <marketing@${domain}>`,
      'newsletter': `Al Basel Real Estate Brokers <newsletter@${domain}>`,
      'welcome': `Al Basel Real Estate Brokers <welcome@${domain}>`,
      'security': `Al Basel Real Estate Brokers <security@${domain}>`,
      'billing': `Al Basel Real Estate Brokers <billing@${domain}>`,
      'updates': `Al Basel Real Estate Brokers <updates@${domain}>`,
      'developer': `Al Basel Real Estate Brokers <developers@${domain}>`,
      'admin': `Al Basel Real Estate Brokers <admin@${domain}>`,
      'default': `Al Basel Real Estate Brokers <noreply@${domain}>`
    };
    return senders[type as keyof typeof senders] || senders.default;
  }

  // Templates for different user roles
  static getWelcomeTemplate(userType: string, userName: string, organizationName?: string): EmailTemplate {
    const templates = {
      'developer': {
        subject: 'Welcome to Al Basel Real Estate Brokers!',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #2563eb; margin-bottom: 10px;">Welcome to Al Basel Real Estate Brokers!</h1>
              <p style="color: #666; font-size: 16px;">Your gateway to powerful productivity APIs</p>
            </div>
            
            <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
              <h2 style="color: #1e293b; margin-top: 0;">Hi {{userName}}! 👋</h2>
              <p style="color: #475569; line-height: 1.6;">
                Thank you for joining our developer community! You now have access to our comprehensive suite of APIs.
              </p>
              <div style="margin: 20px 0;">
                <a href="${getPlatformUrl()}/developers" style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
                  Get Started
                </a>
              </div>
            </div>
          </div>
        `,
        text: `Welcome to Al Basel Real Estate Brokers!\n\nHi {{userName}}!\n\nThank you for joining our developer community! You now have access to our comprehensive suite of APIs.\n\nGet started at: ${getPlatformUrl()}/developers\n\nBest regards,\nAl Basel Real Estate Brokers`
      },
      'organization_admin': {
        subject: `Welcome to ${organizationName}!`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #2563eb; margin-bottom: 10px;">Welcome!</h1>
              <p style="color: #666; font-size: 16px;">Enterprise Task Management & Collaboration Platform</p>
            </div>
            
            <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
              <h2 style="color: #1e293b; margin-top: 0;">Welcome {{userName}}!</h2>
              <p style="color: #475569; line-height: 1.6;">
                Your organization <strong>${organizationName}</strong> has been successfully set up on Al Basel Real Estate Brokers. 
                As an administrator, you can now manage your team, create tasks, and track performance.
              </p>
              <div style="margin: 20px 0;">
                <a href="${getPlatformUrl()}/dashboard" style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
                  Access Dashboard
                </a>
              </div>
            </div>
          </div>
        `,
        text: `Welcome!\n\nWelcome {{userName}}!\n\nYour organization ${organizationName} has been successfully set up on Al Basel Real Estate Brokers. As an administrator, you can now manage your team, create tasks, and track performance.\n\nAccess your dashboard at: ${getPlatformUrl()}/dashboard\n\nBest regards,\nAl Basel Real Estate Brokers`
      },
      'employee': {
        subject: `Welcome to ${organizationName}!`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #2563eb; margin-bottom: 10px;">Welcome to ${organizationName}!</h1>
              <p style="color: #666; font-size: 16px;">You're now part of the team</p>
            </div>
            
            <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
              <h2 style="color: #1e293b; margin-top: 0;">Hi {{userName}}!</h2>
              <p style="color: #475569; line-height: 1.6;">
                Welcome to ${organizationName}! You've been added to our team collaboration platform where you can 
                manage tasks, communicate with colleagues, and track your progress.
              </p>
              <div style="margin: 20px 0;">
                <a href="${getPlatformUrl()}/tasks" style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
                  View Your Tasks
                </a>
              </div>
            </div>
          </div>
        `,
        text: `Welcome to ${organizationName}!\n\nHi {{userName}}!\n\nWelcome to ${organizationName}! You've been added to our team collaboration platform where you can manage tasks, communicate with colleagues, and track your progress.\n\nView your tasks at: ${getPlatformUrl()}/tasks\n\nBest regards,\n${organizationName} Team`
      },
      'manager': {
        subject: `Management Access Granted - ${organizationName}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #2563eb; margin-bottom: 10px;">Management Access Granted</h1>
              <p style="color: #666; font-size: 16px;">${organizationName}</p>
            </div>
            
            <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
              <h2 style="color: #1e293b; margin-top: 0;">Congratulations {{userName}}!</h2>
              <p style="color: #475569; line-height: 1.6;">
                You've been granted management access in ${organizationName}. You can now create tasks, 
                manage team members, and access performance analytics.
              </p>
              <div style="margin: 20px 0;">
                <a href="${getPlatformUrl()}/team" style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
                  Manage Team
                </a>
              </div>
            </div>
          </div>
        `,
        text: `Management Access Granted\n\nCongratulations {{userName}}!\n\nYou've been granted management access in ${organizationName}. You can now create tasks, manage team members, and access performance analytics.\n\nManage your team at: ${getPlatformUrl()}/team\n\nBest regards,\nAl Basel Real Estate Brokers`
      },
      'coordinator': {
        subject: `Coordinator Role Assigned - ${organizationName}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #2563eb; margin-bottom: 10px;">Coordinator Role Assigned</h1>
              <p style="color: #666; font-size: 16px;">${organizationName}</p>
            </div>
            
            <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
              <h2 style="color: #1e293b; margin-top: 0;">Hi {{userName}}!</h2>
              <p style="color: #475569; line-height: 1.6;">
                You've been assigned as a Coordinator in ${organizationName}. You can now coordinate tasks 
                within your department and support team productivity.
              </p>
              <div style="margin: 20px 0;">
                <a href="${getPlatformUrl()}/tasks" style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
                  View Department Tasks
                </a>
              </div>
            </div>
          </div>
        `,
        text: `Coordinator Role Assigned\n\nHi {{userName}}!\n\nYou've been assigned as a Coordinator in ${organizationName}. You can now coordinate tasks within your department and support team productivity.\n\nView department tasks at: ${getPlatformUrl()}/tasks\n\nBest regards,\nAl Basel Real Estate Brokers`
      },
      'intern': {
        subject: `Internship Welcome - ${organizationName}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #2563eb; margin-bottom: 10px;">Welcome Intern!</h1>
              <p style="color: #666; font-size: 16px;">Your internship journey begins at ${organizationName}</p>
            </div>
            
            <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
              <h2 style="color: #1e293b; margin-top: 0;">Welcome {{userName}}!</h2>
              <p style="color: #475569; line-height: 1.6;">
                Welcome to your internship at ${organizationName}! We're excited to have you join our team. 
                Use Al Basel Real Estate Brokers to manage your tasks and collaborate with your colleagues.
              </p>
              <div style="margin: 20px 0;">
                <a href="${getPlatformUrl()}/tasks" style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
                  View Your Tasks
                </a>
              </div>
            </div>
          </div>
        `,
        text: `Welcome Intern!\n\nWelcome {{userName}}!\n\nWelcome to your internship at ${organizationName}! We're excited to have you join our team. Use Al Basel Real Estate Brokers to manage your tasks and collaborate with your colleagues.\n\nView your tasks at: ${getPlatformUrl()}/tasks\n\nBest regards,\n${organizationName} Team`
      }
    };

    return templates[userType as keyof typeof templates] || templates['employee'];
  }

  // Survey templates
  static getSurveyTemplate(surveyTitle: string, userName: string, organizationName: string): EmailTemplate {
    return {
      subject: `${surveyTitle} - Your Feedback Matters`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #2563eb; margin-bottom: 10px;">${surveyTitle}</h1>
            <p style="color: #666; font-size: 16px;">${organizationName} - Team Feedback</p>
          </div>
          
          <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #1e293b; margin-top: 0;">Hi {{userName}}!</h2>
            <p style="color: #475569; line-height: 1.6;">
              We value your feedback! Please take a few minutes to complete our survey. Your responses help us 
              improve our workplace and team collaboration.
            </p>
            <div style="margin: 20px 0;">
              <a href="${getPlatformUrl()}/pulse-surveys" style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
                Take Survey
              </a>
            </div>
          </div>
        </div>
      `,
      text: `${surveyTitle}\n\nHi {{userName}}!\n\nWe value your feedback! Please take a few minutes to complete our survey. Your responses help us improve our workplace and team collaboration.\n\nTake the survey at: ${getPlatformUrl()}/pulse-surveys\n\nBest regards,\nAl Basel Real Estate Brokers`
    };
  }

  // Notification templates
  static getNotificationTemplate(type: string, userName: string, message: string, organizationName: string): EmailTemplate {
    const subjects = {
      'task_assigned': 'New Task Assigned',
      'task_completed': 'Task Completed',
      'deadline_reminder': 'Task Deadline Reminder',
      'meeting_scheduled': 'Meeting Scheduled',
      'subscription_update': 'Subscription Update',
      'security_alert': 'Security Alert',
      'system_update': 'System Update'
    };

    return {
      subject: subjects[type as keyof typeof subjects] || 'Notification',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #2563eb; margin-bottom: 10px;">${subjects[type as keyof typeof subjects] || 'Notification'}</h1>
            <p style="color: #666; font-size: 16px;">${organizationName}</p>
          </div>
          
          <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #1e293b; margin-top: 0;">Hi {{userName}}!</h2>
            <div style="color: #475569; line-height: 1.6;">
              ${message}
            </div>
            <div style="margin: 20px 0;">
              <a href="${getPlatformUrl()}/dashboard" style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
                View Dashboard
              </a>
            </div>
          </div>
        </div>
      `,
      text: `${subjects[type as keyof typeof subjects] || 'Notification'}\n\nHi {{userName}}!\n\n${message}\n\nView your dashboard at: ${getPlatformUrl()}/dashboard\n\nBest regards,\nAl Basel Real Estate Brokers`
    };
  }

  // Send email with specific sender identity
  static async sendEmail(to: string, template: EmailTemplate, senderType: string = 'default'): Promise<boolean> {
    try {
      const domain = getDomain();
      console.log('Email Campaign - Attempting to send email...');
      console.log('Domain:', domain);
      console.log('To:', to);
      console.log('Sender Type:', senderType);
      console.log('Subject:', template.subject);
      console.log('API Key exists:', !!process.env.MAILGUN_API_KEY);
      
      const senderEmail = this.getSenderIdentity(senderType);
      console.log('From:', senderEmail);
      
      const emailData = {
        from: senderEmail,
        to: to,
        subject: template.subject,
        text: template.text,
        html: template.html,
      };

      const mg = getMailgunClient(); // Get fresh client with current credentials
      const result = await mg.messages.create(domain, emailData);
      console.log(`Email Campaign - Email sent successfully to ${to}: ${template.subject}`);
      console.log('Message ID:', result.id);
      return true;
    } catch (error: any) {
      console.error(`Email Campaign - Failed to send email to ${to}:`, error);
      
      // Detailed error logging for debugging
      if (error.response) {
        console.error('Email Campaign - Response status:', error.response.status);
        console.error('Email Campaign - Response data:', error.response.data);
      }
      
      // Check if this is a Mailgun configuration issue
      if (error.message && error.message.includes('Please activate your Mailgun account')) {
        console.log('⚠️  MAILGUN ACCOUNT ACTIVATION REQUIRED');
        console.log('   Your domain is verified, but your Mailgun account needs activation');
        console.log('   Please check your email for activation instructions or visit:');
        console.log('   https://app.mailgun.com');
        console.log('   Email campaign will work once account is activated');
      } else if (error.message && error.message.includes('not authorized')) {
        console.log('⚠️  MAILGUN AUTHORIZATION ERROR');
        console.log('   Check your API key and domain configuration');
        console.log('   Current domain:', getDomain());
        console.log('   API key exists:', !!process.env.MAILGUN_API_KEY);
      }
      
      return false;
    }
  }

  // Send bulk email campaign
  static async sendBulkEmailCampaign(
    recipients: Array<{email: string, name: string, userType: string, organizationName?: string}>,
    template: EmailTemplate,
    senderType: string = 'default'
  ): Promise<{successCount: number, failedCount: number}> {
    let successCount = 0;
    let failedCount = 0;

    for (const recipient of recipients) {
      try {
        // Personalize the template
        const personalizedTemplate = {
          subject: template.subject.replace(/\{\{userName\}\}/g, recipient.name).replace(/\{\{organizationName\}\}/g, recipient.organizationName || ''),
          html: template.html.replace(/\{\{userName\}\}/g, recipient.name).replace(/\{\{organizationName\}\}/g, recipient.organizationName || ''),
          text: template.text.replace(/\{\{userName\}\}/g, recipient.name).replace(/\{\{organizationName\}\}/g, recipient.organizationName || '')
        };

        const success = await this.sendEmail(recipient.email, personalizedTemplate, senderType);
        if (success) {
          successCount++;
        } else {
          failedCount++;
        }
        
        // Add delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error) {
        console.error(`Failed to send email to ${recipient.email}:`, error);
        failedCount++;
      }
    }

    return { successCount, failedCount };
  }
}