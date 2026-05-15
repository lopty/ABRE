import { db } from "./db";
import { organizations } from "@shared/schema";
import { eq } from "drizzle-orm";

interface SignatureConfig {
  companyDisplayName?: string | null;
  companyAddress?: string | null;
  companyPhone?: string | null;
  companyWebsite?: string | null;
  logoData?: string | null;
  primaryColor?: string | null;
  socialLinkedin?: string | null;
  socialInstagram?: string | null;
  socialFacebook?: string | null;
  socialTwitter?: string | null;
  socialYoutube?: string | null;
  emailSignatureEnabled?: boolean | null;
}

export function generateEmailSignatureHtml(
  senderName: string,
  senderRole: string,
  config: SignatureConfig
): string {
  if (!config.emailSignatureEnabled) return '';

  const companyName = config.companyDisplayName || 'Al Basel Group';
  const primaryColor = config.primaryColor || '#2563eb';

  const socialLinks: string[] = [];
  if (config.socialLinkedin) {
    socialLinks.push(`<a href="${config.socialLinkedin}" style="color:${primaryColor};text-decoration:none;margin-right:12px;font-size:13px;">LinkedIn</a>`);
  }
  if (config.socialInstagram) {
    socialLinks.push(`<a href="${config.socialInstagram}" style="color:${primaryColor};text-decoration:none;margin-right:12px;font-size:13px;">Instagram</a>`);
  }
  if (config.socialFacebook) {
    socialLinks.push(`<a href="${config.socialFacebook}" style="color:${primaryColor};text-decoration:none;margin-right:12px;font-size:13px;">Facebook</a>`);
  }
  if (config.socialTwitter) {
    socialLinks.push(`<a href="${config.socialTwitter}" style="color:${primaryColor};text-decoration:none;margin-right:12px;font-size:13px;">X (Twitter)</a>`);
  }
  if (config.socialYoutube) {
    socialLinks.push(`<a href="${config.socialYoutube}" style="color:${primaryColor};text-decoration:none;margin-right:12px;font-size:13px;">YouTube</a>`);
  }

  let logoHtml = '';
  if (config.logoData) {
    logoHtml = `<img src="${config.logoData}" alt="${companyName}" style="max-height:50px;max-width:150px;display:block;margin-bottom:10px;" />`;
  }

  let contactLines: string[] = [];
  if (config.companyPhone) {
    contactLines.push(`<span style="color:#666;font-size:13px;">Phone: ${config.companyPhone}</span>`);
  }
  if (config.companyWebsite) {
    contactLines.push(`<a href="${config.companyWebsite}" style="color:${primaryColor};font-size:13px;text-decoration:none;">${config.companyWebsite}</a>`);
  }
  if (config.companyAddress) {
    contactLines.push(`<span style="color:#666;font-size:13px;">${config.companyAddress}</span>`);
  }

  return `
<div style="margin-top:30px;padding-top:20px;border-top:2px solid ${primaryColor};">
  <table cellpadding="0" cellspacing="0" style="font-family:Arial,sans-serif;">
    <tr>
      ${logoHtml ? `<td style="padding-right:15px;vertical-align:top;">${logoHtml}</td>` : ''}
      <td style="vertical-align:top;">
        <div style="font-size:15px;font-weight:bold;color:#333;">${senderName}</div>
        ${senderRole ? `<div style="font-size:13px;color:#666;margin-top:2px;">${senderRole}</div>` : ''}
        <div style="font-size:14px;font-weight:bold;color:${primaryColor};margin-top:4px;">${companyName}</div>
        ${contactLines.length > 0 ? `<div style="margin-top:6px;">${contactLines.join('<br/>')}</div>` : ''}
        ${socialLinks.length > 0 ? `<div style="margin-top:8px;">${socialLinks.join('')}</div>` : ''}
      </td>
    </tr>
  </table>
</div>`;
}

export function generateEmailSignatureText(
  senderName: string,
  senderRole: string,
  config: SignatureConfig
): string {
  if (!config.emailSignatureEnabled) return '';

  const companyName = config.companyDisplayName || 'Al Basel Group';
  const lines: string[] = [
    '',
    '---',
    senderName,
  ];
  if (senderRole && senderRole.trim()) lines.push(senderRole);
  lines.push(companyName);
  if (config.companyPhone) lines.push(`Phone: ${config.companyPhone}`);
  if (config.companyWebsite) lines.push(config.companyWebsite);
  if (config.companyAddress) lines.push(config.companyAddress);

  return lines.join('\n');
}

export async function getOrgSignatureConfig(organizationId: string): Promise<SignatureConfig | null> {
  try {
    const [org] = await db.select().from(organizations).where(eq(organizations.id, organizationId));
    if (!org) return null;
    return {
      companyDisplayName: org.companyDisplayName,
      companyAddress: org.companyAddress,
      companyPhone: org.companyPhone,
      companyWebsite: org.companyWebsite,
      logoData: org.logoData,
      primaryColor: org.primaryColor,
      socialLinkedin: org.socialLinkedin,
      socialInstagram: org.socialInstagram,
      socialFacebook: org.socialFacebook,
      socialTwitter: org.socialTwitter,
      socialYoutube: org.socialYoutube,
      emailSignatureEnabled: org.emailSignatureEnabled,
    };
  } catch (err) {
    console.error('[EmailSignature] Failed to fetch org config:', err);
    return null;
  }
}

export async function getCompanyDisplayName(organizationId: string): Promise<string> {
  try {
    const [org] = await db.select({
      companyDisplayName: organizations.companyDisplayName,
      name: organizations.name,
    }).from(organizations).where(eq(organizations.id, organizationId));
    return org?.companyDisplayName || org?.name || 'Al Basel Group';
  } catch (err) {
    return 'Al Basel Group';
  }
}
