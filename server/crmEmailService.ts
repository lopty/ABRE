// CRM Email Automation Service
import { sendEmail } from './mailgun';
import { storage } from './storage';

export interface CRMEmailNotification {
  type: 'assignment' | 'status_change' | 'reminder' | 'follow_up' | 'temperature_change' | 'reachout_scheduled';
  clientId: string;
  userId: string;
  data: any;
}

export class CRMEmailService {
  private static getDomain(): string {
    return process.env.MAILGUN_DOMAIN || 'teamitsuite.com';
  }

  // Get production platform URL - app subdomain for authenticated features
  private static getPlatformUrl(): string {
    return process.env.PLATFORM_URL || 'https://app.teamitsuite.com';
  }

  // Send lead assignment notification
  static async sendLeadAssignmentEmail(
    assigneeEmail: string,
    assigneeName: string,
    client: any,
    assignerName: string
  ): Promise<boolean> {
    const domain = this.getDomain();
    const dashboardUrl = `${this.getPlatformUrl()}/crm`;
    
    const temperatureIcon = client.leadTemperature === 'hot' ? '🔥' : '❄️';
    const temperatureColor = client.leadTemperature === 'hot' ? '#ef4444' : '#3b82f6';
    
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
          <h1 style="margin: 0; font-size: 28px; font-weight: bold;">🎯 New Lead Assigned</h1>
          <p style="margin: 10px 0 0; font-size: 16px; color: #e2e8f0;">Team-IT CRM</p>
        </div>
        
        <div style="background: #f8fafc; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e2e8f0;">
          <p style="font-size: 16px; color: #1e293b; margin: 0 0 20px;">Hello <strong>${assigneeName}</strong>,</p>
          
          <p style="font-size: 16px; color: #475569; line-height: 1.6; margin: 0 0 25px;">
            You have been assigned a new lead by <strong>${assignerName}</strong>. Take charge of this opportunity and start building the relationship!
          </p>
          
          <div style="background: white; border-radius: 8px; padding: 25px; border-left: 4px solid ${temperatureColor}; border: 1px solid #e2e8f0; margin: 25px 0;">
            <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 15px;">
              <h2 style="color: #1e293b; margin: 0; font-size: 20px;">${client.name}</h2>
              <span style="background: ${temperatureColor}; color: white; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: bold;">
                ${temperatureIcon} ${client.leadTemperature?.toUpperCase()} LEAD
              </span>
            </div>
            
            <div style="margin: 15px 0;">
              <p style="margin: 5px 0; color: #64748b;"><strong>Company:</strong> ${client.company}</p>
              <p style="margin: 5px 0; color: #64748b;"><strong>Email:</strong> ${client.email}</p>
              ${client.phone ? `<p style="margin: 5px 0; color: #64748b;"><strong>Phone:</strong> ${client.phone}</p>` : ''}
              ${client.country ? `<p style="margin: 5px 0; color: #64748b;"><strong>Country:</strong> ${client.country}</p>` : ''}
              <p style="margin: 5px 0; color: #64748b;"><strong>Deal Value:</strong> $${(parseFloat(client.value) || 0).toLocaleString()}</p>
            </div>
            
            ${client.dealDescription ? `
              <div style="background: #f1f5f9; padding: 15px; border-radius: 6px; margin: 20px 0;">
                <p style="margin: 0; color: #334155; font-size: 14px;">
                  <strong>Deal Description:</strong> ${client.dealDescription}
                </p>
              </div>
            ` : ''}
          </div>
          
          <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; border-radius: 4px;">
            <h3 style="color: #92400e; margin: 0 0 10px; font-size: 16px;">🚀 Your Next Steps:</h3>
            <ul style="color: #92400e; margin: 5px 0; padding-left: 20px; line-height: 1.6;">
              <li>Review the lead details and research the company</li>
              <li>Plan your initial outreach strategy</li>
              <li>Schedule your first contact within 24-48 hours</li>
              <li>Update the lead status as you progress</li>
            </ul>
          </div>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${dashboardUrl}" style="display: inline-block; background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; border: 2px solid #2563eb;">
              Open CRM Dashboard
            </a>
          </div>
          
          <div style="border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 25px;">
            <p style="color: #64748b; font-size: 13px; line-height: 1.5; margin: 0;">
              💡 <strong>Pro Tips:</strong><br>
              • ${client.leadTemperature === 'hot' ? 'This is a HOT lead - prioritize immediate contact!' : 'Take time to research and craft a personalized approach'}<br>
              • Use multiple communication channels for better reach<br>
              • Keep detailed notes of all interactions<br>
              • Set reminders for follow-ups
            </p>
          </div>
          
          <p style="color: #94a3b8; font-size: 12px; margin: 25px 0 0; text-align: center;">
            This is an automated notification from Team-IT CRM. Please do not reply to this email.
          </p>
        </div>
      </div>
    `;

    const textContent = `
New Lead Assigned - Team-IT CRM

Hello ${assigneeName},

You have been assigned a new ${client.leadTemperature} lead by ${assignerName}.

Lead Details:
- Name: ${client.name}
- Company: ${client.company}
- Email: ${client.email}
${client.phone ? `- Phone: ${client.phone}` : ''}
${client.country ? `- Country: ${client.country}` : ''}
- Deal Value: $${(parseFloat(client.value) || 0).toLocaleString()}
${client.dealDescription ? `- Deal Description: ${client.dealDescription}` : ''}

Next Steps:
1. Review the lead details and research the company
2. Plan your initial outreach strategy
3. Schedule your first contact within 24-48 hours
4. Update the lead status as you progress

Access your CRM dashboard: ${dashboardUrl}

If you have any questions, please contact ${assignerName}.
    `;

    console.log(`Sending CRM lead assignment email to: ${assigneeEmail}`);
    
    return sendEmail({
      to: assigneeEmail,
      from: `Team-IT CRM <crm@${domain}>`,
      subject: `🎯 New ${client.leadTemperature === 'hot' ? 'HOT' : ''} Lead Assigned: ${client.name} (${client.company})`,
      html,
      text: textContent
    });
  }

  // Send reachout scheduling notification
  static async sendReachoutScheduledEmail(
    userEmail: string,
    userName: string,
    client: any,
    scheduledDetails: {
      scheduledDate: string;
      channel: string;
      notes?: string;
    }
  ): Promise<boolean> {
    const domain = this.getDomain();
    const dashboardUrl = `${this.getPlatformUrl()}/crm`;
    
    const scheduledDate = new Date(scheduledDetails.scheduledDate);
    const formattedDate = scheduledDate.toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
    const formattedTime = scheduledDate.toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit' 
    });

    const channelIcon = this.getChannelIcon(scheduledDetails.channel);
    
    const subject = `🗓️ Outreach Scheduled: ${client.name} (${client.company})`;
    
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #7c3aed 0%, #a855f7 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
          <h1 style="margin: 0; font-size: 28px; font-weight: bold;">🗓️ Outreach Scheduled</h1>
          <p style="margin: 10px 0 0; font-size: 16px; color: #e2e8f0;">Team-IT CRM</p>
        </div>
        
        <div style="background: #f8fafc; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e2e8f0;">
          <p style="font-size: 16px; color: #1e293b; margin: 0 0 20px;">Hello <strong>${userName}</strong>,</p>
          
          <p style="font-size: 16px; color: #475569; line-height: 1.6; margin: 0 0 25px;">
            Your scheduled outreach with <strong>${client.name}</strong> has been confirmed. Don't miss this opportunity to connect!
          </p>
          
          <div style="background: white; border-radius: 8px; padding: 25px; border-left: 4px solid #7c3aed; border: 2px solid #e2e8f0; margin: 25px 0;">
            <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 15px;">
              <h2 style="color: #1e293b; margin: 0; font-size: 20px;">${client.name}</h2>
              <span style="background: #7c3aed; color: white; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: bold;">
                ${channelIcon} ${scheduledDetails.channel.toUpperCase()}
              </span>
            </div>
            
            <div style="margin: 15px 0;">
              <p style="margin: 5px 0; color: #64748b;"><strong>Company:</strong> ${client.company}</p>
              <p style="margin: 5px 0; color: #64748b;"><strong>Email:</strong> ${client.email}</p>
              ${client.phone ? `<p style="margin: 5px 0; color: #64748b;"><strong>Phone:</strong> ${client.phone}</p>` : ''}
              <p style="margin: 5px 0; color: #64748b;"><strong>Deal Value:</strong> $${(parseFloat(client.value) || 0).toLocaleString()}</p>
              <p style="margin: 5px 0; color: #64748b;"><strong>Lead Temperature:</strong> ${client.leadTemperature?.toUpperCase()}</p>
            </div>
          </div>
          
          <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; border-radius: 4px;">
            <h3 style="color: #92400e; margin: 0 0 10px; font-size: 16px;">📅 Scheduled Details:</h3>
            <p style="margin: 5px 0; color: #92400e;"><strong>Date:</strong> ${formattedDate}</p>
            <p style="margin: 5px 0; color: #92400e;"><strong>Time:</strong> ${formattedTime}</p>
            <p style="margin: 5px 0; color: #92400e;"><strong>Channel:</strong> ${scheduledDetails.channel}</p>
            ${scheduledDetails.notes ? `<p style="margin: 5px 0; color: #92400e;"><strong>Notes:</strong> ${scheduledDetails.notes}</p>` : ''}
          </div>
          
          <div style="background: #dbeafe; border-left: 4px solid #3b82f6; padding: 15px; margin: 20px 0; border-radius: 4px;">
            <h3 style="color: #1e40af; margin: 0 0 10px; font-size: 16px;">💡 Pre-Contact Checklist:</h3>
            <ul style="color: #1e40af; margin: 10px 0; padding-left: 20px;">
              <li>Review client history and previous interactions</li>
              <li>Prepare talking points and questions</li>
              <li>Have all relevant documents ready</li>
              <li>Set up your workspace for the call/meeting</li>
            </ul>
          </div>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${dashboardUrl}" style="background: #7c3aed; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
              View in CRM Dashboard
            </a>
          </div>
          
          <div style="text-align: center; padding: 20px 0; border-top: 1px solid #e2e8f0; margin-top: 30px;">
            <p style="color: #64748b; font-size: 14px; margin: 0;">
              Team-IT CRM System | 
              <a href="${this.getPlatformUrl()}" style="color: #7c3aed; text-decoration: none;">teamitsuite.com</a>
            </p>
          </div>
        </div>
      </div>
    `;

    const textContent = `
Hello ${userName},

Your scheduled outreach with ${client.name} has been confirmed.

Client Details:
- Name: ${client.name}
- Company: ${client.company}
- Email: ${client.email}
- Deal Value: $${(parseFloat(client.value) || 0).toLocaleString()}
- Lead Temperature: ${client.leadTemperature?.toUpperCase()}

Scheduled Details:
- Date: ${formattedDate}
- Time: ${formattedTime}
- Channel: ${scheduledDetails.channel}
${scheduledDetails.notes ? `- Notes: ${scheduledDetails.notes}` : ''}

Pre-Contact Checklist:
- Review client history and previous interactions
- Prepare talking points and questions
- Have all relevant documents ready
- Set up your workspace for the call/meeting

View in CRM Dashboard: ${dashboardUrl}

Team-IT CRM System
${this.getPlatformUrl()}
    `;

    console.log(`Sending CRM reachout scheduled email to: ${userEmail}`);
    
    return sendEmail({
      to: userEmail,
      from: `Team-IT CRM <crm@${domain}>`,
      subject,
      html,
      text: textContent
    });
  }

  private static getChannelIcon(channel: string): string {
    switch (channel.toLowerCase()) {
      case 'email': return '📧';
      case 'phone': return '📞';
      case 'video call': return '📹';
      case 'meeting': return '🤝';
      case 'linkedin': return '💼';
      case 'social media': return '📱';
      default: return '📞';
    }
  }

  // Send follow-up reminder email
  static async sendFollowUpReminderEmail(
    userEmail: string,
    userName: string,
    client: any,
    daysSinceLastContact: number
  ): Promise<boolean> {
    const domain = this.getDomain();
    const dashboardUrl = `${this.getPlatformUrl()}/crm`;
    
    const urgencyColor = daysSinceLastContact >= 7 ? '#ef4444' : daysSinceLastContact >= 3 ? '#f59e0b' : '#10b981';
    const urgencyText = daysSinceLastContact >= 7 ? 'URGENT' : daysSinceLastContact >= 3 ? 'Important' : 'Reminder';
    
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, ${urgencyColor} 0%, ${urgencyColor}dd 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
          <h1 style="margin: 0; font-size: 28px; font-weight: bold;">⏰ Follow-Up Reminder</h1>
          <p style="margin: 10px 0 0; font-size: 16px; color: #e2e8f0;">${urgencyText} - Team-IT CRM</p>
        </div>
        
        <div style="background: #f8fafc; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e2e8f0;">
          <p style="font-size: 16px; color: #1e293b; margin: 0 0 20px;">Hello <strong>${userName}</strong>,</p>
          
          <p style="font-size: 16px; color: #475569; line-height: 1.6; margin: 0 0 25px;">
            It's been <strong>${daysSinceLastContact} days</strong> since your last contact with this lead. Time to reconnect and keep the momentum going!
          </p>
          
          <div style="background: white; border-radius: 8px; padding: 25px; border-left: 4px solid ${urgencyColor}; border: 2px solid #e2e8f0; margin: 25px 0;">
            <h2 style="color: #1e293b; margin: 0 0 15px; font-size: 20px;">${client.name} - ${client.company}</h2>
            
            <div style="margin: 15px 0;">
              <p style="margin: 5px 0; color: #64748b;"><strong>Status:</strong> ${client.status}</p>
              <p style="margin: 5px 0; color: #64748b;"><strong>Deal Value:</strong> $${(parseFloat(client.value) || 0).toLocaleString()}</p>
              <p style="margin: 5px 0; color: #64748b;"><strong>Last Contact:</strong> ${daysSinceLastContact} days ago</p>
            </div>
          </div>
          
          <div style="background: ${daysSinceLastContact >= 7 ? '#fee2e2' : '#fef3c7'}; border-left: 4px solid ${urgencyColor}; padding: 15px; margin: 20px 0; border-radius: 4px;">
            <h3 style="color: ${daysSinceLastContact >= 7 ? '#b91c1c' : '#92400e'}; margin: 0 0 10px; font-size: 16px;">
              📞 Suggested Follow-Up Actions:
            </h3>
            <ul style="color: ${daysSinceLastContact >= 7 ? '#b91c1c' : '#92400e'}; margin: 5px 0; padding-left: 20px; line-height: 1.6;">
              <li>Send a personalized follow-up email</li>
              <li>Make a phone call to check their interest</li>
              <li>Share relevant updates or case studies</li>
              <li>Schedule a demo or consultation call</li>
              ${daysSinceLastContact >= 7 ? '<li><strong>Consider this lead at risk - immediate action needed!</strong></li>' : ''}
            </ul>
          </div>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${dashboardUrl}" style="display: inline-block; background: linear-gradient(135deg, ${urgencyColor} 0%, ${urgencyColor}dd 100%); color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; border: 2px solid #ef4444;">
              Take Action Now
            </a>
          </div>
          
          <p style="color: #94a3b8; font-size: 12px; margin: 25px 0 0; text-align: center;">
            This is an automated reminder from Team-IT CRM. Please do not reply to this email.
          </p>
        </div>
      </div>
    `;

    const textContent = `
Follow-Up Reminder - Team-IT CRM

Hello ${userName},

It's been ${daysSinceLastContact} days since your last contact with ${client.name} from ${client.company}.

Lead Details:
- Status: ${client.status}
- Deal Value: $${(parseFloat(client.value) || 0).toLocaleString()}
- Last Contact: ${daysSinceLastContact} days ago

Suggested Actions:
1. Send a personalized follow-up email
2. Make a phone call to check their interest
3. Share relevant updates or case studies
4. Schedule a demo or consultation call

${daysSinceLastContact >= 7 ? 'URGENT: Consider this lead at risk - immediate action needed!' : ''}

Access your CRM dashboard: ${dashboardUrl}
    `;

    console.log(`Sending CRM follow-up reminder to: ${userEmail}`);
    
    return sendEmail({
      to: userEmail,
      from: `Team-IT CRM <crm@${domain}>`,
      subject: `⏰ ${urgencyText} Follow-Up: ${client.name} (${daysSinceLastContact} days)`,
      html,
      text: textContent
    });
  }

  // Send status change notification
  static async sendStatusChangeNotification(
    userEmail: string,
    userName: string,
    client: any,
    oldStatus: string,
    newStatus: string
  ): Promise<boolean> {
    const domain = this.getDomain();
    const dashboardUrl = `${this.getPlatformUrl()}/crm`;
    
    const statusColors: { [key: string]: string } = {
      'lead': '#3b82f6',
      'prospect': '#f59e0b',
      'active': '#10b981',
      'inactive': '#6b7280',
      'not_qualified': '#ef4444'
    };
    
    const statusColor = statusColors[newStatus] || '#6b7280';
    const isPositiveChange = ['lead', 'prospect', 'active'].indexOf(newStatus) > ['lead', 'prospect', 'active'].indexOf(oldStatus);
    
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, ${statusColor} 0%, ${statusColor}dd 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
          <h1 style="margin: 0; font-size: 28px; font-weight: bold;">
            ${isPositiveChange ? '🎉' : '📊'} Status Update
          </h1>
          <p style="margin: 10px 0 0; font-size: 16px; color: #e2e8f0;">Team-IT CRM</p>
        </div>
        
        <div style="background: #f8fafc; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e2e8f0;">
          <p style="font-size: 16px; color: #1e293b; margin: 0 0 20px;">Hello <strong>${userName}</strong>,</p>
          
          <p style="font-size: 16px; color: #475569; line-height: 1.6; margin: 0 0 25px;">
            The status for <strong>${client.name}</strong> has been updated. ${isPositiveChange ? 'Great progress!' : 'Keep tracking this lead.'}
          </p>
          
          <div style="background: white; border-radius: 8px; padding: 25px; border-left: 4px solid ${statusColor}; border: 2px solid #e2e8f0; margin: 25px 0;">
            <h2 style="color: #1e293b; margin: 0 0 15px; font-size: 20px;">${client.name} - ${client.company}</h2>
            
            <div style="display: flex; align-items: center; margin: 20px 0;">
              <span style="background: #f1f5f9; color: #64748b; padding: 8px 16px; border-radius: 20px; font-size: 14px; text-transform: uppercase; font-weight: bold;">
                ${oldStatus}
              </span>
              <span style="margin: 0 15px; color: #64748b; font-size: 18px;">→</span>
              <span style="background: ${statusColor}; color: white; padding: 8px 16px; border-radius: 20px; font-size: 14px; text-transform: uppercase; font-weight: bold;">
                ${newStatus}
              </span>
            </div>
            
            <div style="margin: 15px 0;">
              <p style="margin: 5px 0; color: #64748b;"><strong>Deal Value:</strong> $${(parseFloat(client.value) || 0).toLocaleString()}</p>
              ${client.dealDescription ? `<p style="margin: 5px 0; color: #64748b;"><strong>Deal:</strong> ${client.dealDescription}</p>` : ''}
            </div>
          </div>
          
          ${isPositiveChange ? `
            <div style="background: #dcfce7; border-left: 4px solid #10b981; padding: 15px; margin: 20px 0; border-radius: 4px;">
              <h3 style="color: #059669; margin: 0 0 10px; font-size: 16px;">🎯 Next Steps for Success:</h3>
              <ul style="color: #059669; margin: 5px 0; padding-left: 20px; line-height: 1.6;">
                <li>Maintain regular communication</li>
                <li>Provide value-added content and insights</li>
                <li>Schedule regular check-ins</li>
                <li>Prepare for next stage requirements</li>
              </ul>
            </div>
          ` : ''}
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${dashboardUrl}" style="display: inline-block; background: linear-gradient(135deg, ${statusColor} 0%, ${statusColor}dd 100%); color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; border: 2px solid #3b82f6;">
              View Lead Details
            </a>
          </div>
          
          <p style="color: #94a3b8; font-size: 12px; margin: 25px 0 0; text-align: center;">
            This is an automated notification from Team-IT CRM. Please do not reply to this email.
          </p>
        </div>
      </div>
    `;

    const textContent = `
Status Update - Team-IT CRM

Hello ${userName},

The status for ${client.name} (${client.company}) has been updated.

Status Change: ${oldStatus} → ${newStatus}
Deal Value: $${(parseFloat(client.value) || 0).toLocaleString()}

${isPositiveChange ? 'Great progress! Keep up the momentum.' : 'Continue tracking this lead.'}

Access your CRM dashboard: ${dashboardUrl}
    `;

    console.log(`Sending CRM status change notification to: ${userEmail}`);
    
    return sendEmail({
      to: userEmail,
      from: `Team-IT CRM <crm@${domain}>`,
      subject: `📊 Status Update: ${client.name} is now ${newStatus.toUpperCase()}`,
      html,
      text: textContent
    });
  }

  // Send scheduled reach out reminder
  static async sendReachOutReminderEmail(
    userEmail: string,
    userName: string,
    client: any,
    scheduledDate: Date,
    channel: string,
    notes?: string
  ): Promise<boolean> {
    const domain = this.getDomain();
    const dashboardUrl = `${this.getPlatformUrl()}/crm`;
    
    const formattedDate = scheduledDate.toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
    const formattedTime = scheduledDate.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
    
    const channelIcons: { [key: string]: string } = {
      'email': '📧',
      'call': '📞',
      'whatsapp': '💬',
      'sms': '📱',
      'physical_meet': '🤝'
    };
    
    const channelIcon = channelIcons[channel] || '📞';
    
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
          <h1 style="margin: 0; font-size: 28px; font-weight: bold;">🔔 Reach Out Reminder</h1>
          <p style="margin: 10px 0 0; font-size: 16px; color: #e2e8f0;">Team-IT CRM</p>
        </div>
        
        <div style="background: #f8fafc; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e2e8f0;">
          <p style="font-size: 16px; color: #1e293b; margin: 0 0 20px;">Hello <strong>${userName}</strong>,</p>
          
          <p style="font-size: 16px; color: #475569; line-height: 1.6; margin: 0 0 25px;">
            This is your scheduled reminder to reach out to <strong>${client.name}</strong>. Time to make that connection!
          </p>
          
          <div style="background: white; border-radius: 8px; padding: 25px; border-left: 4px solid #f59e0b; border: 2px solid #e2e8f0; margin: 25px 0;">
            <h2 style="color: #1e293b; margin: 0 0 15px; font-size: 20px;">${client.name} - ${client.company}</h2>
            
            <div style="margin: 15px 0;">
              <p style="margin: 5px 0; color: #64748b;"><strong>Scheduled Date:</strong> ${formattedDate}</p>
              <p style="margin: 5px 0; color: #64748b;"><strong>Scheduled Time:</strong> ${formattedTime}</p>
              <p style="margin: 5px 0; color: #64748b;"><strong>Contact Method:</strong> ${channelIcon} ${channel.replace('_', ' ').toUpperCase()}</p>
              <p style="margin: 5px 0; color: #64748b;"><strong>Deal Value:</strong> $${(parseFloat(client.value) || 0).toLocaleString()}</p>
            </div>
            
            ${notes ? `
              <div style="background: #f1f5f9; padding: 15px; border-radius: 6px; margin: 20px 0;">
                <p style="margin: 0; color: #334155; font-size: 14px;">
                  <strong>Your Notes:</strong> ${notes}
                </p>
              </div>
            ` : ''}
          </div>
          
          <div style="background: #fff7ed; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; border-radius: 4px;">
            <h3 style="color: #92400e; margin: 0 0 10px; font-size: 16px;">${channelIcon} Quick Contact Info:</h3>
            <ul style="color: #92400e; margin: 5px 0; padding-left: 20px; line-height: 1.6;">
              <li><strong>Email:</strong> ${client.email}</li>
              ${client.phone ? `<li><strong>Phone:</strong> ${client.phone}</li>` : ''}
              ${client.company ? `<li><strong>Company:</strong> ${client.company}</li>` : ''}
            </ul>
          </div>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${dashboardUrl}" style="display: inline-block; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; border: 2px solid #f59e0b;">
              Update Contact Results
            </a>
          </div>
          
          <p style="color: #94a3b8; font-size: 12px; margin: 25px 0 0; text-align: center;">
            This is an automated reminder from Team-IT CRM. Please do not reply to this email.
          </p>
        </div>
      </div>
    `;

    const textContent = `
Reach Out Reminder - Team-IT CRM

Hello ${userName},

This is your scheduled reminder to reach out to ${client.name} from ${client.company}.

Scheduled Details:
- Date: ${formattedDate}
- Time: ${formattedTime}
- Contact Method: ${channel.replace('_', ' ').toUpperCase()}
- Deal Value: $${(parseFloat(client.value) || 0).toLocaleString()}

Contact Information:
- Email: ${client.email}
${client.phone ? `- Phone: ${client.phone}` : ''}

${notes ? `Your Notes: ${notes}` : ''}

Access your CRM dashboard: ${dashboardUrl}
    `;

    console.log(`Sending CRM reach out reminder to: ${userEmail}`);
    
    return sendEmail({
      to: userEmail,
      from: `Team-IT CRM <crm@${domain}>`,
      subject: `🔔 Time to Contact: ${client.name} (${channel.replace('_', ' ').toUpperCase()})`,
      html,
      text: textContent
    });
  }

  // Auto-send follow-up reminders based on last contact date
  static async checkAndSendFollowUpReminders(): Promise<void> {
    try {
      console.log('🔍 Checking for CRM follow-up reminders...');
      
      // Get all assigned clients that haven't been contacted recently
      const clients = await storage.getAllClientsForReminders();
      const now = new Date();
      
      for (const client of clients) {
        if (!client.assignedUserId || !client.lastReachedOut) continue;
        
        const lastContact = new Date(client.lastReachedOut);
        const daysSinceContact = Math.floor((now.getTime() - lastContact.getTime()) / (1000 * 60 * 60 * 24));
        
        // Send reminders at 3, 7, and 14 days
        if ([3, 7, 14].includes(daysSinceContact)) {
          const assignee = await storage.getUserById(client.assignedUserId);
          if (assignee && assignee.email) {
            await this.sendFollowUpReminderEmail(
              assignee.email,
              assignee.name,
              client,
              daysSinceContact
            );
            console.log(`📧 Sent ${daysSinceContact}-day follow-up reminder for ${client.name} to ${assignee.email}`);
          }
        }
      }
    } catch (error) {
      console.error('❌ Error checking CRM follow-up reminders:', error);
    }
  }

  // Check for scheduled reach out reminders
  static async checkScheduledReachOuts(): Promise<void> {
    try {
      console.log('🔍 Checking for scheduled CRM reach outs...');
      
      // Check localStorage-like scheduled reach outs (this would be from a database in production)
      // For now, we'll implement this as a placeholder for the scheduler
      const scheduledItems = JSON.parse(process.env.SCHEDULED_REACH_OUTS || '[]');
      const now = new Date();
      
      for (const item of scheduledItems) {
        const scheduledDate = new Date(item.scheduledDate);
        const timeDiff = scheduledDate.getTime() - now.getTime();
        const hoursDiff = timeDiff / (1000 * 60 * 60);
        
        // Send reminder 1 hour before scheduled time
        if (hoursDiff <= 1 && hoursDiff > 0) {
          const user = await storage.getUserById(item.userId);
          const client = await storage.getClientById(item.clientId);
          
          if (user && client && user.email) {
            await this.sendReachOutReminderEmail(
              user.email,
              user.name,
              client,
              scheduledDate,
              item.channel,
              item.notes
            );
            console.log(`📧 Sent reach out reminder for ${client.name} to ${user.email}`);
          }
        }
      }
    } catch (error) {
      console.error('❌ Error checking scheduled reach outs:', error);
    }
  }
}