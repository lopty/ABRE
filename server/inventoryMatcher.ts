import { db } from "./db";
import { inventory, clients } from "@shared/schema";
import { eq, and, sql } from "drizzle-orm";
import OpenAI from "openai";

export interface LeadPreferences {
  bedrooms?: number;
  bedroomsFlexible?: boolean;
  propertyType?: string;
  propertyTypes?: string[];
  area?: string;
  preferredAreas?: string[];
  city?: string;
  maxBudget?: number;
  minBudget?: number;
  currency?: string;
  priceType?: string; // 'rent' or 'sale'
  minSize?: number;
  maxSize?: number;
  keywords?: string[];
  lifestyle?: string[];
  mustHaveFeatures?: string[];
  dealStage?: string;
  urgency?: string;
  confidence: number;
}

export interface MatchedProperty {
  id: string;
  title: string;
  type: string;
  subType?: string;
  area?: string;
  city?: string;
  price?: string;
  currency?: string;
  priceType?: string;
  bedrooms?: number;
  bathrooms?: number;
  sizeSqft?: string;
  description?: string;
  developer?: string;
  projectName?: string;
  features?: string[];
  images?: string[];
  sourceUrl?: string;
  matchScore: number;
  matchReasons: string[];
}

const NEARBY_AREAS: Record<string, string[]> = {
  'downtown': ['business bay', 'difc', 'city walk', 'zabeel'],
  'business bay': ['downtown', 'difc', 'al quoz'],
  'dubai marina': ['jbr', 'jlt', 'bluewaters', 'emaar beachfront'],
  'jbr': ['dubai marina', 'bluewaters', 'palm jumeirah'],
  'palm jumeirah': ['jbr', 'dubai marina', 'bluewaters', 'emaar beachfront'],
  'jlt': ['dubai marina', 'jvc', 'al furjan'],
  'jvc': ['jlt', 'al furjan', 'motor city', 'sports city'],
  'dubai hills': ['al barsha', 'arabian ranches', 'town square'],
  'arabian ranches': ['dubai hills', 'motor city', 'town square'],
  'creek harbour': ['downtown', 'zabeel', 'meydan'],
  'meydan': ['creek harbour', 'downtown', 'business bay'],
  'silicon oasis': ['production city', 'al quoz'],
  'jumeirah': ['city walk', 'la mer', 'al barsha'],
  'al barsha': ['dubai hills', 'jumeirah', 'jvc'],
  'damac hills': ['town square', 'arabian ranches', 'motor city'],
};

export function extractLeadPreferences(lead: any, dealDescription?: string, notes?: string): LeadPreferences {
  const prefs: LeadPreferences = { confidence: 0 };
  const searchText = [
    dealDescription || '',
    notes || '',
    lead?.dealDescription || '',
    lead?.notes || '',
    lead?.tags ? (lead.tags as string[]).join(' ') : '',
  ].join(' ').toLowerCase();

  if (!searchText.trim()) {
    if (lead?.value) {
      const dealVal = parseFloat(String(lead.value));
      if (dealVal > 0) {
        prefs.maxBudget = dealVal;
        prefs.currency = lead.currency || 'AED';
        prefs.priceType = inferPriceTypeFromValue(dealVal, lead.currency || 'AED');
        prefs.confidence = 0.3;
      }
    }
    return prefs;
  }

  const bedroomMatch = searchText.match(/(\d+)\s*(?:bed(?:room)?s?|br|bhk)/i);
  if (bedroomMatch) {
    prefs.bedrooms = parseInt(bedroomMatch[1]);
    prefs.confidence += 0.15;
  }
  if (/studio/i.test(searchText)) {
    prefs.bedrooms = 0;
    prefs.confidence += 0.15;
  }

  const typePatterns: [RegExp, string][] = [
    [/\bvilla\b/i, 'villa'],
    [/\bapartment\b/i, 'apartment'],
    [/\bflat\b/i, 'apartment'],
    [/\btownhouse\b/i, 'townhouse'],
    [/\bpenthouse\b/i, 'penthouse'],
    [/\bstudio\b/i, 'studio'],
    [/\bduplex\b/i, 'duplex'],
    [/\boffice\b/i, 'office'],
    [/\bcommercial\b/i, 'commercial'],
    [/\bwarehouse\b/i, 'warehouse'],
    [/\bland\b|\bplot\b/i, 'land'],
    [/\bloft\b/i, 'loft'],
  ];
  const matchedTypes: string[] = [];
  for (const [pattern, type] of typePatterns) {
    if (pattern.test(searchText)) {
      matchedTypes.push(type);
    }
  }
  if (matchedTypes.length > 0) {
    prefs.propertyType = matchedTypes[0];
    prefs.propertyTypes = matchedTypes;
    prefs.confidence += 0.15;
  }

  const uaeAreas = [
    'downtown', 'dubai marina', 'palm jumeirah', 'jbr', 'business bay',
    'jumeirah', 'al barsha', 'deira', 'bur dubai', 'silicon oasis',
    'jvc', 'jumeirah village circle', 'jlt', 'jumeirah lake towers',
    'dubai hills', 'arabian ranches', 'emaar beachfront', 'creek harbour',
    'meydan', 'al furjan', 'damac hills', 'town square', 'motor city',
    'sports city', 'production city', 'discovery gardens', 'al quoz',
    'zabeel', 'difc', 'city walk', 'la mer', 'bluewaters',
    'yas island', 'saadiyat', 'al reem', 'al raha', 'corniche',
    'khalifa city', 'masdar city', 'al ghadeer',
    'sharjah', 'ajman', 'ras al khaimah', 'fujairah', 'umm al quwain',
    'dubai south', 'al ain', 'abu dhabi',
    'mudon', 'remraam', 'international city', 'al nahda',
    'jumeirah village triangle', 'jvt', 'dubai land', 'dubailand',
  ];
  const foundAreas: string[] = [];
  for (const area of uaeAreas) {
    if (searchText.includes(area)) {
      foundAreas.push(area);
    }
  }
  if (foundAreas.length > 0) {
    prefs.area = foundAreas[0];
    prefs.preferredAreas = foundAreas;
    prefs.confidence += 0.15;
  }

  const budgetPatterns = [
    /(?:budget|max|up\s*to|under|below|less\s*than|looking\s+(?:for|at)\s+(?:around|about)?)\s*(?:aed|usd|eur|dhs?)?\s*([\d,\.]+)\s*(?:k|m|million|thousand)?/i,
    /(?:aed|usd|eur|dhs?)\s*([\d,\.]+)\s*(?:k|m|million|thousand)?\s*(?:budget|max|range)/i,
    /([\d,\.]+)\s*(?:k|m|million|thousand)?\s*(?:aed|usd|eur|dhs?)\s*(?:budget|max|range)/i,
  ];
  for (const pattern of budgetPatterns) {
    const budgetMatch = searchText.match(pattern);
    if (budgetMatch) {
      let val = parseFloat(budgetMatch[1].replace(/,/g, ''));
      if (/million|m\b/i.test(budgetMatch[0])) val *= 1000000;
      if (/thousand|k\b/i.test(budgetMatch[0])) val *= 1000;
      prefs.maxBudget = val;
      prefs.confidence += 0.15;
      break;
    }
  }

  const priceRange = searchText.match(/([\d,\.]+)\s*(?:to|-)\s*([\d,\.]+)\s*(?:aed|usd|dhs?)?/i);
  if (priceRange && !prefs.maxBudget) {
    let minVal = parseFloat(priceRange[1].replace(/,/g, ''));
    let maxVal = parseFloat(priceRange[2].replace(/,/g, ''));
    if (minVal > 100 && maxVal > 100) {
      prefs.minBudget = minVal;
      prefs.maxBudget = maxVal;
      prefs.confidence += 0.15;
    }
  }

  if (!prefs.maxBudget && lead?.value) {
    const dealVal = parseFloat(String(lead.value));
    if (dealVal > 0) {
      prefs.maxBudget = dealVal;
      prefs.currency = lead.currency || 'AED';
      prefs.confidence += 0.1;
    }
  }

  if (/\brent(?:al|ing|ed)?\b/i.test(searchText) || /\blease\b/i.test(searchText) || /\btenancy\b/i.test(searchText) || /\/\s*(?:month|year|annum)/i.test(searchText)) {
    prefs.priceType = 'rent';
    prefs.confidence += 0.15;
  } else if (/\bbuy(?:ing|er)?\b/i.test(searchText) || /\bsale\b/i.test(searchText) || /\bpurchas(?:e|ing)\b/i.test(searchText) || /\binvest(?:ment|or|ing)?\b/i.test(searchText) || /\bown(?:er(?:ship)?|ing)?\b/i.test(searchText)) {
    prefs.priceType = 'sale';
    prefs.confidence += 0.15;
  }

  if (!prefs.priceType && prefs.maxBudget) {
    prefs.priceType = inferPriceTypeFromValue(prefs.maxBudget, prefs.currency || 'AED');
    prefs.confidence += 0.05;
  }

  const sizeMatch = searchText.match(/([\d,]+)\s*(?:sq\s*ft|sqft|square\s*f)/i);
  if (sizeMatch) {
    prefs.minSize = parseFloat(sizeMatch[1].replace(/,/g, ''));
    prefs.confidence += 0.1;
  }

  const lifestyleKeywords = [
    'family', 'bachelor', 'couple', 'kids', 'children', 'pool', 'gym',
    'parking', 'balcony', 'terrace', 'garden', 'view', 'sea view',
    'beach', 'waterfront', 'marina view', 'city view', 'golf',
    'school nearby', 'metro nearby', 'pet friendly', 'maid room',
    'furnished', 'unfurnished', 'semi-furnished', 'brand new', 'ready',
    'off-plan', 'under construction', 'handover', 'payment plan',
    'high floor', 'low floor', 'corner unit', 'upgraded',
  ];
  const lifestyle: string[] = [];
  for (const kw of lifestyleKeywords) {
    if (searchText.includes(kw)) lifestyle.push(kw);
  }
  if (lifestyle.length > 0) {
    prefs.lifestyle = lifestyle;
    prefs.mustHaveFeatures = lifestyle.filter(l => 
      ['pool', 'gym', 'parking', 'balcony', 'garden', 'maid room', 'furnished'].includes(l)
    );
    prefs.confidence += 0.05;
  }

  prefs.confidence = Math.min(prefs.confidence, 1.0);

  return prefs;
}

function inferPriceTypeFromValue(value: number, currency: string): string {
  const cur = currency.toUpperCase();
  if (cur === 'AED' || cur === 'DHS') {
    if (value >= 300000) return 'sale';
    if (value <= 250000) return 'rent';
    return 'sale';
  }
  if (cur === 'USD') {
    if (value >= 80000) return 'sale';
    if (value <= 60000) return 'rent';
    return 'sale';
  }
  if (value >= 200000) return 'sale';
  return 'rent';
}

export interface FullLeadContext {
  lead: any;
  emailHistory?: { direction: string; subject: string; snippet: string; date: string }[];
  workboardInsights?: {
    researchData: any[];
    relevantData: any;
    plan: any[];
    progressNotes: string;
  } | null;
}

export async function extractPreferencesWithAI(context: FullLeadContext): Promise<LeadPreferences> {
  const regexPrefs = extractLeadPreferences(
    context.lead,
    context.lead?.dealDescription,
    context.lead?.notes
  );

  const openaiKey = process.env.OPENAI_API_KEY;
  if (!openaiKey) {
    return regexPrefs;
  }

  let contextText = '';

  contextText += `LEAD DATA:\n`;
  contextText += `- Name: ${context.lead?.name || 'Unknown'}\n`;
  contextText += `- Company: ${context.lead?.company || 'Unknown'}\n`;
  contextText += `- Status: ${context.lead?.status || 'Unknown'}\n`;
  contextText += `- Temperature: ${context.lead?.temperature || context.lead?.leadTemperature || 'Unknown'}\n`;
  contextText += `- Deal Description: ${context.lead?.dealDescription || 'None'}\n`;
  contextText += `- Deal Value: ${context.lead?.value ? `${context.lead?.currency || 'AED'} ${context.lead.value}` : 'Not specified'}\n`;
  contextText += `- Notes: ${context.lead?.notes || 'None'}\n`;
  contextText += `- Tags: ${Array.isArray(context.lead?.tags) ? context.lead.tags.join(', ') : 'None'}\n`;
  contextText += `- Industry: ${context.lead?.industry || 'Unknown'}\n`;
  contextText += `- Country: ${context.lead?.country || 'Unknown'}\n\n`;

  if (context.emailHistory && context.emailHistory.length > 0) {
    contextText += `EMAIL CONVERSATION HISTORY (most recent first):\n`;
    for (const e of context.emailHistory) {
      const dir = e.direction === 'from_lead' ? 'CLIENT SAID' : 'WE SENT';
      contextText += `[${dir}] ${e.date} - Subject: "${e.subject}"\n${e.snippet}\n---\n`;
    }
    contextText += '\n';
  }

  if (context.workboardInsights) {
    contextText += `WORKBOARD RESEARCH & NOTES:\n`;
    if (context.workboardInsights.researchData.length > 0) {
      contextText += `Research: ${JSON.stringify(context.workboardInsights.researchData.slice(0, 5))}\n`;
    }
    if (context.workboardInsights.relevantData && Object.keys(context.workboardInsights.relevantData).length > 0) {
      contextText += `Key data: ${JSON.stringify(context.workboardInsights.relevantData)}\n`;
    }
    if (context.workboardInsights.progressNotes.trim()) {
      contextText += `Progress notes: ${context.workboardInsights.progressNotes.trim().substring(0, 800)}\n`;
    }
    contextText += '\n';
  }

  try {
    const openai = new OpenAI({ apiKey: openaiKey });
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0.1,
      max_tokens: 800,
      messages: [
        {
          role: 'system',
          content: `You are a real estate preference analyzer for a Dubai-based brokerage. Analyze ALL available data about a lead/client and extract their property preferences.

You MUST reason carefully:
- Deal value is what the client is willing to spend (their budget ceiling). Properties should be from 0 up to that number.
- If deal value is 2,500,000 AED and no explicit rent mention, this is clearly a BUYER (rent in Dubai rarely exceeds 250,000/year).
- If deal value is 80,000 AED and mentions yearly/annual, this is a RENTER.
- Look at what the client discussed in emails - they may mention specific areas, bedroom needs, property types, or lifestyle preferences.
- Workboard notes from the agent contain research findings and action plans - these reveal what properties to look for.
- Tags on the lead may indicate "investor", "end-user", "first-time buyer", etc.

Return ONLY valid JSON with these fields (omit fields you can't determine):
{
  "priceType": "rent" or "sale",
  "maxBudget": number (the ceiling - e.g. deal value),
  "minBudget": number (if they indicated a minimum),
  "currency": "AED",
  "bedrooms": number (0 for studio),
  "propertyType": "apartment"|"villa"|"townhouse"|"penthouse"|"studio"|"office"|"land"|etc,
  "propertyTypes": ["apartment", "penthouse"] (if they're open to multiple),
  "area": "main preferred area",
  "preferredAreas": ["area1", "area2"],
  "minSize": number in sqft,
  "lifestyle": ["sea view", "pool", "furnished", etc],
  "mustHaveFeatures": ["parking", "balcony", etc],
  "urgency": "immediate"|"within_month"|"exploring"|"long_term",
  "reasoning": "Brief explanation of how you determined these preferences"
}`
        },
        {
          role: 'user',
          content: contextText
        }
      ],
    });

    const content = response.choices?.[0]?.message?.content?.trim() || '';
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return regexPrefs;

    const aiPrefs = JSON.parse(jsonMatch[0]);

    const merged: LeadPreferences = {
      confidence: 0.9,
      priceType: aiPrefs.priceType || regexPrefs.priceType,
      maxBudget: aiPrefs.maxBudget || regexPrefs.maxBudget,
      minBudget: aiPrefs.minBudget || regexPrefs.minBudget,
      currency: aiPrefs.currency || regexPrefs.currency || 'AED',
      bedrooms: aiPrefs.bedrooms !== undefined ? aiPrefs.bedrooms : regexPrefs.bedrooms,
      propertyType: aiPrefs.propertyType || regexPrefs.propertyType,
      propertyTypes: aiPrefs.propertyTypes || regexPrefs.propertyTypes,
      area: aiPrefs.area || regexPrefs.area,
      preferredAreas: aiPrefs.preferredAreas || regexPrefs.preferredAreas,
      city: regexPrefs.city || 'Dubai',
      minSize: aiPrefs.minSize || regexPrefs.minSize,
      lifestyle: aiPrefs.lifestyle || regexPrefs.lifestyle,
      mustHaveFeatures: aiPrefs.mustHaveFeatures || regexPrefs.mustHaveFeatures,
      urgency: aiPrefs.urgency,
    };

    if (!merged.priceType && merged.maxBudget) {
      merged.priceType = inferPriceTypeFromValue(merged.maxBudget, merged.currency || 'AED');
    }

    console.log(`[InventoryMatcher] AI preferences extracted:`, {
      priceType: merged.priceType,
      maxBudget: merged.maxBudget,
      bedrooms: merged.bedrooms,
      propertyType: merged.propertyType,
      area: merged.area,
      preferredAreas: merged.preferredAreas,
      reasoning: aiPrefs.reasoning,
    });

    return merged;
  } catch (err) {
    console.warn('[InventoryMatcher] AI preference extraction failed, using regex fallback:', err);
    return regexPrefs;
  }
}

export async function findMatchingProperties(
  organizationId: string,
  preferences: LeadPreferences,
  limit: number = 6
): Promise<MatchedProperty[]> {
  const allItems = await db.select().from(inventory)
    .where(and(
      eq(inventory.organizationId, organizationId),
      eq(inventory.status, 'available')
    ))
    .limit(500);

  const scored: { item: typeof allItems[0]; score: number; reasons: string[] }[] = [];

  for (const item of allItems) {
    let score = 0;
    const reasons: string[] = [];
    let hardMismatch = false;

    if (preferences.priceType && item.priceType) {
      const wantedType = preferences.priceType.toLowerCase();
      const itemType = item.priceType.toLowerCase();
      if (wantedType !== itemType) {
        hardMismatch = true;
      } else {
        score += 25;
        reasons.push(`${wantedType === 'rent' ? 'Rental' : 'For sale'} - matches`);
      }
    }

    if (hardMismatch) continue;

    if (preferences.bedrooms !== undefined && item.bedrooms !== null) {
      if (item.bedrooms === preferences.bedrooms) {
        score += 30;
        reasons.push(`${item.bedrooms === 0 ? 'Studio' : item.bedrooms + 'BR'} match`);
      } else if (Math.abs(item.bedrooms - preferences.bedrooms) === 1) {
        score += 12;
        reasons.push(`Close: ${item.bedrooms}BR (wanted ${preferences.bedrooms}BR)`);
      }
    }

    if (preferences.propertyType && item.type) {
      const itemType = (item.type || '').toLowerCase();
      const subType = (item.subType || '').toLowerCase();
      const allTypes = preferences.propertyTypes || [preferences.propertyType];
      let typeMatch = false;
      for (const pt of allTypes) {
        if (itemType.includes(pt) || subType.includes(pt)) {
          typeMatch = true;
          break;
        }
      }
      if (typeMatch) {
        score += 25;
        reasons.push(`${item.type} type match`);
      }
    }

    if (item.area) {
      const itemArea = item.area.toLowerCase();
      const allAreas = preferences.preferredAreas || (preferences.area ? [preferences.area] : []);

      let areaMatched = false;
      for (const prefArea of allAreas) {
        if (itemArea.includes(prefArea) || prefArea.includes(itemArea)) {
          score += 30;
          reasons.push(`${item.area} - preferred area`);
          areaMatched = true;
          break;
        }
      }

      if (!areaMatched && preferences.area) {
        const nearby = NEARBY_AREAS[preferences.area] || [];
        for (const nearbyArea of nearby) {
          if (itemArea.includes(nearbyArea)) {
            score += 15;
            reasons.push(`${item.area} - near ${preferences.area}`);
            areaMatched = true;
            break;
          }
        }
      }
    }

    if (preferences.maxBudget && item.price) {
      const price = parseFloat(String(item.price));
      if (price > 0 && preferences.maxBudget > 0) {
        const ratio = price / preferences.maxBudget;
        if (ratio <= 1.0) {
          if (ratio >= 0.7) {
            score += 25;
            reasons.push(`Within budget (${Math.round(ratio * 100)}% of max)`);
          } else if (ratio >= 0.4) {
            score += 18;
            reasons.push(`Well under budget`);
          } else {
            score += 8;
            reasons.push(`Significantly under budget`);
          }
        } else if (ratio <= 1.10) {
          score += 10;
          reasons.push(`Slightly over budget (+${Math.round((ratio - 1) * 100)}%)`);
        } else if (ratio <= 1.20) {
          score += 3;
          reasons.push(`Over budget (+${Math.round((ratio - 1) * 100)}%)`);
        }
      }
    }

    if (preferences.minBudget && item.price) {
      const price = parseFloat(String(item.price));
      if (price < preferences.minBudget) {
        score -= 5;
      }
    }

    if (preferences.minSize && item.sizeSqft) {
      const size = parseFloat(String(item.sizeSqft));
      if (size >= preferences.minSize) {
        score += 10;
        reasons.push(`${size.toLocaleString()} sqft meets size req`);
      }
    }

    if (preferences.lifestyle && preferences.lifestyle.length > 0 && item.description) {
      const desc = (item.description || '').toLowerCase();
      const features = Array.isArray(item.features) ? (item.features as string[]).join(' ').toLowerCase() : '';
      const combined = desc + ' ' + features + ' ' + (item.title || '').toLowerCase();
      let featureHits = 0;
      for (const kw of preferences.lifestyle) {
        if (combined.includes(kw)) featureHits++;
      }
      if (featureHits > 0) {
        score += Math.min(featureHits * 5, 15);
        reasons.push(`${featureHits} lifestyle match${featureHits > 1 ? 'es' : ''}`);
      }
    }

    if (score > 0) {
      scored.push({ item, score, reasons });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map(({ item, score, reasons }) => ({
    id: item.id,
    title: item.title,
    type: item.type,
    subType: item.subType || undefined,
    area: item.area || undefined,
    city: item.city || undefined,
    price: item.price ? String(item.price) : undefined,
    currency: item.currency || 'AED',
    priceType: item.priceType || undefined,
    bedrooms: item.bedrooms || undefined,
    bathrooms: item.bathrooms || undefined,
    sizeSqft: item.sizeSqft ? String(item.sizeSqft) : undefined,
    description: item.description || undefined,
    developer: item.developer || undefined,
    projectName: item.projectName || undefined,
    features: (item.features as string[]) || [],
    images: (item.images as string[]) || [],
    sourceUrl: item.sourceUrl || undefined,
    matchScore: score,
    matchReasons: reasons,
  }));
}

export function generatePropertyCatalogueHtml(properties: MatchedProperty[]): string {
  if (properties.length === 0) return '';

  const cards = properties.map(p => {
    const imageUrl = p.images && p.images.length > 0
      ? p.images[0]
      : 'https://placehold.co/600x400/1a1a2e/8ab4f8?text=Property';

    const priceText = p.price
      ? `${p.currency || 'AED'} ${Number(p.price).toLocaleString()}`
      : 'Price on request';

    const priceLabel = p.priceType === 'rent' ? '/year' : '';

    const specs: string[] = [];
    if (p.bedrooms !== undefined) specs.push(`${p.bedrooms === 0 ? 'Studio' : p.bedrooms + ' Bed'}`);
    if (p.bathrooms) specs.push(`${p.bathrooms} Bath`);
    if (p.sizeSqft) specs.push(`${Number(p.sizeSqft).toLocaleString()} sqft`);

    const linkButton = p.sourceUrl
      ? `<a href="${p.sourceUrl}" style="display:inline-block;padding:8px 20px;background:#8ab4f8;color:#131314;text-decoration:none;border-radius:6px;font-weight:600;font-size:13px;">View Details</a>`
      : '';

    return `
    <div style="width:280px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.1);display:inline-block;vertical-align:top;margin:0 8px 16px 8px;">
      <div style="width:280px;height:180px;overflow:hidden;">
        <img src="${imageUrl}" alt="${p.title}" style="width:100%;height:180px;object-fit:cover;display:block;" />
      </div>
      <div style="padding:16px;">
        <div style="font-size:18px;font-weight:700;color:#1a1a2e;margin-bottom:4px;">${priceText}${priceLabel}</div>
        <div style="font-size:14px;font-weight:600;color:#333;margin-bottom:8px;line-height:1.3;">${p.title}</div>
        ${specs.length > 0 ? `<div style="font-size:13px;color:#666;margin-bottom:6px;">${specs.join(' · ')}</div>` : ''}
        ${p.area ? `<div style="font-size:12px;color:#888;margin-bottom:4px;">📍 ${p.area}${p.city ? `, ${p.city}` : ''}</div>` : ''}
        ${p.developer ? `<div style="font-size:12px;color:#888;margin-bottom:12px;">🏗 ${p.developer}${p.projectName ? ` - ${p.projectName}` : ''}</div>` : '<div style="margin-bottom:12px;"></div>'}
        ${linkButton}
      </div>
    </div>`;
  }).join('');

  return `
  <div style="margin:24px 0;padding:24px 0;border-top:1px solid #e5e5e5;">
    <div style="font-size:16px;font-weight:700;color:#1a1a2e;margin-bottom:16px;padding-left:8px;">🏠 Properties You Might Like</div>
    <div style="text-align:center;">
      ${cards}
    </div>
  </div>`;
}
