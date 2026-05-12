import { Router, Request, Response } from 'express';
import { storage } from './storage';
import { OAuth2Client } from 'google-auth-library';
import { Client as MicrosoftClient } from '@microsoft/microsoft-graph-client';

const router = Router();

// Read credentials dynamically to ensure latest values are used
function getGoogleCredentials() {
  return {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET
  };
}

function getMicrosoftCredentials() {
  return {
    clientId: process.env.MICROSOFT_CLIENT_ID,
    clientSecret: process.env.MICROSOFT_CLIENT_SECRET
  };
}

function getAsanaCredentials() {
  return {
    clientId: process.env.ASANA_CLIENT_ID,
    clientSecret: process.env.ASANA_CLIENT_SECRET
  };
}

const getBaseUrl = () => {
  // First check for explicit APP_URL (for production deployments)
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/$/, ''); // Remove trailing slash if present
  }
  // Then check REPLIT_DOMAINS (for Replit environment)
  if (process.env.REPLIT_DOMAINS) {
    return `https://${process.env.REPLIT_DOMAINS.split(',')[0]}`;
  }
  // Fallback for local development
  return 'http://localhost:5000';
};

const PROVIDER_CONFIG: Record<string, {
  name: string;
  authUrl: string;
  tokenUrl: string;
  scopes: string[];
  icon: string;
  description: string;
}> = {
  'google-calendar': {
    name: 'Google Calendar',
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scopes: [
      'https://www.googleapis.com/auth/calendar.readonly',
      'https://www.googleapis.com/auth/calendar.events',
      'https://www.googleapis.com/auth/userinfo.email',
      'https://www.googleapis.com/auth/userinfo.profile'
    ],
    icon: 'Calendar',
    description: 'Sync with your Google Calendar'
  },
  'outlook': {
    name: 'Microsoft Outlook',
    authUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    scopes: [
      'openid',
      'profile',
      'email',
      'offline_access',
      'Mail.Read',
      'Mail.Send',
      'Calendars.ReadWrite'
    ],
    icon: 'Mail',
    description: 'Connect Microsoft Outlook email and calendar'
  },
  'asana': {
    name: 'Asana',
    authUrl: 'https://app.asana.com/-/oauth_authorize',
    tokenUrl: 'https://app.asana.com/-/oauth_token',
    scopes: ['default'],
    icon: 'CheckSquare',
    description: 'Sync tasks with Asana'
  }
};

router.get('/providers', (req: Request, res: Response) => {
  const providers = Object.entries(PROVIDER_CONFIG).map(([id, config]) => ({
    id,
    name: config.name,
    icon: config.icon,
    description: config.description,
    isConfigured: getProviderCredentials(id) !== null
  }));
  res.json(providers);
});

function getProviderCredentials(provider: string) {
  switch (provider) {
    case 'google-calendar': {
      const google = getGoogleCredentials();
      return google.clientId && google.clientSecret ? google : null;
    }
    case 'outlook': {
      const microsoft = getMicrosoftCredentials();
      console.log('Microsoft credentials check:', { 
        hasClientId: !!microsoft.clientId, 
        hasClientSecret: !!microsoft.clientSecret,
        secretLength: microsoft.clientSecret?.length 
      });
      return microsoft.clientId && microsoft.clientSecret ? microsoft : null;
    }
    case 'asana': {
      const asana = getAsanaCredentials();
      return asana.clientId && asana.clientSecret ? asana : null;
    }
    default:
      return null;
  }
}

router.get('/status', async (req: any, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const integrations = await storage.getUserIntegrations(userId);
    
    const status = Object.entries(PROVIDER_CONFIG).map(([providerId, config]) => {
      const integration = integrations.find(i => i.provider === providerId);
      return {
        provider: providerId,
        name: config.name,
        icon: config.icon,
        description: config.description,
        isConnected: integration?.isConnected || false,
        accountEmail: integration?.accountEmail || null,
        accountName: integration?.accountName || null,
        connectedAt: integration?.connectedAt || null,
        lastSyncedAt: integration?.lastSyncedAt || null,
        isConfigured: getProviderCredentials(providerId) !== null
      };
    });

    res.json(status);
  } catch (error) {
    console.error('Error getting integration status:', error);
    res.status(500).json({ message: 'Failed to get integration status' });
  }
});

router.get('/connect/:provider', async (req: any, res: Response) => {
  try {
    const { provider } = req.params;
    const userId = req.user?.id;
    
    if (!userId) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const config = PROVIDER_CONFIG[provider];
    if (!config) {
      return res.status(400).json({ message: 'Invalid provider' });
    }

    const credentials = getProviderCredentials(provider);
    if (!credentials) {
      return res.status(400).json({ 
        message: `${config.name} integration is not configured. Please contact your administrator.` 
      });
    }

    const baseUrl = getBaseUrl();
    const redirectUri = `${baseUrl}/api/integrations/callback/${provider}`;
    const state = Buffer.from(JSON.stringify({ userId, provider })).toString('base64');

    let authUrl: string;

    if (provider === 'google-calendar') {
      const oauth2Client = new OAuth2Client(
        credentials.clientId,
        credentials.clientSecret,
        redirectUri
      );
      
      authUrl = oauth2Client.generateAuthUrl({
        access_type: 'offline',
        scope: config.scopes,
        state,
        prompt: 'consent'
      });
    } else if (provider === 'outlook') {
      const params = new URLSearchParams({
        client_id: credentials.clientId,
        response_type: 'code',
        redirect_uri: redirectUri,
        response_mode: 'query',
        scope: config.scopes.join(' '),
        state,
        prompt: 'consent'
      });
      authUrl = `${config.authUrl}?${params.toString()}`;
    } else if (provider === 'asana') {
      const params = new URLSearchParams({
        client_id: credentials.clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        state
      });
      authUrl = `${config.authUrl}?${params.toString()}`;
    } else {
      return res.status(400).json({ message: 'Provider not supported' });
    }

    res.json({ authUrl });
  } catch (error) {
    console.error('Error initiating OAuth:', error);
    res.status(500).json({ message: 'Failed to initiate connection' });
  }
});

router.get('/callback/:provider', async (req: Request, res: Response) => {
  try {
    const { provider } = req.params;
    const { code, state, error: oauthError } = req.query;

    if (oauthError) {
      return res.redirect(`/settings?error=${encodeURIComponent(oauthError as string)}&provider=${provider}`);
    }

    if (!code || !state) {
      return res.redirect(`/settings?error=missing_params&provider=${provider}`);
    }

    let stateData: { userId: string; provider: string };
    try {
      stateData = JSON.parse(Buffer.from(state as string, 'base64').toString());
    } catch {
      return res.redirect(`/settings?error=invalid_state&provider=${provider}`);
    }

    const credentials = getProviderCredentials(provider);
    if (!credentials) {
      return res.redirect(`/settings?error=not_configured&provider=${provider}`);
    }

    const config = PROVIDER_CONFIG[provider];
    const baseUrl = getBaseUrl();
    const redirectUri = `${baseUrl}/api/integrations/callback/${provider}`;

    let tokenData: any;
    let accountEmail: string | null = null;
    let accountName: string | null = null;

    if (provider === 'google-calendar') {
      const oauth2Client = new OAuth2Client(
        credentials.clientId,
        credentials.clientSecret,
        redirectUri
      );
      
      const { tokens } = await oauth2Client.getToken(code as string);
      tokenData = tokens;

      oauth2Client.setCredentials(tokens);
      const oauth2 = (await import('googleapis')).google.oauth2({ version: 'v2', auth: oauth2Client });
      const userInfo = await oauth2.userinfo.get();
      accountEmail = userInfo.data.email || null;
      accountName = userInfo.data.name || null;
    } else if (provider === 'outlook') {
      const tokenResponse = await fetch(config.tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: credentials.clientId,
          client_secret: credentials.clientSecret,
          code: code as string,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code'
        })
      });
      tokenData = await tokenResponse.json();

      if (tokenData.error) {
        console.error('Outlook token error:', tokenData);
        return res.redirect(`/settings?error=token_error&provider=${provider}`);
      }

      try {
        const graphClient = MicrosoftClient.init({
          authProvider: (done) => done(null, tokenData.access_token)
        });
        const user = await graphClient.api('/me').get();
        accountEmail = user.mail || user.userPrincipalName || null;
        accountName = user.displayName || null;
      } catch (graphError: any) {
        console.error('Graph API error (non-fatal):', graphError.statusCode);
        accountEmail = 'Connected';
        accountName = 'Microsoft Account';
      }
    } else if (provider === 'asana') {
      const tokenResponse = await fetch(config.tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: credentials.clientId,
          client_secret: credentials.clientSecret,
          redirect_uri: redirectUri,
          code: code as string
        })
      });
      tokenData = await tokenResponse.json();

      if (tokenData.error) {
        console.error('Asana token error:', tokenData);
        return res.redirect(`/settings?error=token_error&provider=${provider}`);
      }

      if (tokenData.data) {
        accountEmail = tokenData.data.email || null;
        accountName = tokenData.data.name || null;
      }
    }

    const expiresAt = tokenData.expiry_date 
      ? new Date(tokenData.expiry_date)
      : tokenData.expires_in 
        ? new Date(Date.now() + tokenData.expires_in * 1000)
        : null;

    await storage.upsertUserIntegration({
      userId: stateData.userId,
      provider,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token || null,
      tokenType: tokenData.token_type || 'Bearer',
      scope: Array.isArray(config.scopes) ? config.scopes.join(' ') : config.scopes,
      expiresAt,
      isConnected: true,
      accountEmail,
      accountName,
      connectedAt: new Date(),
      lastSyncedAt: new Date()
    });

    res.redirect(`/settings?success=connected&provider=${provider}`);
  } catch (error) {
    console.error('OAuth callback error:', error);
    const { provider } = req.params;
    res.redirect(`/settings?error=callback_failed&provider=${provider}`);
  }
});

router.post('/disconnect/:provider', async (req: any, res: Response) => {
  try {
    const { provider } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const config = PROVIDER_CONFIG[provider];
    if (!config) {
      return res.status(400).json({ message: 'Invalid provider' });
    }

    await storage.deleteUserIntegration(userId, provider);

    res.json({ success: true, message: `${config.name} disconnected successfully` });
  } catch (error) {
    console.error('Error disconnecting integration:', error);
    res.status(500).json({ message: 'Failed to disconnect integration' });
  }
});

router.post('/refresh/:provider', async (req: any, res: Response) => {
  try {
    const { provider } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const integration = await storage.getUserIntegration(userId, provider);
    if (!integration || !integration.refreshToken) {
      return res.status(400).json({ message: 'No refresh token available. Please reconnect.' });
    }

    const credentials = getProviderCredentials(provider);
    if (!credentials) {
      return res.status(400).json({ message: 'Provider not configured' });
    }

    const config = PROVIDER_CONFIG[provider];
    let newTokenData: any;

    if (provider === 'google-calendar') {
      const oauth2Client = new OAuth2Client(
        credentials.clientId,
        credentials.clientSecret
      );
      oauth2Client.setCredentials({ refresh_token: integration.refreshToken });
      const { credentials: newCredentials } = await oauth2Client.refreshAccessToken();
      newTokenData = newCredentials;
    } else if (provider === 'outlook') {
      const tokenResponse = await fetch(config.tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: credentials.clientId,
          client_secret: credentials.clientSecret,
          refresh_token: integration.refreshToken,
          grant_type: 'refresh_token'
        })
      });
      newTokenData = await tokenResponse.json();
    } else if (provider === 'asana') {
      const tokenResponse = await fetch(config.tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          client_id: credentials.clientId,
          client_secret: credentials.clientSecret,
          refresh_token: integration.refreshToken
        })
      });
      newTokenData = await tokenResponse.json();
    }

    if (newTokenData.error) {
      await storage.updateUserIntegration(userId, provider, { isConnected: false });
      return res.status(400).json({ message: 'Token refresh failed. Please reconnect.' });
    }

    const expiresAt = newTokenData.expiry_date 
      ? new Date(newTokenData.expiry_date)
      : newTokenData.expires_in 
        ? new Date(Date.now() + newTokenData.expires_in * 1000)
        : null;

    await storage.updateUserIntegration(userId, provider, {
      accessToken: newTokenData.access_token,
      refreshToken: newTokenData.refresh_token || integration.refreshToken,
      expiresAt,
      lastSyncedAt: new Date()
    });

    res.json({ success: true, message: 'Token refreshed successfully' });
  } catch (error) {
    console.error('Error refreshing token:', error);
    res.status(500).json({ message: 'Failed to refresh token' });
  }
});

export async function handleOAuthCallback(req: Request, res: Response) {
  try {
    const { provider } = req.params;
    const { code, state, error: oauthError } = req.query;

    if (oauthError) {
      return res.redirect(`/settings?error=${encodeURIComponent(oauthError as string)}&provider=${provider}`);
    }

    if (!code || !state) {
      return res.redirect(`/settings?error=missing_params&provider=${provider}`);
    }

    let stateData: { userId: string; provider: string };
    try {
      stateData = JSON.parse(Buffer.from(state as string, 'base64').toString());
    } catch {
      return res.redirect(`/settings?error=invalid_state&provider=${provider}`);
    }

    const credentials = getProviderCredentials(provider);
    if (!credentials) {
      return res.redirect(`/settings?error=not_configured&provider=${provider}`);
    }

    const config = PROVIDER_CONFIG[provider];
    const baseUrl = getBaseUrl();
    const redirectUri = `${baseUrl}/api/integrations/callback/${provider}`;

    let tokenData: any;
    let accountEmail: string | null = null;
    let accountName: string | null = null;

    if (provider === 'google-calendar') {
      const oauth2Client = new OAuth2Client(
        credentials.clientId,
        credentials.clientSecret,
        redirectUri
      );
      
      const { tokens } = await oauth2Client.getToken(code as string);
      tokenData = tokens;

      oauth2Client.setCredentials(tokens);
      const oauth2 = (await import('googleapis')).google.oauth2({ version: 'v2', auth: oauth2Client });
      const userInfo = await oauth2.userinfo.get();
      accountEmail = userInfo.data.email || null;
      accountName = userInfo.data.name || null;
    } else if (provider === 'outlook') {
      const tokenResponse = await fetch(config.tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: credentials.clientId,
          client_secret: credentials.clientSecret,
          code: code as string,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code'
        })
      });
      tokenData = await tokenResponse.json();

      if (tokenData.error) {
        console.error('Outlook token error:', tokenData);
        return res.redirect(`/settings?error=token_error&provider=${provider}`);
      }

      try {
        const graphClient = MicrosoftClient.init({
          authProvider: (done) => done(null, tokenData.access_token)
        });
        const user = await graphClient.api('/me').get();
        accountEmail = user.mail || user.userPrincipalName || null;
        accountName = user.displayName || null;
      } catch (graphError: any) {
        console.error('Graph API error (non-fatal):', graphError.statusCode);
        accountEmail = 'Connected';
        accountName = 'Microsoft Account';
      }
    } else if (provider === 'asana') {
      const tokenResponse = await fetch(config.tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: credentials.clientId,
          client_secret: credentials.clientSecret,
          redirect_uri: redirectUri,
          code: code as string
        })
      });
      tokenData = await tokenResponse.json();

      if (tokenData.error) {
        console.error('Asana token error:', tokenData);
        return res.redirect(`/settings?error=token_error&provider=${provider}`);
      }

      if (tokenData.data) {
        accountEmail = tokenData.data.email || null;
        accountName = tokenData.data.name || null;
      }
    }

    const expiresAt = tokenData.expiry_date 
      ? new Date(tokenData.expiry_date)
      : tokenData.expires_in 
        ? new Date(Date.now() + tokenData.expires_in * 1000)
        : null;

    await storage.upsertUserIntegration({
      userId: stateData.userId,
      provider,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token || null,
      tokenType: tokenData.token_type || 'Bearer',
      scope: Array.isArray(config.scopes) ? config.scopes.join(' ') : config.scopes,
      expiresAt,
      isConnected: true,
      accountEmail,
      accountName,
      connectedAt: new Date(),
      lastSyncedAt: new Date()
    });

    res.redirect(`/settings?success=connected&provider=${provider}`);
  } catch (error) {
    console.error('OAuth callback error:', error);
    const { provider } = req.params;
    res.redirect(`/settings?error=callback_failed&provider=${provider}`);
  }
}

export default router;
