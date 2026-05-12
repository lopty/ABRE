import os
import re
import json
import time
import asyncio
import hashlib
import logging
from typing import Optional
from urllib.parse import urlparse, quote_plus

import httpx
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from bs4 import BeautifulSoup

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("lead-research")

app = FastAPI(title="Lead Research Service")

CACHE: dict[str, dict] = {}
CACHE_TTL = 3600 * 6

TAVILY_API_KEY = os.environ.get("TAVILY_API_KEY", "")

USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
HEADERS = {
    "User-Agent": USER_AGENT,
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}


class LeadResearchRequest(BaseModel):
    name: str
    company: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    role: Optional[str] = None
    deal_description: Optional[str] = None
    industry: Optional[str] = None


class ResearchResult(BaseModel):
    verified_name: str
    confidence: float
    summary: str
    professional_background: str
    social_links: dict
    key_facts: list[str]
    research_sources: list[dict]
    identity_notes: str


def cache_key(req: LeadResearchRequest) -> str:
    raw = f"{req.name}|{req.company}|{req.email}|{req.location}"
    return hashlib.md5(raw.lower().encode()).hexdigest()


def get_cached(key: str) -> Optional[dict]:
    if key in CACHE:
        entry = CACHE[key]
        if time.time() - entry["ts"] < CACHE_TTL:
            return entry["data"]
        del CACHE[key]
    return None


def set_cache(key: str, data: dict):
    CACHE[key] = {"ts": time.time(), "data": data}


def build_search_queries(req: LeadResearchRequest) -> list[str]:
    queries = []
    name = req.name.strip()
    company = (req.company or "").strip()
    location = (req.location or "").strip()
    email = (req.email or "").strip()
    role = (req.role or "").strip()

    if company:
        queries.append(f'{name} {company} LinkedIn')
        queries.append(f'{name} {company}')
        if location:
            queries.append(f'{name} {company} {location}')
    else:
        queries.append(f'{name} LinkedIn')
        if location:
            queries.append(f'{name} {location}')
        if role:
            queries.append(f'{name} {role}')
        queries.append(f'{name}')

    if email:
        email_domain = email.split("@")[-1] if "@" in email else ""
        if email_domain and email_domain not in ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com"]:
            queries.append(f'{name} {email_domain}')

    return queries[:4]


async def tavily_search(query: str, max_results: int = 8) -> list[dict]:
    api_key = TAVILY_API_KEY or os.environ.get("TAVILY_API_KEY", "")
    if not api_key:
        logger.warning("Tavily API key not available")
        return []

    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post(
                "https://api.tavily.com/search",
                json={
                    "api_key": api_key,
                    "query": query,
                    "max_results": max_results,
                    "search_depth": "advanced",
                    "include_raw_content": False,
                    "include_images": True,
                },
            )
            if resp.status_code != 200:
                logger.warning(f"Tavily search failed ({resp.status_code}): {resp.text[:200]}")
                return []

            data = resp.json()
            global_images = data.get("images", [])
            results = []
            for r in data.get("results", []):
                results.append({
                    "url": r.get("url", ""),
                    "title": r.get("title", ""),
                    "snippet": r.get("content", "")[:500],
                    "query": query,
                    "images": global_images,
                })
            return results
    except Exception as e:
        logger.warning(f"Tavily search error for '{query}': {e}")
        return []


def parse_html(url: str, html: str) -> dict:
    try:
        soup = BeautifulSoup(html, "html.parser")

        for tag in soup(["script", "style", "nav", "footer", "header", "aside", "iframe", "noscript"]):
            tag.decompose()

        title = soup.title.string.strip() if soup.title and soup.title.string else ""

        main_content = soup.find("main") or soup.find("article") or soup.find("div", {"role": "main"})
        if main_content:
            text = main_content.get_text(separator="\n", strip=True)
        else:
            text = soup.body.get_text(separator="\n", strip=True) if soup.body else ""

        lines = [line.strip() for line in text.split("\n") if line.strip() and len(line.strip()) > 15]
        text = "\n".join(lines[:80])

        return {"url": url, "title": title, "text": text[:3000]}
    except Exception as e:
        return {"url": url, "title": "", "text": "", "error": str(e)}


async def async_scrape_pages(urls: list[dict], max_concurrent: int = 4) -> list[dict]:
    semaphore = asyncio.Semaphore(max_concurrent)
    results = []

    async def fetch_one(url_info: dict) -> dict:
        url = url_info["url"]
        if "linkedin.com" in url:
            return {
                "url": url,
                "title": f"LinkedIn Profile",
                "text": f"LinkedIn profile found for search: {url_info.get('query', '')}",
            }
        async with semaphore:
            try:
                async with httpx.AsyncClient(headers=HEADERS, follow_redirects=True, timeout=8.0) as client:
                    resp = await client.get(url)
                    if resp.status_code != 200:
                        return {"url": url, "title": "", "text": "", "error": f"HTTP {resp.status_code}"}
                    content_type = resp.headers.get("content-type", "")
                    if "text/html" not in content_type and "application/xhtml" not in content_type:
                        return {"url": url, "title": "", "text": "", "error": "Not HTML"}
                    return parse_html(url, resp.text)
            except Exception as e:
                logger.warning(f"Async scrape failed for {url}: {e}")
                return {"url": url, "title": "", "text": "", "error": str(e)}

    tasks = [fetch_one(u) for u in urls[:8]]
    results = await asyncio.gather(*tasks)
    return list(results)


def classify_url(url: str) -> str:
    domain = urlparse(url).netloc.lower()
    if "linkedin.com" in domain:
        return "linkedin"
    if "twitter.com" in domain or "x.com" in domain:
        return "twitter"
    if "facebook.com" in domain:
        return "facebook"
    if "instagram.com" in domain:
        return "instagram"
    if "crunchbase.com" in domain:
        return "crunchbase"
    if "bloomberg.com" in domain or "reuters.com" in domain:
        return "news"
    if any(n in domain for n in ["news", "press", "blog", "article", "medium.com", "forbes.com"]):
        return "news"
    return "other"


def extract_social_links(urls: list[str]) -> dict:
    links = {}
    for url in urls:
        cat = classify_url(url)
        if cat in ("linkedin", "twitter", "facebook", "instagram") and cat not in links:
            if cat == "linkedin" and "/in/" in url:
                links[cat] = url
            elif cat == "linkedin" and "/company/" in url:
                links.setdefault("linkedin_company", url)
            elif cat != "linkedin":
                links[cat] = url
    return links


def score_relevance(page: dict, name: str, company: str) -> float:
    score = 0.0
    text = (page.get("text", "") + " " + page.get("title", "")).lower()
    name_parts = name.lower().split()

    for part in name_parts:
        if len(part) > 2 and part in text:
            score += 20

    if company and company.lower() in text:
        score += 25

    url_cat = classify_url(page.get("url", ""))
    if url_cat == "linkedin":
        score += 15
    elif url_cat == "crunchbase":
        score += 10
    elif url_cat == "news":
        score += 5

    if page.get("error"):
        score -= 20

    return min(score, 100)


async def verify_identity_with_ai(
    name: str,
    company: str,
    location: str,
    scraped_pages: list[dict],
    deal_description: str = "",
) -> dict:
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        return {
            "verified_name": name,
            "confidence": 0.3,
            "summary": "AI verification unavailable. Research based on web scraping only.",
            "professional_background": "",
            "key_facts": [],
            "identity_notes": "OpenAI API key not available for identity verification.",
        }

    evidence_texts = []
    for p in scraped_pages[:8]:
        if p.get("text"):
            snippet = p["text"][:800]
            evidence_texts.append(f"Source: {p['url']}\nTitle: {p.get('title', 'N/A')}\n{snippet}")

    evidence_block = "\n\n---\n\n".join(evidence_texts) if evidence_texts else "No web evidence found."

    prompt = f"""You are an expert research analyst for a real estate company. Your job is to verify a person's identity and extract useful business intelligence from web search results.

TARGET PERSON:
- Name: {name}
- Company: {company or 'Unknown'}
- Location: {location or 'Unknown'}
- Deal context: {deal_description or 'Real estate inquiry'}

WEB EVIDENCE:
{evidence_block}

INSTRUCTIONS:
1. IDENTITY VERIFICATION: Determine if these web results are about the SAME person. Look for matching name + company + location. If multiple people share this name, identify which one matches our target based on company/location.

2. PROFESSIONAL BACKGROUND: Extract their actual role, experience, industry, and career history. Only include facts supported by the evidence.

3. KEY FACTS: List 5-8 specific, actionable facts about this person that would help a real estate agent build rapport and close a deal. Examples:
   - Their specific job title and responsibilities
   - How long they've been at their company
   - Their professional interests or expertise areas
   - Any public achievements, awards, or speaking engagements
   - Their company's recent news or growth
   - Any connections to real estate (investments, property interests, relocations)

4. DO NOT include:
   - Generic industry facts not specific to this person
   - Speculation without evidence
   - Information about different people with the same name
   - Obvious filler content

Respond in valid JSON:
{{
  "verified_name": "Full name as found online",
  "confidence": 0.0 to 1.0,
  "summary": "2-3 sentence summary of who this person is and why they matter for our deal",
  "professional_background": "Detailed professional background paragraph",
  "key_facts": ["fact 1", "fact 2", ...],
  "identity_notes": "Notes about identity verification - were multiple people found? Which one matches?"
}}"""

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": "gpt-4o-mini",
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.3,
                    "response_format": {"type": "json_object"},
                },
            )
            data = resp.json()
            content = data["choices"][0]["message"]["content"]
            return json.loads(content)
    except Exception as e:
        logger.error(f"AI verification failed: {e}")
        return {
            "verified_name": name,
            "confidence": 0.2,
            "summary": f"Could not complete AI verification: {e}",
            "professional_background": "",
            "key_facts": [],
            "identity_notes": f"AI verification error: {e}",
        }


@app.post("/research", response_model=ResearchResult)
async def research_lead(req: LeadResearchRequest):
    ck = cache_key(req)
    cached = get_cached(ck)
    if cached:
        logger.info(f"Cache hit for {req.name}")
        return ResearchResult(**cached)

    logger.info(f"Starting deep research for: {req.name} ({req.company or 'no company'})")

    queries = build_search_queries(req)
    logger.info(f"Search queries: {queries}")

    all_results = []
    seen_urls = set()
    search_tasks = [tavily_search(q, max_results=6) for q in queries]
    search_results = await asyncio.gather(*search_tasks)
    for results in search_results:
        for r in results:
            url = r.get("url", "")
            if url and url not in seen_urls:
                seen_urls.add(url)
                all_results.append(r)

    logger.info(f"Found {len(all_results)} unique URLs from Tavily")

    social_links = extract_social_links([r["url"] for r in all_results])

    priority_urls = sorted(
        all_results,
        key=lambda r: (
            3 if "linkedin.com/in/" in r.get("url", "") else
            2 if "crunchbase.com" in r.get("url", "") else
            1 if classify_url(r.get("url", "")) == "news" else
            0
        ),
        reverse=True,
    )

    scraped_raw = await async_scrape_pages(priority_urls[:8])
    scraped = []
    for page in scraped_raw:
        if page.get("text"):
            page["relevance"] = score_relevance(page, req.name, req.company or "")
            scraped.append(page)

    for r in all_results:
        snippet = r.get("snippet", "")
        url = r.get("url", "")
        if snippet and url not in [p["url"] for p in scraped]:
            scraped.append({
                "url": url,
                "title": r.get("title", ""),
                "text": snippet,
                "relevance": score_relevance({"url": url, "title": r.get("title", ""), "text": snippet}, req.name, req.company or ""),
            })

    scraped.sort(key=lambda p: p.get("relevance", 0), reverse=True)
    logger.info(f"Total evidence pages: {len(scraped)} ({len(scraped_raw)} scraped + Tavily snippets)")

    ai_result = await verify_identity_with_ai(
        name=req.name,
        company=req.company or "",
        location=req.location or "",
        scraped_pages=scraped,
        deal_description=req.deal_description or "",
    )

    sources = []
    for p in scraped[:6]:
        sources.append({
            "url": p["url"],
            "title": p.get("title", ""),
            "category": classify_url(p["url"]),
            "relevance": p.get("relevance", 0),
            "snippet": p.get("text", "")[:200],
        })

    result = ResearchResult(
        verified_name=ai_result.get("verified_name", req.name),
        confidence=ai_result.get("confidence", 0.3),
        summary=ai_result.get("summary", "No summary available."),
        professional_background=ai_result.get("professional_background", ""),
        social_links=social_links,
        key_facts=ai_result.get("key_facts", []),
        research_sources=sources,
        identity_notes=ai_result.get("identity_notes", ""),
    )

    set_cache(ck, result.model_dump())
    logger.info(f"Research complete for {req.name} (confidence: {result.confidence})")
    return result


@app.get("/health")
async def health():
    return {"status": "ok", "service": "lead-research"}


INVENTORY_CACHE: dict[str, dict] = {}
INVENTORY_CACHE_TTL = 3600

MAX_PAGINATION_PAGES = 5

UAE_AREAS = [
    "Downtown Dubai", "Dubai Marina", "Palm Jumeirah", "JBR", "Business Bay",
    "Dubai Hills", "Arabian Ranches", "Jumeirah Village Circle", "JVC",
    "Dubai Silicon Oasis", "Motor City", "Sports City", "Al Barsha",
    "Jumeirah Lake Towers", "JLT", "DIFC", "Dubai Creek Harbour",
    "Meydan", "Mohammed Bin Rashid City", "MBR City", "Damac Hills",
    "Dubai South", "Town Square", "Mudon", "Reem", "Al Reem Island",
    "Yas Island", "Saadiyat Island", "Al Reef", "Khalifa City",
    "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah", "Fujairah",
    "Umm Al Quwain", "Al Ain",
]

PROPERTY_TYPES = [
    "studio", "apartment", "villa", "townhouse", "penthouse",
    "duplex", "loft", "compound", "land", "plot", "office",
    "warehouse", "retail", "shop", "building", "hotel apartment",
    "residential floor", "commercial",
]


class InventoryScrapeRequest(BaseModel):
    url: str
    source_name: str = "Unknown"
    source_type: str = "portal"


class PropertyListing(BaseModel):
    title: str
    price: Optional[float] = None
    currency: str = "AED"
    price_type: str = "sale"
    bedrooms: Optional[int] = None
    bathrooms: Optional[int] = None
    size_sqft: Optional[float] = None
    property_type: str = "apartment"
    area: Optional[str] = None
    city: Optional[str] = None
    description: Optional[str] = None
    images: list[str] = []
    source_url: str = ""
    external_id: Optional[str] = None
    developer: Optional[str] = None
    project_name: Optional[str] = None
    features: list[str] = []


class InventoryScrapeResponse(BaseModel):
    success: bool
    source_name: str
    source_url: str
    total_listings: int
    pages_scraped: int
    listings: list[PropertyListing]
    errors: list[str] = []


def inventory_cache_key(url: str) -> str:
    return hashlib.md5(url.lower().strip().encode()).hexdigest()


def get_inventory_cached(key: str) -> Optional[dict]:
    if key in INVENTORY_CACHE:
        entry = INVENTORY_CACHE[key]
        if time.time() - entry["ts"] < INVENTORY_CACHE_TTL:
            return entry["data"]
        del INVENTORY_CACHE[key]
    return None


def set_inventory_cache(key: str, data: dict):
    INVENTORY_CACHE[key] = {"ts": time.time(), "data": data}


def detect_portal(url: str) -> str:
    domain = urlparse(url).netloc.lower()
    if "propertyfinder" in domain:
        return "propertyfinder"
    if "bayut" in domain:
        return "bayut"
    if "dubizzle" in domain:
        return "dubizzle"
    return "generic"


def extract_price(text: str) -> tuple[Optional[float], str, str]:
    original_text = text
    text = text.replace("\xa0", " ").strip()
    rent_keywords = ["rent", "monthly", "yearly", "annual", "per year", "per month", "/month", "/year", "p.a."]
    price_type = "sale"
    for kw in rent_keywords:
        if kw.lower() in text.lower():
            price_type = "rent"
            break

    currency = "AED"
    currency_map = {"aed": "AED", "usd": "USD", "$": "USD", "€": "EUR", "eur": "EUR", "gbp": "GBP", "£": "GBP"}
    for symbol, cur in currency_map.items():
        if symbol in text.lower():
            currency = cur
            break

    price = None
    price_patterns = [
        r'(?:AED|Dhs?|Dirhams?)\s*([\d,]+(?:\.\d{1,2})?)',
        r'([\d,]+(?:\.\d{1,2})?)\s*(?:AED|Dhs?|Dirhams?)',
        r'(?:price|asking|from|starting)\s*:?\s*(?:AED|Dhs?)?\s*([\d,]+(?:\.\d{1,2})?)',
        r'([\d,]+(?:\.\d{1,2})?)\s*(?:/\s*(?:month|year|yr|mo|annum))',
        r'([\d,]+(?:\.\d{1,2})?)\s*(?:per\s+(?:month|year|annum))',
    ]
    for pattern in price_patterns:
        m = re.search(pattern, text, re.IGNORECASE)
        if m:
            try:
                val = float(m.group(1).replace(",", ""))
                if val >= 500:
                    matched_pos = m.end()
                    after_match = text[matched_pos:matched_pos+15].lower().strip()
                    if re.match(r'^\s*(sq\.?\s*ft|sqft|sq\.?\s*m|sqm|sq\.?\s*meter)', after_match):
                        continue
                    price = val
                    break
            except (ValueError, IndexError):
                continue

    return price, currency, price_type


def extract_bedrooms(text: str) -> Optional[int]:
    text = text.lower().strip()
    if "studio" in text:
        return 0
    match = re.search(r'(\d+)\s*(?:bed|br|bedroom|bhk|b/r)', text)
    if match:
        return int(match.group(1))
    match = re.search(r'(\d+)\s*(?:bd)', text)
    if match:
        return int(match.group(1))
    return None


def extract_bathrooms(text: str) -> Optional[int]:
    text = text.lower().strip()
    match = re.search(r'(\d+)\s*(?:bath|ba|bathroom|b/r)', text)
    if match:
        return int(match.group(1))
    return None


def extract_size(text: str) -> Optional[float]:
    text = text.replace(",", "").strip()
    match = re.search(r'([\d,]+(?:\.\d+)?)\s*(?:sq\.?\s*ft|sqft|sq\.?\s*feet|sft)', text, re.IGNORECASE)
    if match:
        try:
            return float(match.group(1).replace(",", ""))
        except ValueError:
            pass
    match = re.search(r'([\d,]+(?:\.\d+)?)\s*(?:sq\.?\s*m|sqm|m²)', text, re.IGNORECASE)
    if match:
        try:
            sqm = float(match.group(1).replace(",", ""))
            return round(sqm * 10.764, 1)
        except ValueError:
            pass
    return None


def detect_property_type(text: str) -> str:
    text_lower = text.lower()
    for ptype in PROPERTY_TYPES:
        if ptype in text_lower:
            return ptype
    return "apartment"


def detect_area(text: str) -> Optional[str]:
    for area in UAE_AREAS:
        if area.lower() in text.lower():
            return area
    return None


def detect_city(text: str) -> Optional[str]:
    cities = ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah", "Fujairah", "Al Ain", "Umm Al Quwain"]
    for city in cities:
        if city.lower() in text.lower():
            return city
    return None


def make_absolute_url(base_url: str, href: str) -> str:
    if not href:
        return ""
    if href.startswith("http"):
        return href
    parsed = urlparse(base_url)
    if href.startswith("//"):
        return f"{parsed.scheme}:{href}"
    if href.startswith("/"):
        return f"{parsed.scheme}://{parsed.netloc}{href}"
    return f"{parsed.scheme}://{parsed.netloc}/{href}"


def parse_propertyfinder(soup: BeautifulSoup, base_url: str) -> list[dict]:
    listings = []
    cards = soup.select('[class*="card"], [class*="listing"], [class*="property-card"], [data-testid*="card"]')
    if not cards:
        cards = soup.select('article, [class*="Property"], [class*="result"]')
    if not cards:
        cards = soup.find_all("li", class_=lambda c: c and ("card" in c.lower() or "listing" in c.lower()))

    for card in cards:
        text = card.get_text(separator=" ", strip=True)
        if len(text) < 20:
            continue

        title_el = card.find(["h2", "h3", "h4"]) or card.find("a", class_=lambda c: c and "title" in c.lower())
        title = title_el.get_text(strip=True) if title_el else ""
        if not title:
            title = text[:120]

        link_el = card.find("a", href=True)
        source_url = make_absolute_url(base_url, link_el["href"]) if link_el else base_url

        price, currency, price_type = extract_price(text)
        bedrooms = extract_bedrooms(text)
        bathrooms = extract_bathrooms(text)
        size_sqft = extract_size(text)
        prop_type = detect_property_type(text)
        area = detect_area(text)
        city = detect_city(text) or "Dubai"

        images = []
        for img in card.find_all("img", src=True):
            src = img.get("src", "") or img.get("data-src", "") or ""
            if src and not src.endswith(".svg") and "placeholder" not in src.lower():
                images.append(make_absolute_url(base_url, src))

        ext_id = None
        if link_el and link_el.get("href"):
            id_match = re.search(r'(\d{5,})', link_el["href"])
            if id_match:
                ext_id = id_match.group(1)
        if not ext_id:
            data_id = card.get("data-id") or card.get("data-listing-id") or card.get("id")
            if data_id:
                ext_id = str(data_id)

        desc_el = card.find(class_=lambda c: c and ("desc" in c.lower() or "summary" in c.lower()))
        description = desc_el.get_text(strip=True) if desc_el else None

        if price or title:
            listings.append({
                "title": title,
                "price": price,
                "currency": currency,
                "price_type": price_type,
                "bedrooms": bedrooms,
                "bathrooms": bathrooms,
                "size_sqft": size_sqft,
                "property_type": prop_type,
                "area": area,
                "city": city,
                "description": description,
                "images": images[:5],
                "source_url": source_url,
                "external_id": ext_id,
                "developer": None,
                "project_name": None,
                "features": [],
            })

    return listings


def parse_bayut(soup: BeautifulSoup, base_url: str) -> list[dict]:
    listings = []
    cards = soup.select('[class*="listing"], [class*="property"], article[class*="card"]')
    if not cards:
        cards = soup.select('[role="article"], [class*="result"], [class*="Card"]')
    if not cards:
        cards = soup.find_all("li", class_=lambda c: c and any(k in c.lower() for k in ["listing", "property", "card"]))

    for card in cards:
        text = card.get_text(separator=" ", strip=True)
        if len(text) < 20:
            continue

        title_el = card.find(["h2", "h3", "h4"]) or card.find("a", {"aria-label": True})
        title = ""
        if title_el:
            title = title_el.get("aria-label", "") or title_el.get_text(strip=True)
        if not title:
            title = text[:120]

        link_el = card.find("a", href=True)
        source_url = make_absolute_url(base_url, link_el["href"]) if link_el else base_url

        price, currency, price_type = extract_price(text)
        bedrooms = extract_bedrooms(text)
        bathrooms = extract_bathrooms(text)
        size_sqft = extract_size(text)
        prop_type = detect_property_type(text)
        area = detect_area(text)
        city = detect_city(text) or "Dubai"

        images = []
        for img in card.find_all("img", src=True):
            src = img.get("src", "") or img.get("data-src", "") or ""
            if src and not src.endswith(".svg") and "placeholder" not in src.lower() and "logo" not in src.lower():
                images.append(make_absolute_url(base_url, src))

        ext_id = None
        if link_el and link_el.get("href"):
            id_match = re.search(r'[-/](\d{5,})', link_el["href"])
            if id_match:
                ext_id = id_match.group(1)
        if not ext_id:
            data_id = card.get("data-id") or card.get("data-listing-id") or card.get("id")
            if data_id:
                ext_id = str(data_id)

        desc_el = card.find(class_=lambda c: c and "desc" in c.lower())
        description = desc_el.get_text(strip=True) if desc_el else None

        if price or title:
            listings.append({
                "title": title,
                "price": price,
                "currency": currency,
                "price_type": price_type,
                "bedrooms": bedrooms,
                "bathrooms": bathrooms,
                "size_sqft": size_sqft,
                "property_type": prop_type,
                "area": area,
                "city": city,
                "description": description,
                "images": images[:5],
                "source_url": source_url,
                "external_id": ext_id,
                "developer": None,
                "project_name": None,
                "features": [],
            })

    return listings


def parse_dubizzle(soup: BeautifulSoup, base_url: str) -> list[dict]:
    listings = []
    cards = soup.select('[class*="listing"], [class*="card"], [class*="result"]')
    if not cards:
        cards = soup.select('article, [class*="Property"], [class*="item"]')
    if not cards:
        cards = soup.find_all("li", class_=lambda c: c and any(k in c.lower() for k in ["listing", "card", "result"]))

    for card in cards:
        text = card.get_text(separator=" ", strip=True)
        if len(text) < 20:
            continue

        title_el = card.find(["h2", "h3", "h4"]) or card.find("a", class_=lambda c: c and "title" in c.lower())
        title = title_el.get_text(strip=True) if title_el else text[:120]

        link_el = card.find("a", href=True)
        source_url = make_absolute_url(base_url, link_el["href"]) if link_el else base_url

        price, currency, price_type = extract_price(text)
        bedrooms = extract_bedrooms(text)
        bathrooms = extract_bathrooms(text)
        size_sqft = extract_size(text)
        prop_type = detect_property_type(text)
        area = detect_area(text)
        city = detect_city(text) or "Dubai"

        images = []
        for img in card.find_all("img", src=True):
            src = img.get("src", "") or img.get("data-src", "") or ""
            if src and not src.endswith(".svg") and "placeholder" not in src.lower():
                images.append(make_absolute_url(base_url, src))

        ext_id = None
        if link_el and link_el.get("href"):
            id_match = re.search(r'[-/](\d{5,})', link_el["href"])
            if id_match:
                ext_id = id_match.group(1)
        if not ext_id:
            data_id = card.get("data-id") or card.get("data-listing-id") or card.get("id")
            if data_id:
                ext_id = str(data_id)

        desc_el = card.find(class_=lambda c: c and "desc" in c.lower())
        description = desc_el.get_text(strip=True) if desc_el else None

        if price or title:
            listings.append({
                "title": title,
                "price": price,
                "currency": currency,
                "price_type": price_type,
                "bedrooms": bedrooms,
                "bathrooms": bathrooms,
                "size_sqft": size_sqft,
                "property_type": prop_type,
                "area": area,
                "city": city,
                "description": description,
                "images": images[:5],
                "source_url": source_url,
                "external_id": ext_id,
                "developer": None,
                "project_name": None,
                "features": [],
            })

    return listings


def parse_generic(soup: BeautifulSoup, base_url: str) -> list[dict]:
    listings = []

    candidates = []
    for selector in ['[class*="listing"]', '[class*="property"]', '[class*="card"]',
                     '[class*="result"]', 'article', '[class*="item"]']:
        candidates.extend(soup.select(selector))

    if not candidates:
        candidates = soup.find_all(["div", "li", "article"], recursive=True)
        candidates = [c for c in candidates if len(c.get_text(strip=True)) > 50]

    seen_urls = set()
    for card in candidates:
        text = card.get_text(separator=" ", strip=True)
        if len(text) < 30:
            continue

        has_price = bool(re.search(r'(?:AED|USD|EUR|GBP|\$|£|€)\s*[\d,]+|[\d,]+\s*(?:AED|USD|EUR|GBP)', text, re.IGNORECASE))
        has_beds = bool(re.search(r'\d+\s*(?:bed|br|bedroom|bhk|b/r)|studio', text, re.IGNORECASE))
        has_area = bool(re.search(r'\d[\d,]*\s*(?:sq\.?\s*ft|sqft|sq\.?\s*m|sqm|m²)', text, re.IGNORECASE))

        if not (has_price or (has_beds and has_area)):
            continue

        title_el = card.find(["h2", "h3", "h4", "h5"])
        title = title_el.get_text(strip=True) if title_el else ""
        if not title:
            title = text[:120]

        link_el = card.find("a", href=True)
        source_url = make_absolute_url(base_url, link_el["href"]) if link_el else base_url

        if source_url in seen_urls:
            continue
        seen_urls.add(source_url)

        price, currency, price_type = extract_price(text)
        bedrooms = extract_bedrooms(text)
        bathrooms = extract_bathrooms(text)
        size_sqft = extract_size(text)
        prop_type = detect_property_type(text)
        area = detect_area(text)
        city = detect_city(text)

        images = []
        for img in card.find_all("img", src=True):
            src = img.get("src", "") or img.get("data-src", "") or ""
            if src and not src.endswith(".svg") and "placeholder" not in src.lower():
                images.append(make_absolute_url(base_url, src))

        ext_id = None
        if link_el and link_el.get("href"):
            id_match = re.search(r'(\d{5,})', link_el["href"])
            if id_match:
                ext_id = id_match.group(1)

        listings.append({
            "title": title,
            "price": price,
            "currency": currency,
            "price_type": price_type,
            "bedrooms": bedrooms,
            "bathrooms": bathrooms,
            "size_sqft": size_sqft,
            "property_type": prop_type,
            "area": area,
            "city": city,
            "description": None,
            "images": images[:5],
            "source_url": source_url,
            "external_id": ext_id,
            "developer": None,
            "project_name": None,
            "features": [],
        })

    return listings


def find_next_page_url(soup: BeautifulSoup, current_url: str, current_page: int) -> Optional[str]:
    next_link = (
        soup.find("a", {"rel": "next"})
        or soup.find("a", class_=lambda c: c and "next" in c.lower())
        or soup.find("a", string=re.compile(r'next|›|»|>', re.IGNORECASE))
        or soup.find("a", {"aria-label": re.compile(r'next', re.IGNORECASE)})
    )
    if next_link and next_link.get("href"):
        return make_absolute_url(current_url, next_link["href"])

    next_page_num = current_page + 1
    page_link = soup.find("a", href=re.compile(rf'page[=/-]{next_page_num}'))
    if page_link and page_link.get("href"):
        return make_absolute_url(current_url, page_link["href"])

    return None


def is_captcha_or_blocked(soup: BeautifulSoup) -> bool:
    title = soup.title.string.lower() if soup.title and soup.title.string else ""
    body_text = soup.get_text(separator=" ", strip=True)[:500].lower()
    blocked_signals = ["captcha", "verify you are human", "access denied", "bot detection",
                       "please verify", "are you a robot", "cloudflare", "just a moment"]
    return any(s in title or s in body_text for s in blocked_signals)


async def tavily_inventory_search(site_url: str, source_name: str) -> list[dict]:
    from urllib.parse import urlparse
    domain = urlparse(site_url).netloc
    base_domain = ".".join(domain.split(".")[-2:])

    purpose = "rent" if "rent" in site_url.lower() else "sale" if "sale" in site_url.lower() or "buy" in site_url.lower() or "invest" in site_url.lower() else "sale"
    location = ""
    for loc in ["dubai", "abu-dhabi", "sharjah", "ajman", "ras-al-khaimah", "fujairah", "umm-al-quwain"]:
        if loc in site_url.lower() or loc.replace("-", " ") in site_url.lower():
            location = loc.replace("-", " ").title()
            break
    if not location:
        location = "Dubai"

    clean_name = source_name.strip() if source_name else base_domain

    queries = [
        f"{clean_name} properties for {purpose} {location} AED price bedrooms",
        f"{clean_name} apartment villa {location} property listing price",
        f"site:{base_domain} property {location} AED",
        f"{clean_name} real estate {location} available units",
    ]

    all_results = []
    search_tasks = [tavily_search(q, max_results=10) for q in queries]
    search_groups = await asyncio.gather(*search_tasks, return_exceptions=True)
    for group in search_groups:
        if isinstance(group, list):
            all_results.extend(group)

    seen_urls = set()
    unique = []

    for r in all_results:
        url = r.get("url", "")
        if url in seen_urls:
            continue
        if base_domain in url:
            seen_urls.add(url)
            unique.append(r)

    if len(unique) < 3:
        for r in all_results:
            url = r.get("url", "")
            if url in seen_urls:
                continue
            snippet = r.get("snippet", "")
            title = r.get("title", "")
            combined = f"{title} {snippet}".lower()
            if clean_name.lower() in combined or base_domain in combined:
                has_property_signal = any(kw in combined for kw in [
                    "bedroom", "bed", "bath", "sqft", "sq ft", "apartment", "villa",
                    "studio", "penthouse", "townhouse", "duplex", "aed", "price",
                    "bhk", "property", "unit", "floor", "plot", "land"
                ])
                if has_property_signal:
                    seen_urls.add(url)
                    unique.append(r)

    logger.info(f"Tavily inventory fallback: {len(unique)} results for {clean_name} ({base_domain})")

    listings = []
    for r in unique:
        snippet = r.get("snippet", "")
        title = r.get("title", "")
        combined = f"{title} {snippet}"
        if len(combined) < 20:
            continue

        price_val, currency, price_type = extract_price(combined)
        if price_val and price_val < 500:
            price_val = None

        bedrooms = extract_bedrooms(combined)
        prop_type = detect_property_type(combined)
        area = detect_area(combined)
        size_sqft = extract_size(combined)
        bathrooms = extract_bathrooms(combined)

        source = r.get("url", site_url)

        ext_id = None
        id_match = re.search(r'[-/](\d{4,})', source)
        if id_match:
            ext_id = id_match.group(1)
        if not ext_id:
            slug_match = re.search(r'/([a-z0-9-]{10,})', source)
            if slug_match:
                ext_id = slug_match.group(1)

        listings.append({
            "title": title[:200],
            "price": price_val,
            "currency": currency,
            "price_type": price_type,
            "bedrooms": bedrooms,
            "bathrooms": bathrooms,
            "size_sqft": size_sqft,
            "property_type": prop_type,
            "area": area or location,
            "city": location or "Dubai",
            "description": snippet[:500] or None,
            "images": [],
            "source_url": source,
            "external_id": ext_id,
            "developer": None,
            "project_name": None,
            "features": [],
        })

    return listings


async def scrape_inventory_page(url: str) -> tuple[Optional[BeautifulSoup], Optional[str]]:
    try:
        async with httpx.AsyncClient(headers=HEADERS, follow_redirects=True, timeout=15.0) as client:
            resp = await client.get(url)
            if resp.status_code != 200:
                logger.warning(f"Inventory scrape failed for {url}: HTTP {resp.status_code}")
                return None, f"HTTP {resp.status_code} for {url}"
            content_type = resp.headers.get("content-type", "")
            if "text/html" not in content_type and "application/xhtml" not in content_type:
                return None, f"Not HTML content at {url}"
            soup = BeautifulSoup(resp.text, "html.parser")
            if is_captcha_or_blocked(soup):
                logger.warning(f"CAPTCHA/bot protection detected at {url}")
                return None, f"CAPTCHA_BLOCKED"
            return soup, None
    except Exception as e:
        logger.warning(f"Inventory scrape error for {url}: {e}")
        return None, str(e)


@app.post("/inventory-scrape", response_model=InventoryScrapeResponse)
async def inventory_scrape(req: InventoryScrapeRequest):
    ck = inventory_cache_key(req.url)
    cached = get_inventory_cached(ck)
    if cached:
        logger.info(f"Inventory cache hit for {req.url}")
        return InventoryScrapeResponse(**cached)

    logger.info(f"Starting inventory scrape for: {req.url} (source: {req.source_name})")

    portal = detect_portal(req.url)
    parser_map = {
        "propertyfinder": parse_propertyfinder,
        "bayut": parse_bayut,
        "dubizzle": parse_dubizzle,
        "generic": parse_generic,
    }
    parser_fn = parser_map.get(portal, parse_generic)
    logger.info(f"Using parser: {portal}")

    all_listings: list[dict] = []
    errors: list[str] = []
    pages_scraped = 0
    current_url = req.url
    captcha_blocked = False

    for page_num in range(1, MAX_PAGINATION_PAGES + 1):
        soup, error = await scrape_inventory_page(current_url)
        if error:
            if error == "CAPTCHA_BLOCKED" and page_num == 1:
                captcha_blocked = True
                errors.append(f"Site uses bot protection, using search fallback")
                break
            errors.append(error)
            if page_num == 1:
                return InventoryScrapeResponse(
                    success=False,
                    source_name=req.source_name,
                    source_url=req.url,
                    total_listings=0,
                    pages_scraped=0,
                    listings=[],
                    errors=errors,
                )
            break

        pages_scraped += 1
        page_listings = parser_fn(soup, current_url)
        logger.info(f"Page {page_num}: found {len(page_listings)} listings")
        all_listings.extend(page_listings)

        if page_num < MAX_PAGINATION_PAGES:
            next_url = find_next_page_url(soup, current_url, page_num)
            if not next_url:
                break
            current_url = next_url
        else:
            break

    if (captcha_blocked or (pages_scraped > 0 and len(all_listings) == 0)):
        logger.info(f"Direct scrape yielded 0 listings, trying Tavily search fallback for {req.url}")
        tavily_listings = await tavily_inventory_search(req.url, req.source_name)
        if tavily_listings:
            all_listings.extend(tavily_listings)
            pages_scraped = max(pages_scraped, 1)
            logger.info(f"Tavily fallback found {len(tavily_listings)} listings")

    seen_ids = set()
    unique_listings = []
    for listing in all_listings:
        dedup_key = listing.get("external_id") or listing.get("source_url", "")
        if dedup_key and dedup_key in seen_ids:
            continue
        if dedup_key:
            seen_ids.add(dedup_key)
        unique_listings.append(PropertyListing(**listing))

    result = InventoryScrapeResponse(
        success=True,
        source_name=req.source_name,
        source_url=req.url,
        total_listings=len(unique_listings),
        pages_scraped=pages_scraped,
        listings=unique_listings,
        errors=errors,
    )

    set_inventory_cache(ck, result.model_dump())
    logger.info(f"Inventory scrape complete: {len(unique_listings)} listings from {pages_scraped} pages")
    return result


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("SCRAPER_PORT", "8099"))
    uvicorn.run(app, host="0.0.0.0", port=port, log_level="info")
