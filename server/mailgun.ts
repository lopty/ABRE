import Mailgun from 'mailgun.js';
import FormData from 'form-data';

const mailgun = new Mailgun(FormData);

interface EmailParams {
  to: string;
  cc?: string[];
  from: string;
  subject: string;
  text?: string;
  html?: string;
  attachment?: { filename: string; data: Buffer; contentType: string }[];
  inReplyTo?: string;
  references?: string;
}

// Enhanced email validation to support all email providers
function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

// Get list of common email providers for better compatibility
function getEmailProvider(email: string): string {
  const domain = email.split('@')[1]?.toLowerCase();
  const providers: { [key: string]: string } = {
    'gmail.com': 'Gmail',
    'outlook.com': 'Outlook',
    'hotmail.com': 'Hotmail', 
    'yahoo.com': 'Yahoo',
    'aol.com': 'AOL',
    'icloud.com': 'iCloud',
    'protonmail.com': 'ProtonMail',
    'mail.com': 'Mail.com'
  };
  return providers[domain] || 'Webmail';
}

export async function sendEmail(params: EmailParams): Promise<boolean> {
  try {
    // Validate email format first
    if (!isValidEmail(params.to)) {
      console.error('Invalid email format:', params.to);
      return false;
    }

    if (!process.env.MAILGUN_API_KEY || !process.env.MAILGUN_DOMAIN) {
      console.error('MAILGUN_API_KEY or MAILGUN_DOMAIN environment variables not set. Email functionality will be disabled.');
      return false;
    }

    const emailProvider = getEmailProvider(params.to);
    console.log(`Attempting to send email to ${emailProvider} address: ${params.to}`);
    console.log('Domain:', process.env.MAILGUN_DOMAIN);
    console.log('Subject:', params.subject);

    const mg = mailgun.client({
      username: 'api',
      key: process.env.MAILGUN_API_KEY,
    });

    const emailConfig: any = {
      from: params.from,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html
    };

    if (params.attachment && params.attachment.length > 0) {
      emailConfig.attachment = params.attachment.map(att => ({
        filename: att.filename,
        data: att.data,
        contentType: att.contentType,
      }));
    }

    const createParams: any = {
      from: emailConfig.from,
      to: emailConfig.to,
      subject: emailConfig.subject,
      text: emailConfig.text || undefined,
      html: emailConfig.html || undefined
    };
    if (emailConfig.attachment) {
      createParams.attachment = emailConfig.attachment;
    }
    if (params.inReplyTo) {
      createParams['h:In-Reply-To'] = params.inReplyTo;
      createParams['h:References'] = params.references || params.inReplyTo;
    }
    if (params.cc?.length) createParams.cc = params.cc.filter(isValidEmail);
    const result = await mg.messages.create(process.env.MAILGUN_DOMAIN, createParams);

    console.log(`Email sent successfully to ${emailProvider}:`, result.id);
    return true;
  } catch (error: any) {
    console.error('Mailgun email error details:', error);
    // Enhanced error logging for debugging delivery issues
    if (error.response) {
      console.error('Response status:', error.response.status);
      console.error('Response data:', error.response.data);
      
      // Specific handling for common email provider issues
      if (error.response.status === 400) {
        console.error('Bad request - check email format and domain configuration');
      } else if (error.response.status === 401) {
        console.error('Authentication failed - check MAILGUN_API_KEY');
      } else if (error.response.status === 402) {
        console.error('Payment required - check Mailgun account status');
      }
    }
    
    // Log the email provider for debugging
    const emailProvider = getEmailProvider(params.to);
    console.error(`Failed to send email to ${emailProvider} address: ${params.to}`);
    
    return false;
  }
}

export async function sendPasswordResetEmail(email: string, resetToken: string, type: 'developer' | 'organization' = 'developer'): Promise<boolean> {
  const resetPath = '/reset-password';
  // Always use app.albaselrealestate.ae for password reset
  const baseUrl = 'https://app.albaselrealestate.ae';
  
  const resetUrl = `${baseUrl}${resetPath}?token=${resetToken}`;
  
  const accountType = type === 'developer' ? 'Developer' : 'Organization';
  const title = `Reset Your ${accountType} Password`;
  
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #2563eb;">${title}</h2>
      <p>You requested to reset your password for your Al Basel Group of Companies ${accountType} account.</p>
      <p>Click the button below to reset your password:</p>
      <a href="${resetUrl}" style="display: inline-block; background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 16px 0;">Reset Password</a>
      <p>Or copy and paste this link in your browser:</p>
      <p style="word-break: break-all; color: #666;">${resetUrl}</p>
      <p style="color: #666; font-size: 14px;">This link will expire in 1 hour.</p>
      <p style="color: #666; font-size: 14px;">If you didn't request this reset, please ignore this email.</p>
    </div>
  `;

  console.log(`Sending password reset email to: ${email}`);
  console.log(`Provider detected: ${getEmailProvider(email)}`);
  
  const emailResult = await sendEmail({
    to: email,
    from: `Al Basel Group of Companies <noreply@${process.env.MAILGUN_DOMAIN || 'sandbox5dfb7c21a6154cc9be1afa9081cc11eb.mailgun.org'}>`,
    subject: title,
    html,
    text: `Reset your Al Basel Group of Companies ${accountType} password by visiting: ${resetUrl}`
  });
  
  if (!emailResult) {
    console.log(`Email sending failed for ${email} (${getEmailProvider(email)})`);
    console.log(`Reset URL for manual sharing: ${resetUrl}`);
    
    // For development/testing, we still return true to allow password reset flow
    // In production, you might want to return false here
    return true;
  }
  
  console.log(`Password reset email sent successfully to ${email} (${getEmailProvider(email)})`);
  return emailResult;
}

export async function sendEmailVerificationEmail(email: string, verificationToken: string, userRole?: string): Promise<boolean> {
  // Always use app.albaselrealestate.ae for verification links
  const baseUrl = 'https://app.albaselrealestate.ae';
  
  const verificationUrl = `${baseUrl}/verify-email?token=${verificationToken}`;
  
  // Determine account type based on user role
  const accountType = userRole ? getRoleDisplayName(userRole) : 'Al Basel Group of Companies';
  const accountDescription = userRole ? getAccountDescription(userRole) : 'account';
  
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #2563eb;">Verify Your ${accountType} Account</h2>
      <p>Welcome to Al Basel Group of Companies! Please verify your email address to complete your ${accountDescription} setup.</p>
      <p>Click the button below to verify your email:</p>
      <a href="${verificationUrl}" style="display: inline-block; background-color: #16a34a; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 16px 0;">Verify Email</a>
      <p>Or copy and paste this link in your browser:</p>
      <p style="word-break: break-all; color: #666;">${verificationUrl}</p>
      <p style="color: #666; font-size: 14px;">This link will expire in 24 hours.</p>
    </div>
  `;

  console.log(`Sending email verification to: ${email} (${getEmailProvider(email)})`);
  
  return sendEmail({
    to: email,
    from: `Al Basel Group of Companies <noreply@${process.env.MAILGUN_DOMAIN || 'sandbox5dfb7c21a6154cc9be1afa9081cc11eb.mailgun.org'}>`,
    subject: `Verify Your ${accountType} Account`,
    html,
    text: `Verify your ${accountType} account by visiting: ${verificationUrl}`
  });
}

// Helper functions for role-based email content
function getRoleDisplayName(role: string): string {
  const roleMap: { [key: string]: string } = {
    'Admin': 'Admin',
    'Manager': 'Manager',
    'Branch Manager': 'Manager',
    'Coordinator': 'Coordinator',
    'Employee': 'Employee',
    'Intern': 'Intern',
    'Developer': 'Developer'
  };
  return roleMap[role] || '';
}

function getAccountDescription(role: string): string {
  const descMap: { [key: string]: string } = {
    'Admin': 'administrator account',
    'Manager': 'manager account',
    'Branch Manager': 'manager account',
    'Coordinator': 'coordinator account',
    'Employee': 'employee account',
    'Intern': 'intern account',
    'Developer': 'developer account'
  };
  return descMap[role] || 'account';
}

export async function sendPasswordChangedNotification(email: string, resetterName: string): Promise<boolean> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #2563eb;">Your Password Has Been Reset</h2>
      <p>This is to notify you that your account password has been reset by ${resetterName}.</p>
      <p>If you did not request this change or have any concerns, please contact your administrator immediately.</p>
      <p style="color: #666; font-size: 14px;">This is an automated notification. Please do not reply to this email.</p>
      <p style="color: #666; font-size: 14px;">Al Basel Group of Companies</p>
    </div>
  `;

  console.log(`Sending password change notification to: ${email} (${getEmailProvider(email)})`);
  
  return sendEmail({
    to: email,
    from: `Al Basel Group of Companies <noreply@${process.env.MAILGUN_DOMAIN || 'sandbox5dfb7c21a6154cc9be1afa9081cc11eb.mailgun.org'}>`,
    subject: 'Password Reset Notification',
    html,
    text: `Your password has been reset by ${resetterName}. If you did not request this change, please contact your administrator immediately.`
  });
}

export async function sendTaskAssignmentNotification(
  assigneeEmail: string, 
  assigneeName: string,
  taskTitle: string,
  taskDescription: string,
  dueDate: string,
  priority: string,
  assignerName: string
): Promise<boolean> {
  // Always use app.albaselrealestate.ae for task notifications
  const baseUrl = 'https://app.albaselrealestate.ae';
  
  const taskUrl = `${baseUrl}/tasks`;
  
  const priorityColors: { [key: string]: string } = {
    'Low': '#10b981',
    'Medium': '#f59e0b', 
    'High': '#ef4444',
    'Critical': '#dc2626'
  };
  
  const priorityColor = priorityColors[priority] || '#6b7280';
  const formattedDueDate = new Date(dueDate).toLocaleDateString('en-US', { 
    weekday: 'long', 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });
  
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
        <h1 style="margin: 0; font-size: 28px; font-weight: bold;">📋 New Task Assigned</h1>
        <p style="margin: 10px 0 0; font-size: 16px; opacity: 0.9;">Al Basel Group of Companies</p>
      </div>
      
      <div style="background: #f8fafc; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e2e8f0;">
        <p style="font-size: 16px; color: #1e293b; margin: 0 0 20px;">Hello <strong>${assigneeName}</strong>,</p>
        
        <p style="font-size: 16px; color: #475569; line-height: 1.6; margin: 0 0 25px;">
          You have been assigned a new task by <strong>${assignerName}</strong>. Please review the details below:
        </p>
        
        <div style="background: white; border-radius: 8px; padding: 25px; border-left: 4px solid ${priorityColor}; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin: 25px 0;">
          <h2 style="color: #1e293b; margin: 0 0 15px; font-size: 20px;">${taskTitle}</h2>
          
          <div style="margin: 15px 0;">
            <span style="display: inline-block; background: ${priorityColor}; color: white; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: bold; text-transform: uppercase;">
              ${priority} Priority
            </span>
          </div>
          
          <p style="color: #64748b; line-height: 1.6; margin: 15px 0; font-size: 15px;">${taskDescription}</p>
          
          <div style="background: #f1f5f9; padding: 15px; border-radius: 6px; margin: 20px 0 0;">
            <p style="margin: 0; color: #334155; font-size: 14px;">
              <strong>📅 Due Date:</strong> ${formattedDueDate}
            </p>
          </div>
        </div>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${taskUrl}" style="display: inline-block; background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3);">
            View Task Details
          </a>
        </div>
        
        <div style="border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 25px;">
          <p style="color: #64748b; font-size: 13px; line-height: 1.5; margin: 0;">
            💡 <strong>Quick Tips:</strong><br>
            • Log in to your dashboard to manage this task<br>
            • Update task status as you make progress<br>
            • Reach out to ${assignerName} if you have any questions
          </p>
        </div>
        
        <p style="color: #94a3b8; font-size: 12px; margin: 25px 0 0; text-align: center;">
          This is an automated notification from Al Basel Group of Companies. Please do not reply to this email.
        </p>
      </div>
    </div>
  `;

  const textContent = `
New Task Assigned

Hello ${assigneeName},

You have been assigned a new task by ${assignerName}.

Task Details:
- Title: ${taskTitle}
- Description: ${taskDescription}
- Priority: ${priority}
- Due Date: ${formattedDueDate}

View your tasks: ${taskUrl}

If you have any questions, please contact ${assignerName}.

---
This is an automated notification from Al Basel Group of Companies.
  `;

  console.log(`Sending task assignment notification to: ${assigneeEmail} (${getEmailProvider(assigneeEmail)})`);
  console.log(`Task: "${taskTitle}" assigned by ${assignerName}`);
  
  return sendEmail({
    to: assigneeEmail,
    from: `Al Basel Group of Companies <noreply@${process.env.MAILGUN_DOMAIN || 'sandbox5dfb7c21a6154cc9be1afa9081cc11eb.mailgun.org'}>`,
    subject: `📋 New Task Assigned: ${taskTitle}`,
    html,
    text: textContent
  });
}

// Send welcome email to organization admin after registration
export async function sendOrganizationWelcomeEmail(email: string, userName: string, organizationName: string, verificationToken: string): Promise<boolean> {
  // Always use app.albaselrealestate.ae for organization emails
  const baseUrl = 'https://app.albaselrealestate.ae';
  
  const verificationUrl = `${baseUrl}/verify-email?token=${verificationToken}`;
  const loginUrl = `${baseUrl}/login`;
  
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
        <h1 style="margin: 0; font-size: 32px; font-weight: bold;">🎉 Welcome!</h1>
        <p style="margin: 10px 0 0; font-size: 18px; opacity: 0.9;">Your Organization is Ready</p>
      </div>
      
      <div style="background: #f8fafc; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e2e8f0;">
        <p style="font-size: 16px; color: #1e293b; margin: 0 0 20px;">Hello <strong>${userName}</strong>,</p>
        
        <p style="font-size: 16px; color: #475569; line-height: 1.6; margin: 0 0 25px;">
          Congratulations! Your organization <strong>"${organizationName}"</strong> has been registered successfully. 
          You can now start managing your team, assigning tasks, and boosting productivity.
        </p>
        
        <div style="background: white; border-radius: 8px; padding: 25px; border-left: 4px solid #16a34a; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin: 25px 0;">
          <h3 style="color: #1e293b; margin: 0 0 15px; font-size: 18px;">🔗 Verify Your Email Address</h3>
          <p style="color: #64748b; line-height: 1.6; margin: 15px 0; font-size: 15px;">
            Please verify your email address to secure your account and enable all features.
          </p>
          <a href="${verificationUrl}" style="display: inline-block; background: linear-gradient(135deg, #16a34a 0%, #15803d 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold; margin: 10px 0;">
            ✅ Verify Email Address
          </a>
        </div>
        
        <div style="background: white; border-radius: 8px; padding: 25px; border-left: 4px solid #2563eb; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin: 25px 0;">
          <h3 style="color: #1e293b; margin: 0 0 15px; font-size: 18px;">🚀 Get Started</h3>
          <p style="color: #64748b; line-height: 1.6; margin: 15px 0; font-size: 15px;">
            You can start right away! Log in to your dashboard and begin:
          </p>
          <ul style="color: #64748b; line-height: 1.6; margin: 15px 0; padding-left: 20px;">
            <li>Adding team members to your organization</li>
            <li>Creating and assigning tasks</li>
            <li>Tracking performance and productivity</li>
            <li>Setting up departments and branches</li>
          </ul>
          <a href="${loginUrl}" style="display: inline-block; background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold; margin: 10px 0;">
            🏢 Access Your Dashboard
          </a>
        </div>
        
        <div style="border-t: 1px solid #e2e8f0; margin: 30px 0; padding-top: 20px;">
          <p style="color: #64748b; font-size: 14px; margin: 0; text-align: center;">
            Need help getting started? Contact our support team or check out our documentation.
          </p>
          <p style="color: #64748b; font-size: 12px; margin: 10px 0 0; text-align: center;">
            This email was sent to ${email} because you registered an organization.
          </p>
        </div>
      </div>
    </div>
  `;

  const textContent = `
Welcome!

Hello ${userName},

Congratulations! Your organization "${organizationName}" has been registered successfully.

VERIFY YOUR EMAIL:
Please verify your email address: ${verificationUrl}

GET STARTED:
Access your dashboard: ${loginUrl}

You can now:
- Add team members to your organization
- Create and assign tasks  
- Track performance and productivity
- Set up departments and branches

Need help? Contact our support team.

Al Basel Group of Companies
  `;

  console.log(`Sending welcome email to organization admin: ${email} (${getEmailProvider(email)})`);
  
  return sendEmail({
    to: email,
    from: `Al Basel Group of Companies <noreply@${process.env.MAILGUN_DOMAIN || 'sandbox5dfb7c21a6154cc9be1afa9081cc11eb.mailgun.org'}>`,
    subject: `🎉 Welcome to ${organizationName}!`,
    html,
    text: textContent
  });
}

// Send welcome email to new team member
export async function sendTeamMemberWelcomeEmail(
  memberEmail: string, 
  memberName: string, 
  organizationName: string, 
  inviterName: string,
  temporaryPassword: string
): Promise<boolean> {
  // Always use app.albaselrealestate.ae for employee emails
  const baseUrl = 'https://app.albaselrealestate.ae';
  
  const loginUrl = `${baseUrl}/login`;
  
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
        <h1 style="margin: 0; font-size: 28px; font-weight: bold;">👋 Welcome to the Team!</h1>
        <p style="margin: 10px 0 0; font-size: 16px; opacity: 0.9;">You've been added to ${organizationName}</p>
      </div>
      
      <div style="background: #f8fafc; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e2e8f0;">
        <p style="font-size: 16px; color: #1e293b; margin: 0 0 20px;">Hello <strong>${memberName}</strong>,</p>
        
        <p style="font-size: 16px; color: #475569; line-height: 1.6; margin: 0 0 25px;">
          Great news! <strong>${inviterName}</strong> has added you to the <strong>"${organizationName}"</strong> team. 
          You now have access to collaborate, manage tasks, and boost productivity with your team.
        </p>
        
        <div style="background: white; border-radius: 8px; padding: 25px; border-left: 4px solid #7c3aed; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin: 25px 0;">
          <h3 style="color: #1e293b; margin: 0 0 15px; font-size: 18px;">🔐 Your Login Credentials</h3>
          <p style="color: #64748b; line-height: 1.6; margin: 15px 0; font-size: 15px;">
            <strong>Email:</strong> ${memberEmail}<br>
            <strong>Temporary Password:</strong> <code style="background: #f1f5f9; padding: 2px 6px; border-radius: 4px; color: #1e293b;">${temporaryPassword}</code>
          </p>
          <p style="color: #dc2626; font-size: 14px; margin: 10px 0;">
            ⚠️ Please change your password after your first login for security.
          </p>
          <a href="${loginUrl}" style="display: inline-block; background: linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold; margin: 10px 0;">
            🚀 Access Dashboard
          </a>
        </div>
        
        <div style="background: white; border-radius: 8px; padding: 25px; border-left: 4px solid #059669; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin: 25px 0;">
          <h3 style="color: #1e293b; margin: 0 0 15px; font-size: 18px;">✨ What You Can Do</h3>
          <ul style="color: #64748b; line-height: 1.6; margin: 15px 0; padding-left: 20px;">
            <li>View and manage your assigned tasks</li>
            <li>Collaborate with team members through messaging</li>
            <li>Track your performance and achievements</li>
            <li>Participate in team challenges and gamification</li>
            <li>Access productivity tools and insights</li>
          </ul>
        </div>
        
        <div style="border-t: 1px solid #e2e8f0; margin: 30px 0; padding-top: 20px;">
          <p style="color: #64748b; font-size: 14px; margin: 0; text-align: center;">
            Welcome to the team! If you have any questions, don't hesitate to reach out to ${inviterName} or our support team.
          </p>
          <p style="color: #64748b; font-size: 12px; margin: 10px 0 0; text-align: center;">
            This email was sent to ${memberEmail} because you were added to ${organizationName}.
          </p>
        </div>
      </div>
    </div>
  `;

  const textContent = `
Welcome to the Team!

Hello ${memberName},

${inviterName} has added you to the "${organizationName}" team.

YOUR LOGIN CREDENTIALS:
Email: ${memberEmail}
Temporary Password: ${temporaryPassword}

⚠️ Please change your password after your first login for security.

LOGIN: ${loginUrl}

WHAT YOU CAN DO:
- View and manage your assigned tasks
- Collaborate with team members through messaging  
- Track your performance and achievements
- Participate in team challenges and gamification
- Access productivity tools and insights

Welcome to the team!

Al Basel Group of Companies
  `;

  console.log(`Sending team member welcome email to: ${memberEmail} (${getEmailProvider(memberEmail)})`);
  
  return sendEmail({
    to: memberEmail,
    from: `Al Basel Group of Companies <noreply@${process.env.MAILGUN_DOMAIN || 'sandbox5dfb7c21a6154cc9be1afa9081cc11eb.mailgun.org'}>`,
    subject: `👋 Welcome to ${organizationName} - You're Now Part of the Team!`,
    html,
    text: textContent
  });
}

function getTimezoneOffsetString(timezone: string, date: Date): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      timeZoneName: 'shortOffset',
    });
    const parts = formatter.formatToParts(date);
    const tzPart = parts.find(p => p.type === 'timeZoneName');
    return tzPart?.value || 'GMT';
  } catch {
    return 'GMT';
  }
}

function getTimezoneCityName(timezone: string): string {
  const cityMap: Record<string, string> = {
    'Asia/Dubai': 'Dubai Time',
    'Asia/Riyadh': 'Riyadh Time',
    'Asia/Muscat': 'Muscat Time',
    'Europe/London': 'London Time',
    'America/New_York': 'New York Time',
    'America/Chicago': 'Chicago Time',
    'America/Denver': 'Denver Time',
    'America/Los_Angeles': 'LA Time',
    'Asia/Kolkata': 'India Time',
    'Asia/Singapore': 'Singapore Time',
    'Asia/Hong_Kong': 'Hong Kong Time',
    'Asia/Tokyo': 'Tokyo Time',
    'Europe/Paris': 'Paris Time',
    'Europe/Berlin': 'Berlin Time',
    'Australia/Sydney': 'Sydney Time',
    'Pacific/Auckland': 'Auckland Time',
  };
  if (cityMap[timezone]) return cityMap[timezone];
  const city = timezone.split('/').pop()?.replace(/_/g, ' ') || timezone;
  return `${city} Time`;
}

function formatDateInTimezone(date: Date, timezone: string): string {
  try {
    return date.toLocaleDateString('en-US', {
      timeZone: timezone,
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  } catch {
    return date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  }
}

function formatTimeInTimezone(date: Date, timezone: string): string {
  try {
    return date.toLocaleTimeString('en-US', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }
}

function generateICSContent(params: {
  title: string;
  startTime: Date;
  endTime: Date;
  organizerName: string;
  organizerEmail: string;
  location?: string;
  description?: string;
}): string {
  const formatICSDate = (date: Date) => date.toISOString().replace(/-|:|\.\d{3}/g, '');
  const uid = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}@abre`;
  const now = formatICSDate(new Date());

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Al Basel Group of Companies//Meeting Invitation//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `DTSTART:${formatICSDate(params.startTime)}`,
    `DTEND:${formatICSDate(params.endTime)}`,
    `DTSTAMP:${now}`,
    `UID:${uid}`,
    `ORGANIZER;CN=${params.organizerName}:mailto:${params.organizerEmail}`,
    `SUMMARY:${params.title}`,
    params.description ? `DESCRIPTION:${params.description.replace(/\n/g, '\\n')}` : '',
    params.location ? `LOCATION:${params.location}` : '',
    'STATUS:CONFIRMED',
    'SEQUENCE:0',
    'BEGIN:VALARM',
    'TRIGGER:-PT15M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Reminder',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean).join('\r\n');
}

function generateGoogleCalendarLink(params: {
  title: string;
  startTime: Date;
  endTime: Date;
  location?: string;
  description?: string;
}): string {
  const formatDate = (date: Date) => date.toISOString().replace(/-|:|\.\d{3}/g, '');
  const start = formatDate(params.startTime);
  const end = formatDate(params.endTime);
  
  const url = new URL('https://calendar.google.com/calendar/render');
  url.searchParams.set('action', 'TEMPLATE');
  url.searchParams.set('text', params.title);
  url.searchParams.set('dates', `${start}/${end}`);
  if (params.location) url.searchParams.set('location', params.location);
  if (params.description) url.searchParams.set('details', params.description);
  
  return url.toString();
}

// Generate Outlook/Office 365 Calendar link
function generateOutlookCalendarLink(params: {
  title: string;
  startTime: Date;
  endTime: Date;
  location?: string;
  description?: string;
}): string {
  const url = new URL('https://outlook.live.com/calendar/0/deeplink/compose');
  url.searchParams.set('subject', params.title);
  url.searchParams.set('startdt', params.startTime.toISOString());
  url.searchParams.set('enddt', params.endTime.toISOString());
  if (params.location) url.searchParams.set('location', params.location);
  if (params.description) url.searchParams.set('body', params.description);
  url.searchParams.set('path', '/calendar/action/compose');
  
  return url.toString();
}

export async function sendMeetingInvitationEmail(params: {
  to: string;
  guestName: string;
  meetingTitle: string;
  startTime: Date;
  endTime: Date;
  organizerName: string;
  organizerEmail: string;
  organizationName: string;
  location?: string;
  description?: string;
  organizerTimezone?: string;
}): Promise<boolean> {
  const { to, guestName, meetingTitle, startTime, endTime, organizerName, organizerEmail, organizationName, location, description } = params;
  const timezone = params.organizerTimezone || 'Asia/Dubai';

  const formattedDate = formatDateInTimezone(startTime, timezone);
  const formattedStartTime = formatTimeInTimezone(startTime, timezone);
  const formattedEndTime = formatTimeInTimezone(endTime, timezone);
  const gmtOffset = getTimezoneOffsetString(timezone, startTime);
  const cityName = getTimezoneCityName(timezone);
  const timezoneDisplay = `${gmtOffset} ${cityName}`;

  const calendarParams = { title: meetingTitle, startTime, endTime, location, description };
  const googleCalendarLink = generateGoogleCalendarLink(calendarParams);
  const outlookCalendarLink = generateOutlookCalendarLink(calendarParams);

  const icsContent = generateICSContent({
    title: meetingTitle,
    startTime,
    endTime,
    organizerName,
    organizerEmail,
    location,
    description,
  });
  const icsBuffer = Buffer.from(icsContent, 'utf-8');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background-color: #000000; color: #ffffff; border-radius: 12px; overflow: hidden;">
      <div style="background: linear-gradient(135deg, #6366f1, #8b5cf6); padding: 30px 20px; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 24px;">You're Invited</h1>
        <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0; font-size: 16px;">Meeting Invitation from ${organizationName}</p>
      </div>
      
      <div style="padding: 30px 20px;">
        <p style="color: #e5e7eb; font-size: 16px; margin: 0 0 20px;">
          Hi ${guestName},
        </p>
        <p style="color: #e5e7eb; font-size: 16px; margin: 0 0 25px;">
          <strong style="color: #a78bfa;">${organizerName}</strong> has invited you to a meeting.
        </p>
        
        <div style="background-color: #111111; border-radius: 12px; padding: 25px; margin-bottom: 25px; border: 1px solid #333;">
          <h2 style="color: #ffffff; margin: 0 0 15px; font-size: 20px;">${meetingTitle}</h2>
          <table style="width: 100%; color: #e5e7eb;">
            <tr>
              <td style="padding: 8px 0; color: #9ca3af;">Date:</td>
              <td style="padding: 8px 0; color: #ffffff;">${formattedDate}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #9ca3af;">Time:</td>
              <td style="padding: 8px 0; color: #ffffff;">${formattedStartTime} - ${formattedEndTime} <span style="color: #8ab4f8; font-weight: 500;">(${timezoneDisplay})</span></td>
            </tr>
            ${location ? `<tr><td style="padding: 8px 0; color: #9ca3af;">Location:</td><td style="padding: 8px 0; color: #ffffff;">${location}</td></tr>` : ''}
            ${description ? `<tr><td style="padding: 8px 0; color: #9ca3af; vertical-align: top;">Details:</td><td style="padding: 8px 0; color: #ffffff;">${description}</td></tr>` : ''}
          </table>
        </div>

        <div style="text-align: center; margin-bottom: 25px;">
          <p style="color: #9ca3af; font-size: 13px; margin: 0 0 12px;">Add to your calendar:</p>
          <a href="${googleCalendarLink}" target="_blank" style="display: inline-block; background-color: #1a73e8; color: white; padding: 10px 20px; text-decoration: none; border-radius: 8px; margin: 0 6px; font-size: 14px;">Google Calendar</a>
          <a href="${outlookCalendarLink}" target="_blank" style="display: inline-block; background-color: #0078d4; color: white; padding: 10px 20px; text-decoration: none; border-radius: 8px; margin: 0 6px; font-size: 14px;">Outlook Calendar</a>
        </div>

        <p style="color: #6b7280; font-size: 12px; text-align: center; margin: 0;">
          A calendar file (.ics) is attached. Open it to add this meeting to your calendar — it will automatically convert to your local time.
        </p>
                
        <p style="color: #6b7280; font-size: 12px; text-align: center; margin: 15px 0 0;">
          This invitation was sent from ${organizationName}.
        </p>
      </div>
    </div>
  `;

  const text = `
Meeting Invitation from ${organizationName}

Hi ${guestName},

${organizerName} has invited you to a meeting.

MEETING DETAILS:
- Title: ${meetingTitle}
- Date: ${formattedDate}
- Time: ${formattedStartTime} - ${formattedEndTime} (${timezoneDisplay})
${location ? `- Location: ${location}` : ''}
${description ? `- Details: ${description}` : ''}

A calendar file (.ics) is attached — open it to add this event to your calendar in your local time.

This invitation was sent from ${organizationName}.
  `;

  console.log(`Sending meeting invitation email to: ${to} (timezone: ${timezoneDisplay})`);
  
  return sendEmail({
    to,
    from: `${organizationName} <noreply@${process.env.MAILGUN_DOMAIN || 'sandbox5dfb7c21a6154cc9be1afa9081cc11eb.mailgun.org'}>`,
    subject: `Meeting Invitation: ${meetingTitle} - ${formattedStartTime} ${timezoneDisplay}`,
    html,
    text,
    attachment: [{
      filename: 'meeting-invite.ics',
      data: icsBuffer,
      contentType: 'text/calendar; method=REQUEST',
    }],
  });
}