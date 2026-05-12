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

export interface FeatureEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export class FeatureEmailService {
  
  // 1. Aria Workplace Assistant & Health Coach Email
  static getAriaAssistantTemplate(userName: string): FeatureEmailTemplate {
    return {
      subject: `Meet Aria - Your AI Workplace Wellness Assistant 🤖`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%); color: white;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin-bottom: 10px; font-size: 28px;">Meet Aria - Your AI Health Coach! 🧠✨</h1>
            <p style="color: #e9d5ff; font-size: 16px;">Revolutionizing workplace wellness with intelligent assistance</p>
          </div>
          
          <div style="background: #ffffff; padding: 25px; border-radius: 12px; margin-bottom: 25px; border: 2px solid #e2e8f0;">
            <h2 style="color: #1e293b; margin-top: 0; font-size: 22px;">Hi ${userName}! 👋</h2>
            <p style="color: #475569; line-height: 1.6; font-size: 16px;">
              Introducing Aria - your personal AI workplace wellness assistant! Aria understands your work patterns, 
              stress levels, and helps you maintain perfect work-life balance while boosting productivity.
            </p>
          </div>

          <div style="background: #f0fdf4; padding: 20px; border-radius: 8px; border-left: 4px solid #22c55e; margin-bottom: 25px;">
            <h3 style="color: #166534; margin-top: 0; font-size: 18px;">🎯 What Aria Does For You</h3>
            <ul style="color: #14532d; line-height: 1.8; font-size: 15px;">
              <li><strong>Burnout Prevention</strong> - Analyzes workload and suggests breaks</li>
              <li><strong>Smart Task Management</strong> - Optimizes your daily schedule</li>
              <li><strong>Wellness Coaching</strong> - Provides health tips and reminders</li>
              <li><strong>Stress Monitoring</strong> - Tracks emotional well-being patterns</li>
              <li><strong>Anonymous Reporting</strong> - Safe space for workplace concerns</li>
            </ul>
          </div>

          <div style="background: #fff7ed; padding: 20px; border-radius: 8px; border-left: 4px solid #f97316; margin-bottom: 25px;">
            <h3 style="color: #9a3412; margin-top: 0; font-size: 18px;">🚀 Start Your Wellness Journey</h3>
            <p style="color: #7c2d12; line-height: 1.8; font-size: 15px;">
              Chat with Aria today! She learns from your conversations to provide increasingly personalized 
              wellness guidance and workplace insights. Your mental health matters, and Aria is here to help.
            </p>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.albaselrealestate.ae/problem-log" style="background: #22c55e; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold; font-size: 16px;">
              Chat with Aria Now
            </a>
          </div>

          <div style="text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 30px;">
            <p style="color: #cbd5e1; font-size: 14px; margin-bottom: 5px;">Your wellness is our priority</p>
            <p style="color: #cbd5e1; font-size: 12px;">Al Basel Real Estate Brokers • support@albaselrealestate.ae</p>
          </div>
        </div>
      `,
      text: `Hi ${userName}! Meet Aria - your AI workplace wellness assistant. Chat with her for personalized health coaching and burnout prevention: https://app.albaselrealestate.ae/problem-log`
    };
  }

  // 2. Marketplace Email
  static getMarketplaceTemplate(userName: string): FeatureEmailTemplate {
    return {
      subject: `Discover our Marketplace - Boost Your Productivity! 🛒`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: linear-gradient(135deg, #06b6d4 0%, #0891b2 100%); color: white;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin-bottom: 10px; font-size: 28px;">Marketplace Magic! 🛍️✨</h1>
            <p style="color: #a5f3fc; font-size: 16px;">Your personal toolkit for enhanced productivity</p>
          </div>
          
          <div style="background: #ffffff; padding: 25px; border-radius: 12px; margin-bottom: 25px; border: 2px solid #e2e8f0;">
            <h2 style="color: #1e293b; margin-top: 0; font-size: 22px;">Hi ${userName}! 🛒</h2>
            <p style="color: #475569; line-height: 1.6; font-size: 16px;">
              Our Marketplace is your gateway to enhanced productivity! Discover tools, 
              add-ons, and integrations designed specifically for your workflow and preferences.
            </p>
          </div>

          <div style="background: #faf5ff; padding: 20px; border-radius: 8px; border-left: 4px solid #a855f7; margin-bottom: 25px;">
            <h3 style="color: #6b21a8; margin-top: 0; font-size: 18px;">🎪 Categories to Explore</h3>
            <ul style="color: #581c87; line-height: 1.8; font-size: 15px;">
              <li><strong>Productivity Tools</strong> - Calendar sync, time trackers, focus apps</li>
              <li><strong>Entertainment</strong> - Team games, music, relaxation tools</li>
              <li><strong>Accounting & Finance</strong> - Expense tracking, budgeting tools</li>
              <li><strong>Motivation</strong> - Goal setting, achievement trackers</li>
              <li><strong>Wellness</strong> - Health reminders, exercise apps, mindfulness</li>
            </ul>
          </div>

          <div style="background: #fffbeb; padding: 20px; border-radius: 8px; border-left: 4px solid #fbbf24; margin-bottom: 25px;">
            <h3 style="color: #92400e; margin-top: 0; font-size: 18px;">🌟 Personalized Experience</h3>
            <p style="color: #78350f; line-height: 1.8; font-size: 15px;">
              Install only what YOU need! Each tool is user-specific, so you can customize your 
              workspace without affecting your teammates. Build your perfect productivity environment.
            </p>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.albaselrealestate.ae/marketplace" style="background: #a855f7; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold; font-size: 16px;">
              Explore Marketplace
            </a>
          </div>

          <div style="text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 30px;">
            <p style="color: #cbd5e1; font-size: 14px; margin-bottom: 5px;">Customize your productivity toolkit</p>
            <p style="color: #cbd5e1; font-size: 12px;">Al Basel Real Estate Brokers • support@albaselrealestate.ae</p>
          </div>
        </div>
      `,
      text: `Hi ${userName}! Discover our Marketplace for productivity tools, entertainment, accounting, and wellness apps: https://app.albaselrealestate.ae/marketplace`
    };
  }

  // 3. Gamification Email
  static getGamificationTemplate(userName: string): FeatureEmailTemplate {
    return {
      subject: `Level Up Your Work Game! 🎮 Gamification`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: white;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin-bottom: 10px; font-size: 28px;">Game On! 🎮⚡</h1>
            <p style="color: #fed7aa; font-size: 16px;">Turn your work into an exciting adventure</p>
          </div>
          
          <div style="background: #ffffff; padding: 25px; border-radius: 12px; margin-bottom: 25px; border: 2px solid #e2e8f0;">
            <h2 style="color: #1e293b; margin-top: 0; font-size: 22px;">Hi ${userName}! 🏆</h2>
            <p style="color: #475569; line-height: 1.6; font-size: 16px;">
              Transform boring tasks into exciting challenges! Our gamification system turns your 
              daily work into an engaging experience with points, achievements, and friendly competition.
            </p>
          </div>

          <div style="background: #fef2f2; padding: 20px; border-radius: 8px; border-left: 4px solid #ef4444; margin-bottom: 25px;">
            <h3 style="color: #991b1b; margin-top: 0; font-size: 18px;">🎯 Game Features</h3>
            <ul style="color: #7f1d1d; line-height: 1.8; font-size: 15px;">
              <li><strong>Points & Rewards</strong> - Earn points for completed tasks</li>
              <li><strong>Leaderboards</strong> - Compete with teammates in friendly rivalry</li>
              <li><strong>Achievements</strong> - Unlock badges for milestones and goals</li>
              <li><strong>Team Challenges</strong> - Collaborate in group competitions</li>
              <li><strong>Level Progression</strong> - Advance through experience levels</li>
            </ul>
          </div>

          <div style="background: #f0fdf4; padding: 20px; border-radius: 8px; border-left: 4px solid #10b981; margin-bottom: 25px;">
            <h3 style="color: #166534; margin-top: 0; font-size: 18px;">🚀 Why Gamification Works</h3>
            <p style="color: #14532d; line-height: 1.8; font-size: 15px;">
              Research shows gamification increases productivity by 90%! Stay motivated, 
              track progress visually, and celebrate achievements with your team. Work becomes play!
            </p>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.albaselrealestate.ae/games" style="background: #ef4444; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold; font-size: 16px;">
              Start Playing Now!
            </a>
          </div>

          <div style="text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 30px;">
            <p style="color: #cbd5e1; font-size: 14px; margin-bottom: 5px;">Make work fun and rewarding</p>
            <p style="color: #cbd5e1; font-size: 12px;">Al Basel Real Estate Brokers • support@albaselrealestate.ae</p>
          </div>
        </div>
      `,
      text: `Hi ${userName}! Level up your work with gamification. Earn points, compete on leaderboards, and unlock achievements: https://app.albaselrealestate.ae/games`
    };
  }

  // 4. In-App Chat Email
  static getInAppChatTemplate(userName: string): FeatureEmailTemplate {
    return {
      subject: `Stay Connected! 💬 In-App Messaging`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin-bottom: 10px; font-size: 28px;">Stay Connected! 💬🌐</h1>
            <p style="color: #a7f3d0; font-size: 16px;">Seamless communication for better teamwork</p>
          </div>
          
          <div style="background: #ffffff; padding: 25px; border-radius: 12px; margin-bottom: 25px; border: 2px solid #e2e8f0;">
            <h2 style="color: #1e293b; margin-top: 0; font-size: 22px;">Hi ${userName}! 📱</h2>
            <p style="color: #475569; line-height: 1.6; font-size: 16px;">
              Communication is the foundation of great teamwork! Our in-app messaging system 
              keeps you connected with your colleagues, making collaboration effortless and instant.
            </p>
          </div>

          <div style="background: #eff6ff; padding: 20px; border-radius: 8px; border-left: 4px solid #3b82f6; margin-bottom: 25px;">
            <h3 style="color: #1e40af; margin-top: 0; font-size: 18px;">💡 Chat Features</h3>
            <ul style="color: #1e3a8a; line-height: 1.8; font-size: 15px;">
              <li><strong>Instant Messaging</strong> - Real-time conversations with team members</li>
              <li><strong>Group Chats</strong> - Create channels for projects and departments</li>
              <li><strong>File Sharing</strong> - Share documents, images, and resources</li>
              <li><strong>Message History</strong> - Access past conversations and decisions</li>
              <li><strong>Notification Control</strong> - Stay informed without distractions</li>
            </ul>
          </div>

          <div style="background: #faf5ff; padding: 20px; border-radius: 8px; border-left: 4px solid #a855f7; margin-bottom: 25px;">
            <h3 style="color: #6b21a8; margin-top: 0; font-size: 18px;">🔧 Productivity Benefits</h3>
            <p style="color: #581c87; line-height: 1.8; font-size: 15px;">
              Reduce email clutter, get instant feedback, resolve issues faster, and build 
              stronger team relationships. Everything you need for effective communication is built right in!
            </p>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.albaselrealestate.ae/messages" style="background: #3b82f6; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold; font-size: 16px;">
              Start Chatting
            </a>
          </div>

          <div style="text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 30px;">
            <p style="color: #cbd5e1; font-size: 14px; margin-bottom: 5px;">Better communication, better results</p>
            <p style="color: #cbd5e1; font-size: 12px;">Al Basel Real Estate Brokers • support@albaselrealestate.ae</p>
          </div>
        </div>
      `,
      text: `Hi ${userName}! Stay connected with in-app messaging. Instant chat, group channels, and file sharing: https://app.albaselrealestate.ae/messages`
    };
  }

  // 5. Team Intelligence Performance Email
  static getTeamIntelligenceTemplate(userName: string): FeatureEmailTemplate {
    return {
      subject: `Unlock Team Intelligence! 📊 Performance Analytics`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: linear-gradient(135deg, #dc2626 0%, #991b1b 100%); color: white;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin-bottom: 10px; font-size: 28px;">Team Intelligence Unleashed! 🧠📈</h1>
            <p style="color: #fecaca; font-size: 16px;">Data-driven insights for peak performance</p>
          </div>
          
          <div style="background: #ffffff; padding: 25px; border-radius: 12px; margin-bottom: 25px; border: 2px solid #e2e8f0;">
            <h2 style="color: #1e293b; margin-top: 0; font-size: 22px;">Hi ${userName}! 🎯</h2>
            <p style="color: #475569; line-height: 1.6; font-size: 16px;">
              Transform your team with intelligent performance analytics! Get deep insights into 
              productivity patterns, identify strengths, and optimize workflows for maximum efficiency.
            </p>
          </div>

          <div style="background: #fffbeb; padding: 20px; border-radius: 8px; border-left: 4px solid #f59e0b; margin-bottom: 25px;">
            <h3 style="color: #92400e; margin-top: 0; font-size: 18px;">📊 Analytics Features</h3>
            <ul style="color: #78350f; line-height: 1.8; font-size: 15px;">
              <li><strong>Performance Dashboards</strong> - Real-time team and individual metrics</li>
              <li><strong>Productivity Trends</strong> - Track performance over time</li>
              <li><strong>Task Completion Rates</strong> - Monitor project progress</li>
              <li><strong>Resource Utilization</strong> - Optimize workload distribution</li>
              <li><strong>Predictive Insights</strong> - Forecast team performance</li>
            </ul>
          </div>

          <div style="background: #f0fdf4; padding: 20px; border-radius: 8px; border-left: 4px solid #22c55e; margin-bottom: 25px;">
            <h3 style="color: #166534; margin-top: 0; font-size: 18px;">⚡ Smart Recommendations</h3>
            <p style="color: #14532d; line-height: 1.8; font-size: 15px;">
              Our AI analyzes patterns and provides actionable recommendations to boost productivity, 
              improve team collaboration, and achieve better work-life balance. Intelligence meets intuition!
            </p>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="https://app.albaselrealestate.ae/analytics" style="background: #f59e0b; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold; font-size: 16px;">
              View Analytics Now
            </a>
          </div>

          <div style="text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 30px;">
            <p style="color: #cbd5e1; font-size: 14px; margin-bottom: 5px;">Intelligent insights for intelligent teams</p>
            <p style="color: #cbd5e1; font-size: 12px;">Al Basel Real Estate Brokers • support@albaselrealestate.ae</p>
          </div>
        </div>
      `,
      text: `Hi ${userName}! Unlock team intelligence with performance analytics. Get insights, trends, and AI recommendations: https://app.albaselrealestate.ae/analytics`
    };
  }

  // Send feature emails in sequence (called by scheduler)
  async sendFeatureEmail(emailIndex: number) {
    console.log(`📧 Sending feature email ${emailIndex + 1}/5...`);
    
    try {
      // Get all active users
      const users = await storage.getAllUsers();
      let emailsSent = 0;
      let emailsFailed = 0;

      for (const user of users) {
        try {
          let template: FeatureEmailTemplate | null = null;
          
          // Select email template based on index
          switch (emailIndex) {
            case 0:
              template = FeatureEmailService.getAriaAssistantTemplate(user.name);
              break;
            case 1:
              template = FeatureEmailService.getMarketplaceTemplate(user.name);
              break;
            case 2:
              template = FeatureEmailService.getGamificationTemplate(user.name);
              break;
            case 3:
              template = FeatureEmailService.getInAppChatTemplate(user.name);
              break;
            case 4:
              template = FeatureEmailService.getTeamIntelligenceTemplate(user.name);
              break;
            default:
              continue;
          }

          if (template && user.email) {
            const result = await mg.messages.create(domain, {
              from: `Al Basel Real Estate Brokers <features@albaselrealestate.ae>`,
              to: user.email,
              subject: template.subject,
              text: template.text,
              html: template.html
            });

            console.log(`✅ Feature email ${emailIndex + 1} sent to ${user.email}: ${result.id}`);
            emailsSent++;
          }
        } catch (error) {
          console.error(`❌ Failed to send feature email ${emailIndex + 1} to ${user.email}:`, error);
          emailsFailed++;
        }
      }

      const emailType = ['Aria Assistant', 'Marketplace', 'Gamification', 'In-App Chat', 'Team Intelligence'][emailIndex];
      console.log(`📊 Feature email campaign "${emailType}" completed: ${emailsSent} sent, ${emailsFailed} failed`);
      
    } catch (error) {
      console.error(`❌ Feature email campaign ${emailIndex + 1} failed:`, error);
    }
  }
}

export const featureEmailService = new FeatureEmailService();