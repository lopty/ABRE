// Asana Integration Service for Aria
// Supports both Replit's Asana connector and per-user OAuth tokens

import * as Asana from 'asana';
import { storage } from './storage';

let connectionSettings: any;

// Get access token from Replit connector (for admin/system use)
async function getAccessToken() {
  if (connectionSettings && connectionSettings.settings.expires_at && new Date(connectionSettings.settings.expires_at).getTime() > Date.now()) {
    return connectionSettings.settings.access_token;
  }
  
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=asana',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  const accessToken = connectionSettings?.settings?.access_token || connectionSettings.settings?.oauth?.credentials?.access_token;

  if (!connectionSettings || !accessToken) {
    throw new Error('Asana not connected');
  }
  return accessToken;
}

// Get access token for a specific user from database
async function getUserAccessToken(userId: string): Promise<string> {
  const integration = await storage.getUserIntegration(userId, 'asana');
  
  if (!integration || !integration.isConnected) {
    throw new Error('Asana not connected for this user');
  }
  
  if (integration.expiresAt && new Date(integration.expiresAt) < new Date()) {
    throw new Error('Asana token expired. Please reconnect your account.');
  }
  
  if (!integration.accessToken) {
    throw new Error('Asana access token not found');
  }
  
  return integration.accessToken;
}

// Get Asana API instances (system/admin)
async function getAsanaApiInstances() {
  const accessToken = await getAccessToken();
  const client = Asana.ApiClient.instance;
  const token = client.authentications['token'];
  token.accessToken = accessToken;

  return {
    tasksApi: new Asana.TasksApi(),
    projectsApi: new Asana.ProjectsApi(),
    usersApi: new Asana.UsersApi(),
    workspacesApi: new Asana.WorkspacesApi()
  };
}

// Get Asana API instances for a specific user
async function getUserAsanaApiInstances(userId: string) {
  const accessToken = await getUserAccessToken(userId);
  const client = Asana.ApiClient.instance;
  const token = client.authentications['token'];
  token.accessToken = accessToken;

  return {
    tasksApi: new Asana.TasksApi(),
    projectsApi: new Asana.ProjectsApi(),
    usersApi: new Asana.UsersApi(),
    workspacesApi: new Asana.WorkspacesApi()
  };
}

export interface AsanaTask {
  id: string;
  name: string;
  notes: string;
  dueOn?: Date;
  completed: boolean;
  assignee?: string;
  projectName?: string;
}

export interface AsanaProject {
  id: string;
  name: string;
  notes?: string;
}

// Helper to map task response
function mapTask(task: any): AsanaTask {
  return {
    id: task.gid,
    name: task.name,
    notes: task.notes || '',
    dueOn: task.due_on ? new Date(task.due_on) : undefined,
    completed: task.completed || false,
    assignee: task.assignee?.name,
    projectName: task.projects?.[0]?.name
  };
}

// Helper to map project response
function mapProject(proj: any): AsanaProject {
  return {
    id: proj.gid,
    name: proj.name,
    notes: proj.notes
  };
}

// Get user's workspaces (system/admin)
export async function getWorkspaces(): Promise<Array<{ id: string; name: string }>> {
  try {
    const { workspacesApi } = await getAsanaApiInstances();
    const response = await workspacesApi.getWorkspaces({});
    const workspaces = response.data || [];
    return workspaces.map((ws: any) => ({ id: ws.gid, name: ws.name }));
  } catch (error) {
    console.error('[Asana Service] Error fetching workspaces:', error);
    throw error;
  }
}

// Get user's workspaces for a specific user
export async function getUserWorkspaces(userId: string): Promise<Array<{ id: string; name: string }>> {
  try {
    const { workspacesApi } = await getUserAsanaApiInstances(userId);
    const response = await workspacesApi.getWorkspaces({});
    const workspaces = response.data || [];
    return workspaces.map((ws: any) => ({ id: ws.gid, name: ws.name }));
  } catch (error) {
    console.error('[Asana Service] Error fetching user workspaces:', error);
    throw error;
  }
}

// Get tasks assigned to the user (system/admin)
export async function getMyTasks(workspaceId?: string): Promise<AsanaTask[]> {
  try {
    const { tasksApi, usersApi, workspacesApi } = await getAsanaApiInstances();
    
    const userResponse = await usersApi.getUser('me', {});
    const user = userResponse.data;
    
    let wsId = workspaceId;
    if (!wsId) {
      const wsResponse = await workspacesApi.getWorkspaces({});
      const workspaces = wsResponse.data || [];
      if (workspaces.length > 0) {
        wsId = workspaces[0].gid;
      }
    }
    
    if (!wsId) {
      return [];
    }
    
    const tasksResponse = await tasksApi.getTasks({
      assignee: user.gid,
      workspace: wsId,
      opt_fields: 'name,notes,due_on,completed,assignee.name,projects.name'
    });
    
    const tasks = tasksResponse.data || [];
    return tasks.map(mapTask);
  } catch (error) {
    console.error('[Asana Service] Error fetching tasks:', error);
    throw error;
  }
}

// Get tasks assigned to a specific user
export async function getUserMyTasks(userId: string, workspaceId?: string): Promise<AsanaTask[]> {
  try {
    const { tasksApi, usersApi, workspacesApi } = await getUserAsanaApiInstances(userId);
    
    const userResponse = await usersApi.getUser('me', {});
    const user = userResponse.data;
    
    let wsId = workspaceId;
    if (!wsId) {
      const wsResponse = await workspacesApi.getWorkspaces({});
      const workspaces = wsResponse.data || [];
      if (workspaces.length > 0) {
        wsId = workspaces[0].gid;
      }
    }
    
    if (!wsId) {
      return [];
    }
    
    const tasksResponse = await tasksApi.getTasks({
      assignee: user.gid,
      workspace: wsId,
      opt_fields: 'name,notes,due_on,completed,assignee.name,projects.name'
    });
    
    const tasks = tasksResponse.data || [];
    return tasks.map(mapTask);
  } catch (error) {
    console.error('[Asana Service] Error fetching user tasks:', error);
    throw error;
  }
}

// Get incomplete tasks (system/admin)
export async function getIncompleteTasks(workspaceId?: string): Promise<AsanaTask[]> {
  const allTasks = await getMyTasks(workspaceId);
  return allTasks.filter(t => !t.completed);
}

// Get incomplete tasks for a specific user
export async function getUserIncompleteTasks(userId: string, workspaceId?: string): Promise<AsanaTask[]> {
  const allTasks = await getUserMyTasks(userId, workspaceId);
  return allTasks.filter(t => !t.completed);
}

// Get projects (system/admin)
export async function getProjects(workspaceId?: string): Promise<AsanaProject[]> {
  try {
    const { projectsApi, workspacesApi } = await getAsanaApiInstances();
    
    let wsId = workspaceId;
    if (!wsId) {
      const wsResponse = await workspacesApi.getWorkspaces({});
      const workspaces = wsResponse.data || [];
      if (workspaces.length > 0) {
        wsId = workspaces[0].gid;
      }
    }
    
    if (!wsId) {
      return [];
    }
    
    const projectsResponse = await projectsApi.getProjects({
      workspace: wsId,
      opt_fields: 'name,notes'
    });
    
    const projects = projectsResponse.data || [];
    return projects.map(mapProject);
  } catch (error) {
    console.error('[Asana Service] Error fetching projects:', error);
    throw error;
  }
}

// Get projects for a specific user
export async function getUserProjects(userId: string, workspaceId?: string): Promise<AsanaProject[]> {
  try {
    const { projectsApi, workspacesApi } = await getUserAsanaApiInstances(userId);
    
    let wsId = workspaceId;
    if (!wsId) {
      const wsResponse = await workspacesApi.getWorkspaces({});
      const workspaces = wsResponse.data || [];
      if (workspaces.length > 0) {
        wsId = workspaces[0].gid;
      }
    }
    
    if (!wsId) {
      return [];
    }
    
    const projectsResponse = await projectsApi.getProjects({
      workspace: wsId,
      opt_fields: 'name,notes'
    });
    
    const projects = projectsResponse.data || [];
    return projects.map(mapProject);
  } catch (error) {
    console.error('[Asana Service] Error fetching user projects:', error);
    throw error;
  }
}

// Get tasks from a specific project (system/admin)
export async function getProjectTasks(projectId: string): Promise<AsanaTask[]> {
  try {
    const { tasksApi } = await getAsanaApiInstances();
    
    const tasksResponse = await tasksApi.getTasksForProject(projectId, {
      opt_fields: 'name,notes,due_on,completed,assignee.name'
    });
    
    const tasks = tasksResponse.data || [];
    return tasks.map(mapTask);
  } catch (error) {
    console.error('[Asana Service] Error fetching project tasks:', error);
    throw error;
  }
}

// Get tasks from a specific project for a specific user
export async function getUserProjectTasks(userId: string, projectId: string): Promise<AsanaTask[]> {
  try {
    const { tasksApi } = await getUserAsanaApiInstances(userId);
    
    const tasksResponse = await tasksApi.getTasksForProject(projectId, {
      opt_fields: 'name,notes,due_on,completed,assignee.name'
    });
    
    const tasks = tasksResponse.data || [];
    return tasks.map(mapTask);
  } catch (error) {
    console.error('[Asana Service] Error fetching user project tasks:', error);
    throw error;
  }
}

// Check if Asana is connected (system/admin)
export async function isAsanaConnected(): Promise<boolean> {
  try {
    await getAccessToken();
    return true;
  } catch {
    return false;
  }
}

// Check if Asana is connected for a specific user
export async function isUserAsanaConnected(userId: string): Promise<boolean> {
  try {
    const integration = await storage.getUserIntegration(userId, 'asana');
    return !!(integration && integration.isConnected && integration.accessToken);
  } catch {
    return false;
  }
}
