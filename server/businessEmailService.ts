import Imap from 'imap';
import { simpleParser } from 'mailparser';
import nodemailer from 'nodemailer';
import crypto from 'crypto';
import { db } from './db';
import { businessEmailConfigs, emailMessages, clients, emailTracking } from '@shared/schema';
import { eq, and, desc, ilike, sql } from 'drizzle-orm';

interface EmailConfig {
  id: string;
  emailAddress: string;
  displayName?: string;
  imapHost: string;
  imapPort: number;
  imapSecure: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  username: string;
  password: string;
  organizationId: string;
}

interface SendEmailParams {
  to: string;
  subject: string;
  text?: string;
  html?: string;
  replyTo?: string;
  inReplyTo?: string;
  references?: string;
  attachments?: { filename: string; data: Buffer; contentType: string }[];
  cc?: string[];
  bcc?: string[];
  campaignType?: string;
  campaignName?: string;
}

export class BusinessEmailService {
  private config: EmailConfig;

  constructor(config: EmailConfig) {
    this.config = config;
  }

  async testConnection(): Promise<{ imap: boolean; smtp: boolean; error?: string }> {
    const result = { imap: false, smtp: false, error: undefined as string | undefined };

    try {
      await this.testImapConnection();
      result.imap = true;
    } catch (error: any) {
      result.error = `IMAP: ${error.message}`;
    }

    try {
      await this.testSmtpConnection();
      result.smtp = true;
    } catch (error: any) {
      result.error = result.error ? `${result.error}, SMTP: ${error.message}` : `SMTP: ${error.message}`;
    }

    return result;
  }

  private testImapConnection(): Promise<void> {
    return new Promise((resolve, reject) => {
      const imap = new Imap({
        user: this.config.username,
        password: this.config.password,
        host: this.config.imapHost,
        port: this.config.imapPort,
        tls: this.config.imapSecure,
        tlsOptions: { rejectUnauthorized: false },
        connTimeout: 10000,
        authTimeout: 10000,
      });

      imap.once('ready', () => {
        imap.end();
        resolve();
      });

      imap.once('error', (err: Error) => {
        reject(err);
      });

      imap.connect();
    });
  }

  private testSmtpConnection(): Promise<void> {
    return new Promise(async (resolve, reject) => {
      try {
        const transporter = nodemailer.createTransport({
          host: this.config.smtpHost,
          port: this.config.smtpPort,
          secure: this.config.smtpSecure,
          auth: {
            user: this.config.username,
            pass: this.config.password,
          },
          tls: { rejectUnauthorized: false },
          connectionTimeout: 10000,
        });

        await transporter.verify();
        resolve();
      } catch (error) {
        reject(error);
      }
    });
  }

  // Inline-style all <img> tags so Gmail (which strips <style> blocks) still constrains them
  private inlineImageStyles(html: string): string {
    return html.replace(/<img(\s[^>]*)?>/gi, (match, attrs = '') => {
      // Already has a style attribute — inject max-width into it
      if (/\bstyle\s*=/i.test(attrs)) {
        return match.replace(
          /\bstyle\s*=\s*"([^"]*)"/i,
          (_m, existing) =>
            `style="${existing};max-width:100%!important;height:auto!important;display:block;border-radius:6px;margin:12px 0;"`
        );
      }
      // No style attribute — add one
      return `<img${attrs} style="max-width:100%!important;height:auto!important;display:block;border-radius:6px;margin:12px 0;">`;
    });
  }

  // Extract base64 data-URL images from HTML and convert to CID inline attachments
  private extractInlineImages(html: string): { html: string; inlineAttachments: any[] } {
    const inlineAttachments: any[] = [];
    let index = 0;
    // Match just the src attribute value — simple and reliable regardless of tag structure
    const patchedHtml = html.replace(/src="(data:image\/([^;]+);base64,([^"]+))"/gi,
      (_match, _fullDataUrl, mimeSubtype, base64Data) => {
        const cid = `inline-image-${index}@albasel`;
        const ext = mimeSubtype.split('+')[0] || 'png';
        inlineAttachments.push({
          filename: `image${index + 1}.${ext}`,
          content: Buffer.from(base64Data, 'base64'),
          contentType: `image/${mimeSubtype}`,
          cid,
          contentDisposition: 'inline',
        });
        index++;
        return `src="cid:${cid}"`;
      }
    );
    return { html: patchedHtml, inlineAttachments };
  }

  async sendEmail(params: SendEmailParams): Promise<{ success: boolean; messageId?: string; error?: string }> {
    try {
      console.log(`[BusinessEmail] Sending email to ${params.to} via ${this.config.smtpHost}:${this.config.smtpPort}`);
      
      const transporter = nodemailer.createTransport({
        host: this.config.smtpHost,
        port: this.config.smtpPort,
        secure: this.config.smtpSecure,
        auth: {
          user: this.config.username,
          pass: this.config.password,
        },
        tls: { rejectUnauthorized: false },
      });

      // Convert any base64 data-URL images to CID inline attachments (fallback safety)
      let finalHtml = params.html;
      let inlineAttachments: any[] = [];
      if (finalHtml && finalHtml.includes('data:image')) {
        const extracted = this.extractInlineImages(finalHtml);
        finalHtml = extracted.html;
        inlineAttachments = extracted.inlineAttachments;
      }

      // Stamp inline styles on every <img> so Gmail can't strip them via <style> removal
      if (finalHtml) finalHtml = this.inlineImageStyles(finalHtml);

      // Wrap in a professional 600px email template so images and content
      // never overflow and the email looks polished on all clients
      if (finalHtml && !finalHtml.trimStart().startsWith('<!DOCTYPE')) {
        const senderName = this.config.displayName || 'Al Basel Group';
        finalHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>${params.subject || 'Message'}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f4;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f4;padding:24px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
          <!-- Header -->
          <tr>
            <td style="background-color:#1a1a2e;padding:20px 32px;">
              <span style="color:#ffffff;font-size:18px;font-weight:700;letter-spacing:0.5px;">${senderName}</span>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:32px;color:#1a1a1a;font-size:15px;line-height:1.7;">
              <style>
                img { max-width: 100% !important; height: auto !important; display: block; border-radius: 6px; margin: 12px 0; }
                p { margin: 0 0 12px 0; }
                a { color: #4f46e5; }
              </style>
              ${finalHtml}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color:#f9f9f9;padding:16px 32px;border-top:1px solid #eeeeee;">
              <p style="margin:0;font-size:12px;color:#888888;text-align:center;">
                This email was sent by ${senderName} &bull; Please do not reply if you do not wish to receive further emails.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
      }

      // Inject 1×1 tracking pixel for open-rate tracking
      const trackingPixelId = crypto.randomUUID();
      const _pixelHost = (process.env.REPLIT_DEV_DOMAIN || '').replace(/^https?:\/\//, '');
      if (_pixelHost && finalHtml) {
        const _pixelUrl = `https://${_pixelHost}/api/t/${trackingPixelId}.gif`;
        const _pixelImg = `<img src="${_pixelUrl}" width="1" height="1" alt="" style="display:none;opacity:0;position:absolute;pointer-events:none;" />`;
        finalHtml = finalHtml.includes('</body>')
          ? finalHtml.replace('</body>', `${_pixelImg}</body>`)
          : finalHtml + _pixelImg;
      }

      const mailOptions: any = {
        from: this.config.displayName 
          ? `"${this.config.displayName}" <${this.config.emailAddress}>`
          : this.config.emailAddress,
        to: params.to,
        subject: params.subject,
        text: params.text,
        html: finalHtml,
        replyTo: params.replyTo,
      };

      if (params.cc?.length) mailOptions.cc = params.cc.join(', ');
      if (params.bcc?.length) mailOptions.bcc = params.bcc.join(', ');

      if (params.inReplyTo) {
        mailOptions.inReplyTo = params.inReplyTo;
        mailOptions.references = params.references || params.inReplyTo;
      }

      // Merge file attachments + CID inline images
      const fileAttachments = (params.attachments || []).map(att => ({
        filename: att.filename,
        content: att.data,
        contentType: att.contentType,
      }));
      if (fileAttachments.length > 0 || inlineAttachments.length > 0) {
        mailOptions.attachments = [...fileAttachments, ...inlineAttachments];
      }

      console.log(`[BusinessEmail] Mail options: from=${mailOptions.from}, subject=${params.subject}${params.inReplyTo ? ', threading to: ' + params.inReplyTo : ''}${params.attachments?.length ? ', attachments: ' + params.attachments.length : ''}`);
      const info = await transporter.sendMail(mailOptions);
      console.log(`[BusinessEmail] Email sent successfully! MessageId: ${info.messageId}, Response: ${info.response}`);

      await db.insert(emailMessages).values({
        configId: this.config.id,
        organizationId: this.config.organizationId,
        messageId: info.messageId || `sent-${Date.now()}`,
        inReplyTo: params.inReplyTo || undefined,
        references: params.references || params.inReplyTo || undefined,
        fromEmail: this.config.emailAddress,
        fromName: this.config.displayName || undefined,
        toEmail: params.to,
        subject: params.subject || undefined,
        bodyText: params.text || undefined,
        bodyHtml: params.html || undefined,
        sentAt: new Date(),
        isRead: true,
        isInbound: false,
      });

      // Insert email tracking record for open/bounce analytics
      if (_pixelHost) {
        try {
          await db.insert(emailTracking).values({
            organizationId: this.config.organizationId,
            emailMessageId: info.messageId || undefined,
            recipientEmail: params.to,
            trackingPixelId,
            campaignType: params.campaignType || 'general',
            campaignName: params.campaignName || undefined,
          });
        } catch (trackErr) {
          console.warn('[BusinessEmail] Tracking record insert failed (non-blocking):', trackErr);
        }
      }

      return { success: true, messageId: info.messageId };
    } catch (error: any) {
      console.error('Failed to send email:', error);
      return { success: false, error: error.message };
    }
  }

  async syncInbox(maxMessages: number = 50): Promise<{ synced: number; error?: string }> {
    let totalSynced = 0;
    const foldersToSync = ['INBOX', 'Spam', 'Junk', '[Gmail]/Spam', 'INBOX.Spam', 'INBOX.Junk'];

    for (const folder of foldersToSync) {
      try {
        const result = await this.syncFolder(folder, maxMessages);
        totalSynced += result.synced;
      } catch (err: any) {
        if (folder === 'INBOX') {
          return { synced: 0, error: err.message };
        }
      }
    }

    return { synced: totalSynced };
  }

  private syncFolder(folderName: string, maxMessages: number): Promise<{ synced: number; error?: string }> {
    return new Promise((resolve) => {
      const imap = new Imap({
        user: this.config.username,
        password: this.config.password,
        host: this.config.imapHost,
        port: this.config.imapPort,
        tls: this.config.imapSecure,
        tlsOptions: { rejectUnauthorized: false },
      });

      let synced = 0;

      imap.once('ready', () => {
        imap.openBox(folderName, true, (err, box) => {
          if (err) {
            imap.end();
            if (folderName !== 'INBOX') {
              return resolve({ synced: 0 });
            }
            return resolve({ synced: 0, error: err.message });
          }

          const totalMessages = box.messages.total;
          if (totalMessages === 0) {
            imap.end();
            return resolve({ synced: 0 });
          }

          const start = Math.max(1, totalMessages - maxMessages + 1);
          const fetchRange = `${start}:${totalMessages}`;

          const fetch = imap.seq.fetch(fetchRange, {
            bodies: '',
            struct: true,
          });

          const normalizedFolder = folderName.toLowerCase().includes('spam') || folderName.toLowerCase().includes('junk') ? 'SPAM' : 'INBOX';

          fetch.on('message', (msg: any) => {
            msg.on('body', (stream: any) => {
              simpleParser(stream, async (parseErr, parsed) => {
                if (parseErr) {
                  console.error('Email parse error:', parseErr);
                  return;
                }

                try {
                  const messageId = parsed.messageId || `${Date.now()}-${Math.random()}`;
                  
                  const existing = await db.select()
                    .from(emailMessages)
                    .where(and(
                      eq(emailMessages.configId, this.config.id),
                      eq(emailMessages.messageId, messageId)
                    ))
                    .limit(1);

                  if (existing.length === 0) {
                    const fromEmail = parsed.from?.value?.[0]?.address || 'unknown';
                    const fromName = parsed.from?.value?.[0]?.name || undefined;

                    // ── Bounce detection ─────────────────────────────────────
                    const isBounce = (
                      /mailer-daemon@|postmaster@/i.test(fromEmail) ||
                      /\b(mail delivery failed|undeliverable|delivery status notification|delivery failure|returned mail|failed delivery)\b/i.test(parsed.subject || '')
                    );
                    if (isBounce) {
                      const bodyText = parsed.text || '';
                      const bounceMatch = bodyText.match(
                        /(?:failed to reach|could not be delivered|delivery failure for|undeliverable to|Final-Recipient:.*?rfc822;)\s*<?([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})>?/i
                      );
                      if (bounceMatch) {
                        const bouncedAddr = bounceMatch[1].toLowerCase();
                        try {
                          await db.execute(sql`
                            UPDATE clients
                            SET email_bounced = TRUE, email_bounced_at = NOW()
                            WHERE organization_id = ${this.config.organizationId}
                            AND LOWER(email) = ${bouncedAddr}
                            AND (email_bounced IS NULL OR email_bounced = FALSE)
                          `);
                          await db.execute(sql`
                            UPDATE email_tracking
                            SET bounced = TRUE, bounced_at = NOW(),
                                bounce_reason = ${(parsed.subject || 'Bounce notification').substring(0, 255)}
                            WHERE organization_id = ${this.config.organizationId}
                            AND LOWER(recipient_email) = ${bouncedAddr}
                            AND bounced = FALSE
                          `);
                          console.log(`[BusinessEmail] Bounce detected and flagged: ${bouncedAddr}`);
                        } catch (bounceErr) {
                          console.warn('[BusinessEmail] Bounce flag update failed:', bounceErr);
                        }
                      }
                    }
                    // ── end bounce detection ─────────────────────────────────

                    const linkedClient = await this.findClientByEmail(fromEmail);

                    const parsedInReplyTo = parsed.inReplyTo ? (typeof parsed.inReplyTo === 'string' ? parsed.inReplyTo : (parsed.inReplyTo as any)?.text || String(parsed.inReplyTo)) : undefined;
                    const parsedReferences = parsed.references ? (Array.isArray(parsed.references) ? parsed.references.join(' ') : String(parsed.references)) : undefined;

                    await db.insert(emailMessages).values({
                      configId: this.config.id,
                      organizationId: this.config.organizationId,
                      messageId,
                      inReplyTo: parsedInReplyTo,
                      references: parsedReferences,
                      fromEmail,
                      fromName,
                      toEmail: this.config.emailAddress,
                      subject: parsed.subject || undefined,
                      bodyText: parsed.text || undefined,
                      bodyHtml: parsed.html || undefined,
                      sentAt: parsed.date || new Date(),
                      isRead: false,
                      isInbound: true,
                      folder: normalizedFolder,
                      linkedClientId: linkedClient?.id || undefined,
                    });

                    synced++;
                  }
                } catch (dbErr) {
                  console.error('Failed to save email:', dbErr);
                }
              });
            });
          });

          fetch.once('error', (fetchErr: Error) => {
            console.error('Fetch error:', fetchErr);
          });

          fetch.once('end', () => {
            imap.end();
            setTimeout(() => resolve({ synced }), 1000);
          });
        });
      });

      imap.once('error', (err: Error) => {
        if (folderName !== 'INBOX') {
          resolve({ synced: 0 });
        } else {
          resolve({ synced: 0, error: err.message });
        }
      });

      imap.connect();
    });
  }

  private async findClientByEmail(email: string) {
    const results = await db.select()
      .from(clients)
      .where(and(
        eq(clients.organizationId, this.config.organizationId),
        ilike(clients.email, email)
      ))
      .limit(1);

    return results[0] || null;
  }
}

export async function getBusinessEmailConfig(organizationId: string, userId?: string) {
  // userId is now required for per-user email configs
  if (!userId) {
    console.warn('getBusinessEmailConfig called without userId - returning null for security');
    return null;
  }
  
  const configs = await db.select()
    .from(businessEmailConfigs)
    .where(and(
      eq(businessEmailConfigs.organizationId, organizationId),
      eq(businessEmailConfigs.userId, userId),
      eq(businessEmailConfigs.isActive, true)
    ))
    .limit(1);
  return configs[0] || null;
}

export async function createBusinessEmailService(organizationId: string, userId?: string): Promise<BusinessEmailService | null> {
  const config = await getBusinessEmailConfig(organizationId, userId);
  if (!config) return null;

  return new BusinessEmailService({
    id: config.id,
    emailAddress: config.emailAddress,
    displayName: config.displayName || undefined,
    imapHost: config.imapHost,
    imapPort: config.imapPort,
    imapSecure: config.imapSecure,
    smtpHost: config.smtpHost,
    smtpPort: config.smtpPort,
    smtpSecure: config.smtpSecure,
    username: config.username,
    password: config.password,
    organizationId: config.organizationId,
  });
}

// Create email service for a specific user
export async function createUserBusinessEmailService(organizationId: string, userId: string): Promise<BusinessEmailService | null> {
  return createBusinessEmailService(organizationId, userId);
}

export async function getEmailConversationHistory(organizationId: string, clientEmail: string, limit: number = 20) {
  const messages = await db.select()
    .from(emailMessages)
    .where(and(
      eq(emailMessages.organizationId, organizationId),
      ilike(emailMessages.fromEmail, clientEmail)
    ))
    .orderBy(desc(emailMessages.sentAt))
    .limit(limit);

  const sentMessages = await db.select()
    .from(emailMessages)
    .where(and(
      eq(emailMessages.organizationId, organizationId),
      ilike(emailMessages.toEmail, clientEmail)
    ))
    .orderBy(desc(emailMessages.sentAt))
    .limit(limit);

  const allMessages = [...messages, ...sentMessages]
    .sort((a, b) => new Date(b.sentAt || 0).getTime() - new Date(a.sentAt || 0).getTime())
    .slice(0, limit);

  return allMessages;
}
