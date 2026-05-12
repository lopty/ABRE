import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';

interface WebSocketClient extends WebSocket {
  organizationId?: string;
  userId?: string;
}

export class RealTimeSync {
  private wss: WebSocketServer;
  private clients: Map<string, Set<WebSocketClient>> = new Map();

  constructor(server: Server) {
    this.wss = new WebSocketServer({ 
      noServer: true
    });

    this.wss.on('connection', this.handleConnection.bind(this));
    
    // Only handle upgrades for our specific path, let other websocket connections pass through
    server.on('upgrade', (request, socket, head) => {
      const pathname = new URL(request.url || '', `http://${request.headers.host}`).pathname;
      
      if (pathname === '/ws/subscription-updates') {
        this.wss.handleUpgrade(request, socket, head, (ws) => {
          this.wss.emit('connection', ws, request);
        });
      }
      // Don't handle other paths - let them pass through to Vite HMR
    });
    
    console.log('🔗 Real-time subscription sync WebSocket server started');
  }

  private handleConnection(ws: WebSocketClient) {
    console.log('📱 New WebSocket connection established');

    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        if (message.type === 'subscribe' && message.organizationId) {
          ws.organizationId = message.organizationId;
          ws.userId = message.userId;
          
          // Add client to organization group
          if (!this.clients.has(message.organizationId)) {
            this.clients.set(message.organizationId, new Set());
          }
          this.clients.get(message.organizationId)!.add(ws);
          
          console.log(`📋 Client subscribed to organization ${message.organizationId}`);
          
          // Send confirmation
          ws.send(JSON.stringify({
            type: 'subscription_confirmed',
            organizationId: message.organizationId
          }));
        }
      } catch (error) {
        console.error('❌ WebSocket message error:', error);
      }
    });

    ws.on('close', () => {
      if (ws.organizationId) {
        const orgClients = this.clients.get(ws.organizationId);
        if (orgClients) {
          orgClients.delete(ws);
          if (orgClients.size === 0) {
            this.clients.delete(ws.organizationId);
          }
        }
        console.log(`📤 Client disconnected from organization ${ws.organizationId}`);
      }
    });

    ws.on('error', (error) => {
      console.error('❌ WebSocket error:', error);
    });
  }

  // Notify organization clients about plan changes
  notifyPlanUpdate(organizationId: string, planData: any) {
    const orgClients = this.clients.get(organizationId);
    if (!orgClients || orgClients.size === 0) {
      console.log(`📭 No active clients for organization ${organizationId}`);
      return;
    }

    const message = JSON.stringify({
      type: 'plan_updated',
      organizationId,
      planData: planData,
      timestamp: new Date().toISOString()
    });

    let successCount = 0;
    orgClients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send(message);
          successCount++;
        } catch (error) {
          console.error('❌ Failed to send message to client:', error);
        }
      }
    });

    console.log(`📢 Plan update notification sent to ${successCount} clients for organization ${organizationId}`);
  }

  // Notify about subscription status changes
  notifySubscriptionUpdate(organizationId: string, subscriptionData: any) {
    this.notifyPlanUpdate(organizationId, {
      type: 'subscription_status_change',
      ...subscriptionData
    });
  }

  // Get active connection count for analytics
  getActiveConnections(): number {
    let total = 0;
    this.clients.forEach(orgClients => {
      total += orgClients.size;
    });
    return total;
  }

  // Get organization-specific connection count
  getOrganizationConnections(organizationId: string): number {
    const orgClients = this.clients.get(organizationId);
    return orgClients ? orgClients.size : 0;
  }
}

export let realTimeSync: RealTimeSync;

export function initializeRealTimeSync(server: Server) {
  realTimeSync = new RealTimeSync(server);
  return realTimeSync;
}