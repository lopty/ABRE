import { Router } from 'express';
import { z } from 'zod';
import { storage } from './storage';
import { db } from './db';
import { eq, and, or, ne, sql } from 'drizzle-orm';
import {
  leads, 
  insertClientSchema, 
  insertClientInteractionSchema,
  insertReachOutAttemptSchema,
  clients,
  deals,
  type Client,
  type ClientInteraction,
  type ReachOutAttempt,
} from '@shared/schema';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import csv from 'csv-parser';
import fs from 'fs';
import os from 'os';
import path from 'path';
import * as XLSX from 'xlsx';
import { CRMEmailService } from './crmEmailService';
import { sendLeadAssignedEmail, crmBaseUrl } from './leadAssignmentEmail';
import { notificationEvents, NOTIFICATION_EVENTS } from './notificationEvents';

// CRM routes will use parent app authentication

const router = Router();
// Import files are read once and deleted, so the system temp folder is enough. It is always writable,
// including on Azure App Service where the app folder can be read-only.
const upload = multer({ dest: process.env.UPLOADS_DIR || path.join(os.tmpdir(), 'abre-uploads') });

// Middleware to check CRM access
const requireCRMAccess = (req: any, res: any, next: any) => {
  const user = req.user;
  const adminRoles = ['Admin', 'Branch Manager']; // Only Admins and Branch Managers for deletion
  
  // Allow all authenticated users to create leads (POST/import operations)
  if (req.method === 'POST' && (req.path === '/clients' || req.path === '/clients/import')) {
    return next(); // All authenticated users can add leads
  }
  
  // Allow all authenticated users to update leads (PUT operations)
  if (req.method === 'PUT' && req.path.includes('/clients/')) {
    return next(); // All authenticated users can update leads
  }
  
  // Only Admins can delete leads
  if (req.method === 'DELETE' && req.path.includes('/clients/')) {
    if (user.role !== 'Admin') {
      return res.status(403).json({ 
        message: 'Only Admins can delete leads' 
      });
    }
    return next();
  }
  
  // For other operations, allow GET (read) for all users
  if (req.method === 'GET') {
    return next();
  }
  
  // All other operations (like assign) require admin privileges
  if (!adminRoles.includes(user.role)) {
    return res.status(403).json({ 
      message: 'Admin or Branch Manager privileges required' 
    });
  }
  
  next();
};

// Get CRM statistics
router.get('/stats', async (req: any, res) => {
  try {
    const user = req.user;
    let clients: Client[];

    if (['Admin', 'Organization Owner'].includes(user.role)) {
      clients = await storage.getAllClients(user.organizationId);
    } else if (user.role === 'Branch Manager') {
      clients = await storage.getClientsByBranch(user.branchId, user.id);
    } else if (user.role === 'Coordinator') {
      clients = await storage.getClientsByDepartment(user.departmentId);
    } else if (user.role === 'Finance Manager') {
      clients = await storage.getClientsByDeal(user.organizationId);
    } else {
      clients = await storage.getClientsByUser(user.id);
    }

    const clientIds = clients.map(c => c.id);

    const WON_STAGES = new Set([
      'closed_won', 'closed', 'commission_received', 'commission_paid',
      'payment_received', 'tickets_issued', 'voucher_issued', 'visa_approved',
    ]);
    const LOST_STAGES = new Set(['closed_lost']);

    let activeClientIds = new Set<string>();
    let wonClientIds = new Set<string>();
    let totalDealValue = 0;

    if (clientIds.length > 0) {
      const { inArray } = await import('drizzle-orm');
      const clientDeals = await db
        .select({
          clientId: deals.clientId,
          stage: deals.stage,
          dealValue: deals.dealValue,
          finalPrice: deals.finalPrice,
        })
        .from(deals)
        .where(
          and(
            eq(deals.organizationId, user.organizationId),
            inArray(deals.clientId, clientIds)
          )
        );

      for (const d of clientDeals) {
        if (!LOST_STAGES.has(d.stage)) {
          activeClientIds.add(d.clientId);
          const val = parseFloat((d.finalPrice ?? d.dealValue ?? '0') as string) || 0;
          totalDealValue += val;
        }
        if (WON_STAGES.has(d.stage)) {
          wonClientIds.add(d.clientId);
        }
      }
    }

    const clientValue = clients.reduce((sum, c) => sum + parseFloat(c.value || '0'), 0);

    const stats = {
      totalClients: clients.length,
      activeClients: activeClientIds.size,
      totalValue: totalDealValue > 0 ? totalDealValue : clientValue,
      conversionRate: clients.length > 0
        ? Math.round((wonClientIds.size / clients.length) * 100)
        : 0,
    };

    res.json(stats);
  } catch (error) {
    console.error('Error fetching CRM stats:', error);
    res.status(500).json({ message: 'Failed to fetch CRM statistics' });
  }
});

// Check for duplicate clients based on email or phone
router.post('/clients/check-duplicates', requireCRMAccess, async (req: any, res) => {
  try {
    const user = req.user;
    const { email, phone } = req.body;
    
    if (!email && !phone) {
      return res.status(400).json({ message: 'Email or phone number required for duplicate check' });
    }
    
    let duplicates: Client[] = [];
    
    // Get all clients for the organization
    const allClients = await storage.getAllClients(user.organizationId);
    
    // Check for duplicates (case-insensitive email, exact phone match)
    if (email) {
      const emailDuplicates = allClients.filter(client => 
        client.email && client.email.toLowerCase() === email.toLowerCase()
      );
      duplicates = [...duplicates, ...emailDuplicates];
    }
    
    if (phone) {
      const phoneDuplicates = allClients.filter(client => 
        client.phone && client.phone === phone
      );
      duplicates = [...duplicates, ...phoneDuplicates];
    }
    
    // Remove duplicates from the results array
    const uniqueDuplicates = duplicates.filter((client, index, self) => 
      index === self.findIndex(c => c.id === client.id)
    );
    
    res.json({
      duplicates: uniqueDuplicates,
      hasDuplicates: uniqueDuplicates.length > 0
    });
  } catch (error) {
    console.error('Error checking for duplicates:', error);
    res.status(500).json({ message: 'Failed to check for duplicates' });
  }
});

// Get all duplicates for management (Admin only)
router.get('/clients/duplicates', requireCRMAccess, async (req: any, res) => {
  try {
    const user = req.user;
    
    // Only allow Admin users to view duplicates
    if (user.role !== 'Admin') {
      return res.status(403).json({ message: 'Only Admins can view duplicates' });
    }
    
    const allClients = await storage.getAllClients(user.organizationId);
    
    const duplicateGroups: { [key: string]: Client[] } = {};
    
    // Group by email (case-insensitive)
    allClients.forEach(client => {
      if (client.email) {
        const emailKey = client.email.toLowerCase();
        if (!duplicateGroups[emailKey]) {
          duplicateGroups[emailKey] = [];
        }
        duplicateGroups[emailKey].push(client);
      }
    });
    
    // Group by phone  
    allClients.forEach(client => {
      if (client.phone) {
        const phoneKey = `phone_${client.phone}`;
        if (!duplicateGroups[phoneKey]) {
          duplicateGroups[phoneKey] = [];
        }
        duplicateGroups[phoneKey].push(client);
      }
    });
    
    // Filter groups that have more than 1 client (actual duplicates)
    const actualDuplicates = Object.values(duplicateGroups)
      .filter(group => group.length > 1)
      .flat()
      .filter((client, index, self) => 
        index === self.findIndex(c => c.id === client.id)
      );
    
    res.json({
      duplicates: actualDuplicates,
      totalDuplicates: actualDuplicates.length
    });
  } catch (error) {
    console.error('Error getting duplicates:', error);
    res.status(500).json({ message: 'Failed to get duplicates' });
  }
});

// Bulk delete clients (Admin only)
router.delete('/clients/bulk', requireCRMAccess, async (req: any, res) => {
  try {
    const user = req.user;
    const { clientIds } = req.body;
    
    if (user.role !== 'Admin') {
      return res.status(403).json({ message: 'Only Admins can delete clients' });
    }
    
    if (!clientIds || !Array.isArray(clientIds) || clientIds.length === 0) {
      return res.status(400).json({ message: 'Client IDs array is required' });
    }
    
    // Delete clients one by one to ensure proper validation
    const deletedClients = [];
    const errors = [];
    
    for (const clientId of clientIds) {
      try {
        await storage.deleteClient(clientId, user.organizationId);
        deletedClients.push(clientId);
      } catch (error) {
        console.error(`Error deleting client ${clientId}:`, error);
        errors.push({ clientId, error: error instanceof Error ? error.message : 'Unknown error' });
      }
    }
    
    res.json({
      success: true,
      deletedCount: deletedClients.length,
      deletedClients,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    console.error('Error bulk deleting clients:', error);
    res.status(500).json({ message: 'Failed to bulk delete clients' });
  }
});

// Get clients
router.get('/clients', async (req: any, res) => {
  try {
    const user = req.user;
    let clients: Client[];
    
    // Role-based client filtering
    if (['Admin', 'Organization Owner'].includes(user.role)) {
      // Full org access
      clients = await storage.getAllClients(user.organizationId);
    } else if (user.role === 'Branch Manager') {
      // Branch-scoped: clients assigned to branch users OR created/imported by this branch manager
      clients = await storage.getClientsByBranch(user.branchId, user.id);
    } else if (user.role === 'Coordinator') {
      // Department-scoped
      clients = await storage.getClientsByDepartment(user.departmentId);
    } else if (user.role === 'Finance Manager') {
      // Only clients who have an active deal (deal customers)
      clients = await storage.getClientsByDeal(user.organizationId);
    } else {
      // HR Manager, Employee, Intern — own assigned + created
      clients = await storage.getClientsByUser(user.id);
    }
    
    res.json(clients);
  } catch (error) {
    console.error('Error fetching clients:', error);
    res.status(500).json({ message: 'Failed to fetch clients' });
  }
});

// Create client
router.post('/clients', requireCRMAccess, async (req: any, res) => {
  try {
    const user = req.user;
    
    console.log('Raw request body:', req.body);
    console.log('User info:', { id: user.id, organizationId: user.organizationId });
    
    // Validate required fields upfront
    if (!req.body.name || !req.body.company) {
      return res.status(400).json({ 
        message: 'Name and company are required fields' 
      });
    }
    
    if (!user.organizationId || !user.id) {
      return res.status(400).json({ 
        message: 'User session invalid - missing organization or user ID' 
      });
    }
    
    const clientDataToValidate = {
      name: req.body.name.trim(),
      company: req.body.company.trim(),
      email: req.body.email?.trim() || null,
      phone: req.body.phone?.trim() || null,
      address: req.body.address?.trim() || null,
      country: req.body.country?.trim() || null,
      industry: req.body.industry?.trim() || null,
      value: req.body.value?.toString() || '0',
      status: req.body.status || 'lead',
      dealDescription: req.body.dealDescription?.trim() || null,
      source: req.body.source || 'user_created',
      assignedUserId: user.id, // Auto-assign to self when creating
      assignedByUserId: user.id, // Self-assigned
      organizationId: user.organizationId,
      createdByUserId: user.id,
      leadTemperature: req.body.leadTemperature || 'cold',
      tags: req.body.tags || [],
      contactType: req.body.contactType || 'client'
    };
    
    console.log('Data to validate:', clientDataToValidate);
    
    const clientData = insertClientSchema.parse(clientDataToValidate);
    
    if (clientData.phone) {
      const existing = await db.select({ id: clients.id }).from(clients).where(
        and(
          eq(clients.organizationId, user.organizationId),
          eq(clients.phone, clientData.phone)
        )
      );
      if (existing.length > 0) {
        return res.status(409).json({ message: 'Phone already exists in this organization' });
      }
    }
    
    console.log('Validation passed, creating client...');
    let client;
    try {
      client = await storage.createClient(clientData);
    } catch (dbError: any) {
      if (dbError?.code === '23505' && dbError?.constraint?.includes('unique_org_phone')) {
        return res.status(409).json({ message: 'Phone already exists in this organization' });
      }
      throw dbError;
    }
    
    console.log('Client created successfully:', client.id);
    
    notificationEvents.emit(NOTIFICATION_EVENTS.LEAD_CREATED, {
      organizationId: user.organizationId,
      leadId: client.id,
      companyName: client.company || 'Unknown Company',
      contactName: client.name,
      assignedToId: client.assignedUserId,
      createdByName: user.name || user.email || 'Team Member',
      value: parseFloat(client.value || '0')
    });
    
    res.status(201).json(client);
  } catch (error: any) {
    console.error('Error creating client:', error);
    if (error?.code === '23505' && error?.constraint?.includes('unique_org_phone')) {
      return res.status(409).json({ message: 'Phone already exists in this organization' });
    }
    if (error instanceof z.ZodError) {
      console.error('Validation errors:', error.errors);
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors: error.errors.map(e => `${e.path.join('.')}: ${e.message}`)
      });
    }
    res.status(500).json({ message: 'Failed to create client', error: error instanceof Error ? error.message : 'Unknown error' });
  }
});

// Import clients from CSV or Excel - Pro plan required
router.post('/clients/import', requireCRMAccess, upload.single('file'), async (req: any, res) => {
  try {
    const user = req.user;
    
    // Check if user has Pro plan or higher for import
    const organization = await storage.getOrganization(user.organizationId);
    if (!organization || organization.plan === 'free') {
      return res.status(403).json({
        message: 'Import requires Pro plan. Please upgrade to import clients from files.',
        code: 'PRO_FEATURE_REQUIRED',
        requiresUpgrade: true,
        feature: 'csv_import'
      });
    }
    
    if (!req.file) {
      return res.status(400).json({ message: 'No file provided' });
    }

    // Only admins/org owners can specify a target branch; others default to their own branch
    const isAdmin = ['Admin', 'Organization Owner'].includes(user.role);
    const targetBranchId: string | null = isAdmin
      ? (req.body.branchId && req.body.branchId !== 'all' ? req.body.branchId : null)
      : (user.branchId || null);

    const errors: string[] = [];
    const importedClients: any[] = [];

    // Helper to detect country from phone number
    const detectCountryFromPhone = (phone: string): string => {
      if (!phone || !phone.startsWith('+')) return '';
      const countryMap: Record<string, string> = {
        '+1': 'United States', '+44': 'United Kingdom', '+971': 'United Arab Emirates',
        '+91': 'India', '+86': 'China', '+49': 'Germany', '+33': 'France',
        '+39': 'Italy', '+34': 'Spain', '+81': 'Japan', '+82': 'South Korea',
        '+61': 'Australia', '+55': 'Brazil', '+52': 'Mexico', '+27': 'South Africa',
        '+234': 'Nigeria', '+254': 'Kenya', '+233': 'Ghana', '+966': 'Saudi Arabia',
        '+65': 'Singapore', '+60': 'Malaysia', '+63': 'Philippines', '+62': 'Indonesia',
        '+7': 'Russia', '+380': 'Ukraine', '+48': 'Poland', '+31': 'Netherlands',
        '+32': 'Belgium', '+41': 'Switzerland', '+43': 'Austria', '+46': 'Sweden',
        '+47': 'Norway', '+45': 'Denmark', '+358': 'Finland', '+353': 'Ireland',
        '+351': 'Portugal', '+30': 'Greece', '+90': 'Turkey', '+20': 'Egypt',
        '+212': 'Morocco', '+213': 'Algeria', '+216': 'Tunisia',
      };
      const cleanPhone = phone.replace(/[^+\d]/g, '');
      return countryMap[cleanPhone.substring(0, 4)] ||
             countryMap[cleanPhone.substring(0, 3)] ||
             countryMap[cleanPhone.substring(0, 2)] || '';
    };

    const processRow = async (row: Record<string, any>) => {
      const phone = String(row.Phone || row.phone || '').trim();
      let country = String(row.Country || row.country || '').trim();
      if (!country && phone) country = detectCountryFromPhone(phone);

      const clientData: any = {
        name: String(row.Name || row.name || '').trim(),
        company: String(row.Company || row.company || row['Company Name'] || '').trim() || 'N/A',
        email: String(row.Email || row.email || '').trim() || null,
        phone: phone || null,
        country: country || null,
        dealDescription: String(row.DealDescription || row.dealDescription || row['Deal Description'] || row['Notes'] || row['notes'] || '').trim() || null,
        value: (row.Value || row.value || '0').toString(),
        status: String(row.Status || row.status || 'lead').toLowerCase(),
        industry: String(row.Industry || row.industry || '').trim() || null,
        source: 'user_created',
        organizationId: user.organizationId,
        createdByUserId: user.id,
        assignedUserId: user.id,
        assignedByUserId: user.id,
        branchId: targetBranchId,
      };

      if (!clientData.name) throw new Error('Name is required');
      const client = await storage.createClient(clientData);
      importedClients.push(client);
    };

    const fileName = req.file.originalname || '';
    const isExcel = /\.(xlsx|xls|xlsm)$/i.test(fileName) ||
      req.file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      req.file.mimetype === 'application/vnd.ms-excel';

    if (isExcel) {
      // Parse Excel file
      const workbook = XLSX.readFile(req.file.path);
      const sheetName = workbook.SheetNames[0];
      const rows: Record<string, any>[] = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });
      fs.unlinkSync(req.file.path);

      for (const row of rows) {
        try {
          await processRow(row);
        } catch (err: any) {
          errors.push(`Row "${row.Name || row.name || 'unknown'}": ${err.message || err}`);
        }
      }

      return res.json({ imported: importedClients.length, errorCount: errors.length, clients: importedClients, errors });
    } else {
      // Parse CSV file
      const results: any[] = [];
      fs.createReadStream(req.file.path)
        .pipe(csv())
        .on('data', (data) => results.push(data))
        .on('end', async () => {
          fs.unlinkSync(req.file.path);
          for (const row of results) {
            try {
              await processRow(row);
            } catch (err: any) {
              errors.push(`Row "${row.Name || row.name || 'unknown'}": ${err.message || err}`);
            }
          }
          res.json({ imported: importedClients.length, errorCount: errors.length, clients: importedClients, errors });
        })
        .on('error', (err) => {
          fs.unlinkSync(req.file.path);
          res.status(500).json({ message: 'Failed to parse CSV file' });
        });
    }
  } catch (error) {
    console.error('Error importing clients:', error);
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(500).json({ message: 'Failed to import clients' });
  }
});

// Update client (for status updates and notes) - Restricted updates for employees
router.put('/clients/:clientId', requireCRMAccess, async (req: any, res) => {
  try {
    const { clientId } = req.params;
    const user = req.user;
    const updates = req.body;
    
    console.log('Updating client:', { clientId, updates, userRole: user.role });
    
    if (!clientId) {
      return res.status(400).json({ message: 'Client ID is required' });
    }
    
    // Vital fields — only Admins, Branch Managers and Coordinators can change these
    const vitalFields = ['name', 'email', 'phone', 'company', 'address', 'country', 'industry', 'value'];
    const vitalFieldRoles = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'];
    
    // Finance Manager: can interact (notes, status, financial fields) but NOT vital identity fields
    // HR Manager + Employee + Intern: same restriction
    if (!vitalFieldRoles.includes(user.role)) {
      const restricted = Object.keys(updates).filter(field => vitalFields.includes(field));
      if (restricted.length > 0) {
        return res.status(403).json({ 
          message: `You do not have permission to change: ${restricted.join(', ')}. Please ask the assigned agent or a manager to update this information.`
        });
      }
    }
    
    // Process and convert dates properly
    const processedUpdates = { ...updates };
    
    // Handle lastReachedOut conversion
    if (updates.lastReachedOut !== undefined) {
      if (updates.lastReachedOut === null || updates.lastReachedOut === '') {
        processedUpdates.lastReachedOut = null;
      } else if (typeof updates.lastReachedOut === 'string') {
        try {
          processedUpdates.lastReachedOut = new Date(updates.lastReachedOut);
        } catch (dateError) {
          console.error('Invalid date format:', updates.lastReachedOut);
          return res.status(400).json({ message: 'Invalid date format for lastReachedOut' });
        }
      }
    }
    
    // Get existing client for status change detection
    const existingClient = await storage.getClientById(clientId);
    const oldStatus = existingClient?.status;
    
    const phoneToCheck = processedUpdates.phone?.trim() || null;
    if (phoneToCheck && existingClient && phoneToCheck !== existingClient.phone) {
      const existing = await db.select({ id: clients.id }).from(clients).where(
        and(
          eq(clients.organizationId, existingClient.organizationId),
          eq(clients.phone, phoneToCheck),
          ne(clients.id, clientId)
        )
      );
      if (existing.length > 0) {
        return res.status(409).json({ message: 'Phone already exists in this organization' });
      }
    }
    
    let client;
    try {
      client = await storage.updateClient(clientId, processedUpdates);
    } catch (dbError: any) {
      if (dbError?.code === '23505' && dbError?.constraint?.includes('unique_org_phone')) {
        return res.status(409).json({ message: 'Phone already exists in this organization' });
      }
      throw dbError;
    }
    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }
    
    // Send status change notification if status was updated and client is assigned
    if (updates.status && updates.status !== oldStatus && client.assignedUserId) {
      try {
        const assignee = await storage.getUserById(client.assignedUserId);
        if (assignee && assignee.email) {
          console.log(`📧 Sending status change email to ${assignee.email}`);
          await CRMEmailService.sendStatusChangeNotification(
            assignee.email,
            assignee.name,
            client,
            oldStatus || 'unknown',
            updates.status
          );
          console.log(`✅ Status change email sent successfully to ${assignee.email}`);
        }
      } catch (emailError) {
        console.error('❌ Failed to send status change email:', emailError);
        // Don't fail the update if email fails
      }
    }
    
    res.json(client);
  } catch (error: any) {
    console.error('Error updating client:', error);
    res.status(500).json({ 
      message: 'Failed to update client',
      error: error.message
    });
  }
});

// Assign client to user
router.put('/clients/:clientId/assign', requireCRMAccess, async (req: any, res) => {
  try {
    const { clientId } = req.params;
    const { userId, dealDescription } = req.body;
    const currentUser = req.user;
    const managementRoles = ['Admin', 'Manager', 'Branch Manager', 'Coordinator'];
    
    console.log('Assignment request:', { clientId, userId, dealDescription, assigner: currentUser?.name });
    
    if (!clientId) {
      return res.status(400).json({ message: 'Client ID is required' });
    }
    
    // Get current client data before assignment
    const existingClient = await storage.getClientById(clientId);
    if (!existingClient) {
      return res.status(404).json({ message: 'Client not found' });
    }
    
    // Permission check: Coordinators can reassign leads in their department, Admins/Branch Managers can reassign any leads
    const canReassign = currentUser.role === 'Admin' || 
                       currentUser.role === 'Branch Manager' || 
                       currentUser.role === 'Coordinator';
    
    if (userId !== currentUser.id && !canReassign) {
      return res.status(403).json({ 
        message: 'Only Coordinators, Branch Managers, and Admins can reassign leads to other users.' 
      });
    }
    
    // Update client with assignment and deal description
    const updateData: any = { 
      assignedUserId: userId || null,
      assignedByUserId: currentUser.id, // Track who made the assignment
      source: userId ? 'assigned' : 'user_created'
    };
    if (dealDescription) {
      updateData.dealDescription = dealDescription;
    }
    
    const client = await storage.updateClient(clientId, updateData);
    
    // Keep the lead in step with the contact, then email the new owner (with the CC list).
    let assignmentEmail;
    if (userId && userId !== existingClient.assignedUserId) {
      try {
        await db.update(leads).set({ assignedUserId: userId, updatedAt: new Date() }).where(eq(leads.clientId, clientId));
      } catch (e) {
        console.error('Failed to update the lead owner:', e);
      }
      assignmentEmail = await sendLeadAssignedEmail({
        organizationId: currentUser.organizationId, clientId, assigneeId: userId,
        assignerName: currentUser.name || 'your manager', baseUrl: crmBaseUrl(req),
      });
    }
    
    res.json({ ...client, assignmentEmail });
  } catch (error: any) {
    console.error('Error assigning client:', error);
    res.status(500).json({ 
      message: 'Failed to assign client',
      error: error.message
    });
  }
});

// Get client interactions
router.get('/clients/:clientId/interactions', async (req: any, res) => {
  try {
    const { clientId } = req.params;
    const interactions = await storage.getClientInteractions(clientId);
    res.json(interactions);
  } catch (error) {
    console.error('Error fetching client interactions:', error);
    res.status(500).json({ message: 'Failed to fetch client interactions' });
  }
});

// Create client interaction
router.post('/clients/:clientId/interactions', async (req: any, res) => {
  try {
    const { clientId } = req.params;
    const user = req.user;
    
    const interactionData = insertClientInteractionSchema.parse({
      ...req.body,
      clientId,
      userId: user.id
    });
    
    const interaction = await storage.createClientInteraction(interactionData);
    res.status(201).json(interaction);
  } catch (error) {
    console.error('Error creating client interaction:', error);
    res.status(500).json({ message: 'Failed to create client interaction' });
  }
});

// Record reach out attempt
router.post('/reach-out-attempts', async (req: any, res) => {
  try {
    const user = req.user;
    const { clientId, success, channel, notes } = req.body;
    
    console.log('Reach out attempt request:', { user: user?.id, clientId, success, channel, notes });
    
    if (!clientId) {
      return res.status(400).json({ message: 'Client ID is required' });
    }
    
    if (!user) {
      return res.status(401).json({ message: 'User not authenticated' });
    }
    
    // Direct database update to avoid storage method issues
    const client = await db.select().from(clients).where(eq(clients.id, clientId)).limit(1);
    if (!client || client.length === 0) {
      return res.status(404).json({ message: 'Client not found' });
    }
    
    const currentClient = client[0];
    
    // Build updates
    const updates: any = {
      lastReachedOut: new Date(),
      totalReachOutAttempts: (currentClient.totalReachOutAttempts || 0) + 1,
      updatedAt: new Date()
    };
    
    if (success) {
      updates.successfulReachOuts = (currentClient.successfulReachOuts || 0) + 1;
    } else {
      updates.unsuccessfulReachOuts = (currentClient.unsuccessfulReachOuts || 0) + 1;
    }
    
    // Add channel to reach out channels if not already present
    if (channel && (!currentClient.reachOutChannels || !currentClient.reachOutChannels.includes(channel))) {
      updates.reachOutChannels = [...(currentClient.reachOutChannels || []), channel];
    }
    
    // Update notes if provided - keep original user text without timestamps
    if (notes) {
      updates.notes = notes.trim();
    }
    
    // Direct database update
    await db.update(clients).set(updates).where(eq(clients.id, clientId));
    
    res.status(201).json({
      message: 'Reach out attempt recorded successfully',
      clientId: clientId
    });
  } catch (error) {
    console.error('Error recording reach out attempt:', error);
    res.status(500).json({ message: 'Failed to record reach out attempt' });
  }
});

// Delete client
router.delete('/clients/:clientId', requireCRMAccess, async (req: any, res) => {
  try {
    const { clientId } = req.params;
    const user = req.user;
    const managementRoles = ['Admin', 'Manager', 'Branch Manager', 'Coordinator'];
    
    console.log('Deleting client:', { clientId, user: user?.id });
    
    if (!clientId) {
      return res.status(400).json({ message: 'Client ID is required' });
    }
    
    // Check if client exists and user has permission to delete it
    const existingClient = await storage.getClientById(clientId);
    if (!existingClient) {
      return res.status(404).json({ message: 'Client not found' });
    }
    
    // Permission check: Only Admins can delete leads
    if (user.role !== 'Admin') {
      return res.status(403).json({ 
        message: 'Only Admins can delete leads' 
      });
    }
    
    // Delete the client
    const deleted = await storage.deleteClient(clientId);
    if (!deleted) {
      return res.status(404).json({ message: 'Client not found' });
    }
    
    console.log('✅ Client deleted successfully:', clientId);
    res.json({ 
      message: 'Client deleted successfully',
      clientId: clientId
    });
  } catch (error: any) {
    console.error('Error deleting client:', error);
    res.status(500).json({ 
      message: 'Failed to delete client',
      error: error.message
    });
  }
});

// Send bulk message to multiple CRM leads - accessible to all authenticated users in the organization
// For multiple clients: crafts personalized emails for each using their CRM data and email history
// GET active campaigns for the current user's org
router.get('/campaigns', async (req: any, res) => {
  try {
    const user = req.user;
    const { crmEmailCampaigns } = await import('../shared/schema');
    const campaigns = await db.select().from(crmEmailCampaigns)
      .where(and(
        eq(crmEmailCampaigns.organizationId, user.organizationId),
        eq(crmEmailCampaigns.userId, user.id)
      ))
      .orderBy(crmEmailCampaigns.createdAt);
    res.json(campaigns.map((c: any) => ({
      id: c.id,
      subject: c.subject,
      sentCount: c.sentCount,
      totalCount: c.totalCount,
      ratePerHour: c.ratePerHour,
      status: c.status,
      createdAt: c.createdAt,
      nextSendAt: c.nextSendAt,
    })));
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to fetch campaigns', error: error.message });
  }
});

// DELETE (cancel) a campaign
router.delete('/campaigns/:id', async (req: any, res) => {
  try {
    const user = req.user;
    const { crmEmailCampaigns } = await import('../shared/schema');
    await db.update(crmEmailCampaigns)
      .set({ status: 'cancelled', updatedAt: new Date() })
      .where(and(
        eq(crmEmailCampaigns.id, req.params.id),
        eq(crmEmailCampaigns.organizationId, user.organizationId),
        eq(crmEmailCampaigns.userId, user.id)
      ));
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to cancel campaign', error: error.message });
  }
});

router.post('/send-bulk-message', async (req: any, res) => {
  try {
    const { emails, subject, body, fromDisplayName, personalizeForEach, attachments, sendRate, cc, bcc, campaignType, campaignName } = req.body;
    const user = req.user;
    
    if (!emails || !Array.isArray(emails) || emails.length === 0) {
      return res.status(400).json({ message: 'No email recipients provided' });
    }
    
    if (!subject || !body) {
      return res.status(400).json({ message: 'Subject and body are required' });
    }

    // Admins and Branch Managers can send to any lead in the org
    const isManager = ['Admin', 'Branch Manager'].includes(user.role);

    // Fetch the relevant leads for personalization + optional restriction check
    const userLeads = await db.select()
      .from(clients)
      .where(
        isManager
          ? eq(clients.organizationId, user.organizationId)
          : and(
              eq(clients.organizationId, user.organizationId),
              or(
                eq(clients.assignedUserId, user.id),
                eq(clients.createdByUserId, user.id)
              )
            )
      );

    if (!isManager) {
      const userLeadEmails = userLeads.map((c: any) => c.email?.toLowerCase()).filter(Boolean);
      const notAssignedEmails = emails.filter((email: string) => !userLeadEmails.includes(email.toLowerCase()));
      if (notAssignedEmails.length > 0) {
        return res.status(403).json({ 
          message: `You can only send emails to leads assigned to you. The following are not your leads: ${notAssignedEmails.slice(0, 3).join(', ')}${notAssignedEmails.length > 3 ? '...' : ''}`
        });
      }
    }

    // Use the sender's (current user's) email configuration
    const { createBusinessEmailService, getEmailConversationHistory } = await import('./businessEmailService');
    const emailService = await createBusinessEmailService(user.organizationId, user.id);
    
    // Block sending if user hasn't configured their email
    if (!emailService) {
      return res.status(400).json({ 
        message: 'You must configure your email (SMTP) in Settings > Connected Apps before sending emails to clients.'
      });
    }

    // ── Rate-limited path: store as a campaign and process in background ──
    const ratePerHour = parseInt(sendRate, 10) || 0;
    if (ratePerHour > 0) {
      const { crmEmailCampaigns } = await import('../shared/schema');
      // Pre-filter: only include recipients that have a non-empty email address
      const validEmails = emails.filter((email: string) => typeof email === 'string' && email.trim().length > 0);
      if (validEmails.length === 0) {
        return res.status(400).json({ message: 'None of the selected contacts have an email address.' });
      }
      const recipients = validEmails.map((email: string) => {
        const client = userLeads.find((c: any) => c.email?.toLowerCase() === email.toLowerCase());
        return { email: email.trim(), name: client?.name };
      });
      const [campaign] = await db.insert(crmEmailCampaigns).values({
        organizationId: user.organizationId,
        userId: user.id,
        subject,
        bodyHtml: body.includes('<') ? body : body.replace(/\n/g, '<br>'),
        recipients,
        attachments: attachments && attachments.length > 0 ? attachments : null,
        ratePerHour,
        sentCount: 0,
        totalCount: recipients.length,
        status: 'pending',
        nextSendAt: new Date(),
        campaignType: campaignType || 'general',
        campaignName: campaignName || null,
      }).returning();

      const hoursNeeded = (recipients.length / ratePerHour).toFixed(1);
      return res.json({
        success: true,
        scheduled: true,
        campaignId: campaign.id,
        sentCount: 0,
        totalCount: recipients.length,
        ratePerHour,
        message: `Campaign queued: ${recipients.length} emails will be sent at ${ratePerHour}/hour (~${hoursNeeded}h to complete)`,
      });
    }

    let sentCount = 0;
    let failedCount = 0;
    const errors: string[] = [];

    // Fetch sender info for personalization
    const senderUser = await storage.getUser(user.id);
    const senderName = senderUser?.name || 'Team Member';
    const senderRole = senderUser?.jobTitle || senderUser?.role || 'Team Member';
    const org = await storage.getOrganization(user.organizationId);
    const companyName = org?.name || 'Our Company';

    // Send emails via the user's configured SMTP - personalize for each client
    for (const email of emails) {
      try {
        // Find the client data for this email
        const client = userLeads.find((c: any) => c.email?.toLowerCase() === email.toLowerCase());
        let personalizedSubject = subject;
        let personalizedBody = body;

        // If we have multiple recipients and personalizeForEach is enabled, personalize each email
        if (emails.length > 1 && personalizeForEach && client) {
          // Get email conversation history for this client
          const conversationHistory = await getEmailConversationHistory(user.organizationId, email, 5);
          
          // Build context-aware personalized email using the client data
          const firstName = client.name?.split(' ')[0] || client.name || 'there';
          
          // Replace all name placeholders anywhere in the body
          personalizedBody = body
            .replace(/\[First\s*Name\]/gi, firstName)
            .replace(/\{\{\s*first[_\s]?name\s*\}\}/gi, firstName)
            .replace(/Dear \w+,/i, `Dear ${firstName},`);
          
          // Add conversation context reference if there's history
          if (conversationHistory.length > 0) {
            const lastEmail = conversationHistory[0];
            const daysSinceLastContact = Math.floor((Date.now() - new Date(lastEmail.sentAt || lastEmail.receivedAt || 0).getTime()) / (1000 * 60 * 60 * 24));
            
            // Add subtle context reference if appropriate (not already mentioned)
            if (daysSinceLastContact > 0 && !personalizedBody.toLowerCase().includes('last conversation')) {
              // Don't modify if message is already well-crafted
            }
          }
          
          console.log(`[BulkEmail] Personalized email for ${firstName} (${email}), history: ${conversationHistory.length} emails`);
        } else if (client) {
          // At minimum, replace name placeholders with actual name
          const firstName = client.name?.split(' ')[0] || client.name || 'there';
          personalizedBody = body
            .replace(/\[First\s*Name\]/gi, firstName)
            .replace(/\{\{\s*first[_\s]?name\s*\}\}/gi, firstName);
        }

        const emailAttachments = attachments && Array.isArray(attachments) && attachments.length > 0
          ? attachments.map((att: { filename: string; data: string; contentType: string }) => ({
              filename: att.filename,
              data: Buffer.from(att.data, 'base64'),
              contentType: att.contentType,
            }))
          : undefined;

        const result = await emailService.sendEmail({
          to: email,
          subject: personalizedSubject,
          html: personalizedBody.includes('<') ? personalizedBody : personalizedBody.replace(/\n/g, '<br>'),
          text: personalizedBody.replace(/<[^>]*>/g, ''),
          attachments: emailAttachments,
          cc: Array.isArray(cc) && cc.length > 0 ? cc : undefined,
          bcc: Array.isArray(bcc) && bcc.length > 0 ? bcc : undefined,
          campaignType: campaignType || 'general',
          campaignName: campaignName || undefined,
          fromDisplayName: fromDisplayName || undefined,
        });
        if (result.success) {
          sentCount++;
        } else {
          failedCount++;
          errors.push(`${email}: ${result.error}`);
        }
      } catch (err: any) {
        failedCount++;
        errors.push(`${email}: ${err.message}`);
      }
    }

    res.json({ 
      success: true, 
      sentCount, 
      failedCount,
      message: failedCount > 0 
        ? `Sent ${sentCount} emails, ${failedCount} failed` 
        : `Successfully sent ${sentCount} emails`
    });
  } catch (error: any) {
    console.error('Error sending bulk message:', error);
    res.status(500).json({ 
      message: 'Failed to send messages',
      error: error.message
    });
  }
});

// ── Saved Email Templates ──────────────────────────────────────────────
router.get('/email-templates', async (req: any, res) => {
  try {
    const user = req.user;
    const result = await db.execute(sql`
      SELECT id, name, subject, from_display_name, sections_json, created_at
      FROM saved_email_templates
      WHERE organization_id = ${user.organizationId}
      ORDER BY created_at DESC
    `);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to load templates', error: error.message });
  }
});

router.post('/email-templates', async (req: any, res) => {
  try {
    const user = req.user;
    const { name, subject, fromDisplayName, sectionsJson } = req.body;
    if (!name?.trim()) return res.status(400).json({ message: 'Template name is required' });
    const result = await db.execute(sql`
      INSERT INTO saved_email_templates (organization_id, user_id, name, subject, from_display_name, sections_json)
      VALUES (${user.organizationId}, ${user.id}, ${name.trim()}, ${subject || ''}, ${fromDisplayName || ''}, ${sectionsJson || '[]'})
      RETURNING id, name, subject, from_display_name, sections_json, created_at
    `);
    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to save template', error: error.message });
  }
});

router.delete('/email-templates/:id', async (req: any, res) => {
  try {
    const user = req.user;
    await db.execute(sql`
      DELETE FROM saved_email_templates WHERE id = ${req.params.id} AND organization_id = ${user.organizationId}
    `);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to delete template', error: error.message });
  }
});

export { router as crmRoutes };
