import { db } from "../db";
import { users, organizations, branches, departments } from "@shared/schema";
import { eq, and } from "drizzle-orm";

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

class AriaCache {
  private cache: Map<string, CacheEntry<any>> = new Map();
  private readonly DEFAULT_TTL = 5 * 60 * 1000; // 5 minutes

  private getKey(type: string, id: string): string {
    return `${type}:${id}`;
  }

  private isExpired(entry: CacheEntry<any>): boolean {
    return Date.now() > entry.expiresAt;
  }

  get<T>(type: string, id: string): T | null {
    const key = this.getKey(type, id);
    const entry = this.cache.get(key);
    
    if (!entry) return null;
    if (this.isExpired(entry)) {
      this.cache.delete(key);
      return null;
    }
    
    return entry.data as T;
  }

  set<T>(type: string, id: string, data: T, ttlMs?: number): void {
    const key = this.getKey(type, id);
    this.cache.set(key, {
      data,
      expiresAt: Date.now() + (ttlMs || this.DEFAULT_TTL)
    });
  }

  invalidate(type: string, id: string): void {
    const key = this.getKey(type, id);
    this.cache.delete(key);
  }

  invalidateAll(type: string): void {
    for (const key of this.cache.keys()) {
      if (key.startsWith(`${type}:`)) {
        this.cache.delete(key);
      }
    }
  }

  clear(): void {
    this.cache.clear();
  }

  async getTeamMembers(organizationId: string): Promise<TeamMember[]> {
    const cached = this.get<TeamMember[]>('team', organizationId);
    if (cached) return cached;

    const members = await db.select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      branchId: users.branchId,
      departmentId: users.departmentId,
    })
    .from(users)
    .where(eq(users.organizationId, organizationId));

    const result = members.map(m => ({
      id: m.id,
      name: m.name || '',
      email: m.email,
      role: m.role,
      branchId: m.branchId,
      departmentId: m.departmentId,
    }));

    this.set('team', organizationId, result);
    return result;
  }

  async getOrganization(organizationId: string): Promise<OrgInfo | null> {
    const cached = this.get<OrgInfo>('org', organizationId);
    if (cached) return cached;

    const [org] = await db.select({
      id: organizations.id,
      name: organizations.name,
      timezone: organizations.timezone,
    })
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .limit(1);

    if (!org) return null;

    const result: OrgInfo = {
      id: org.id,
      name: org.name,
      timezone: org.timezone || 'UTC',
    };

    this.set('org', organizationId, result);
    return result;
  }

  async findTeamMemberByName(organizationId: string, name: string): Promise<TeamMember | null> {
    const members = await this.getTeamMembers(organizationId);
    const searchName = name.toLowerCase().trim();
    
    // Exact match first
    let match = members.find(m => 
      m.name.toLowerCase() === searchName
    );
    
    if (match) return match;
    
    // Partial match (first name or last name)
    const searchParts = searchName.split(' ').filter(p => p.length > 0);
    
    match = members.find(m => {
      const memberParts = m.name.toLowerCase().split(' ');
      return searchParts.some(sp => memberParts.some(mp => mp === sp));
    });
    
    if (match) return match;
    
    // Fuzzy match (contains)
    match = members.find(m => 
      m.name.toLowerCase().includes(searchName) ||
      searchName.includes(m.name.toLowerCase())
    );
    
    return match || null;
  }

  async findMultipleByName(organizationId: string, name: string): Promise<TeamMember[]> {
    const members = await this.getTeamMembers(organizationId);
    const searchName = name.toLowerCase().trim();
    
    return members.filter(m => {
      const memberName = m.name.toLowerCase();
      const searchParts = searchName.split(' ').filter(p => p.length > 0);
      
      // Check if any search part matches any part of member name
      return searchParts.some(sp => memberName.includes(sp));
    });
  }
}

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  branchId: string | null;
  departmentId: string | null;
}

interface OrgInfo {
  id: string;
  name: string;
  timezone: string;
}

export const ariaCache = new AriaCache();
export type { TeamMember, OrgInfo };
