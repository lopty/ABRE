/**
 * Who handles a new Tuwaiq website lead.
 * Georgia, Turkey, other tours and anything general go to the main person. VIP, concierge, inbound, USA and
 * Europe trips are shared, split by the last digit of the phone number (even to the second person).
 *
 * The website applies the same rule to choose which WhatsApp and phone number to show after the form
 * (tuwaiq-travel/public/leads/config.js and leads.js). Change both together.
 */

const SHARED = /\b(vip|concierge|inbound|destinations\/uae|usa|united states|america|american|canada|europe|european|schengen|uk|united kingdom|britain|london|france|paris|italy|rome|spain|switzerland|germany|austria|vienna|greece|netherlands|amsterdam|portugal|belgium|prague|czech|hungary|budapest)\b/;
const MAIN = /\b(georgia|tbilisi|batumi|azerbaijan|baku|armenia|yerevan|turkey|turkiye|istanbul)\b|türkiye/;

/** Reads what was asked and on which page from the contact's website enquiry note. */
export function isSharedTrip(notes: string): boolean {
  const wants = /Wants: ([^|\n]*)/.exec(notes)?.[1]?.trim() || '';
  let path = '';
  try { path = new URL(/Page: (https?:\/\/\S+)/.exec(notes)?.[1] || '').pathname; } catch { path = ''; }
  const text = `${wants} | ${path}`.toLowerCase();
  return !MAIN.test(text) && SHARED.test(text);
}

/** `people` is [main person, person who shares the premium trips]; with only one, that one gets everything. */
export function pickAssignee<T>(people: T[], notes: string, phone: string): T {
  const last = Number(String(phone || '').replace(/\D/g, '').slice(-1));
  return people.length > 1 && isSharedTrip(notes) && last % 2 === 0 ? people[1] : people[0];
}
