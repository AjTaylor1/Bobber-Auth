/**
 * API Gateway Server with Scope-Based Authorization
 * 
 * This server provides:
 * - OAuth-like authorization flow
 * - Scope management endpoints
 * - JWT token generation and validation
 * - Protected API routes with scope requirements
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const { 
  auth, 
  grantScopes, 
  revokeScopes, 
  getUserScopes,
  generateAccessToken,
  verifyAccessToken,
  revokeAccessToken,
  db
} = require('./auth-extended');
const { 
  getAllScopes, 
  getScopeDetails, 
  filterValidScopes,
  SCOPES 
} = require('./scopes');
const {
  requireAuth,
  requireScope,
  requireAnyScope,
  requireAllScopes,
  logApiRequest,
  authErrorHandler
} = require('./middleware');

const app = express();
const PORT = process.env.GATEWAY_PORT || 3001;

// Middleware
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Session-based authentication middleware
// This allows the Gateway to recognize users authenticated via the main auth server
app.use(async (req, res, next) => {
  try {
    // Debug: Log all cookies received
    const cookies = req.headers.cookie;
    console.log('[Session Middleware] Cookies received:', cookies || 'NONE');
    
    if (cookies) {
      // Parse Better Auth session
      const sessionMatch = cookies.match(/better-auth\.session_token=([^;]+)/);
      console.log('[Session Middleware] Session token match:', sessionMatch ? 'FOUND' : 'NOT FOUND');
      
      if (sessionMatch) {
        // URL-decode the session token (cookies are URL-encoded)
        const fullToken = decodeURIComponent(sessionMatch[1]);
        console.log('[Session Middleware] Full token (decoded):', fullToken.substring(0, 20) + '...');
        
        // Better Auth stores only the token part (before the dot) in the database
        // Format: token.signature -> we need just the token part
        const tokenPart = fullToken.split('.')[0];
        console.log('[Session Middleware] Token part for DB:', tokenPart.substring(0, 20) + '...');
        
        // Query database for session
        const session = db.prepare(`
          SELECT s.*, u.id as userId, u.email, u.name
          FROM session s
          JOIN user u ON s.userId = u.id
          WHERE s.token = ? AND s.expiresAt > ?
        `).get(tokenPart, Date.now());
        
        console.log('[Session Middleware] Database lookup:', session ? 'USER FOUND ✓' : 'NO USER');
        
        if (session) {
          // Attach user info to request
          req.user = {
            id: session.userId,
            email: session.email,
            name: session.name,
            sessionId: session.id,
            scopes: getUserScopes(session.userId)
          };
          req.sessionToken = tokenPart;
          console.log('[Session Middleware] User attached:', req.user.email);
        }
      }
    }
  } catch (error) {
    console.error('[Session Middleware] Error:', error);
  }
  next();
});

app.use(logApiRequest);

// ============================================================================
// SCOPE MANAGEMENT ENDPOINTS
// ============================================================================

/**
 * GET /api/scopes
 * Get all available scopes
 */
app.get('/api/scopes', (req, res) => {
  // Group scopes by category for frontend display
  const scopesByCategory = {};
  
  Object.entries(SCOPES).forEach(([name, details]) => {
    const category = details.category;
    if (!scopesByCategory[category]) {
      scopesByCategory[category] = [];
    }
    scopesByCategory[category].push({
      name,
      description: details.description
    });
  });

  res.json({
    scopes: scopesByCategory,
    total: Object.keys(SCOPES).length
  });
});

/**
 * GET /api/scopes/:scope
 * Get details for a specific scope
 */
app.get('/api/scopes/:scope', (req, res) => {
  const { scope } = req.params;
  const details = getScopeDetails(scope);

  if (!details) {
    return res.status(404).json({
      error: 'not_found',
      message: `Scope '${scope}' not found`
    });
  }

  res.json({
    name: scope,
    ...details
  });
});

/**
 * GET /api/user/scopes
 * Get current user's granted scopes
 */
app.get('/api/user/scopes', requireAuth, (req, res) => {
  const scopes = getUserScopes(req.user.id);
  
  res.json({
    userId: req.user.id,
    scopes,
    total: scopes.length
  });
});

/**
 * POST /api/user/scopes/grant
 * Grant scopes to current user (for testing/admin)
 */
app.post('/api/user/scopes/grant', requireAuth, (req, res) => {
  const { scopes } = req.body;

  if (!scopes || !Array.isArray(scopes)) {
    return res.status(400).json({
      error: 'bad_request',
      message: 'Scopes must be an array'
    });
  }

  const grantedScopes = grantScopes(req.user.id, scopes, req.user.id);

  res.json({
    message: 'Scopes granted successfully',
    granted: grantedScopes,
    total: grantedScopes.length
  });
});

/**
 * POST /api/user/scopes/revoke
 * Revoke scopes from current user
 */
app.post('/api/user/scopes/revoke', requireAuth, (req, res) => {
  const { scopes } = req.body;

  if (!scopes || !Array.isArray(scopes)) {
    return res.status(400).json({
      error: 'bad_request',
      message: 'Scopes must be an array'
    });
  }

  revokeScopes(req.user.id, scopes);

  res.json({
    message: 'Scopes revoked successfully',
    revoked: scopes
  });
});

// ============================================================================
// DEV DASHBOARD / TOKEN MANAGEMENT ENDPOINTS
// ============================================================================

/**
 * POST /api/user/token
 * Generate JWT token for current authenticated user
 * Used by dev dashboard to create tokens for testing
 */
app.post('/api/user/token', requireAuth, (req, res) => {
  const { scopes: requestedScopes, clientId } = req.body;
  
  // Get user's granted scopes
  const userScopes = getUserScopes(req.user.id);
  
  // If specific scopes requested, validate them
  let tokenScopes = userScopes;
  if (requestedScopes && Array.isArray(requestedScopes)) {
    const validRequested = filterValidScopes(requestedScopes);
    // Only include scopes the user actually has
    tokenScopes = validRequested.filter(scope => userScopes.includes(scope));
  }
  
  // Generate JWT token
  const tokenResponse = generateAccessToken(
    req.user.id,
    tokenScopes,
    clientId || 'dev-dashboard'
  );
  
  // Extract the actual JWT token string
  const token = tokenResponse.access_token;
  
  // Decode to show payload
  const parts = token.split('.');
  const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
  
  res.json({
    access_token: token,  // OAuth 2.0 standard field name
    token_type: 'Bearer',
    expires_in: 3600,
    scopes: tokenScopes,
    payload,
    user: {
      id: req.user.id,
      email: req.user.email,
      name: req.user.name
    },
    expiresAt: new Date(payload.exp * 1000).toISOString()
  });
});

/**
 * GET /api/user/tokens
 * Get all active tokens for current user
 */
app.get('/api/user/tokens', requireAuth, (req, res) => {
  try {
    const tokens = db.prepare(`
      SELECT
        id,
        userId,
        clientId,
        scopes,
        createdAt,
        expiresAt,
        lastUsedAt,
        revokedAt
      FROM access_token
      WHERE userId = ? AND revokedAt IS NULL AND expiresAt > ?
      ORDER BY createdAt DESC
    `).all(req.user.id, Date.now());
    
    res.json({
      tokens: tokens.map(t => ({
        ...t,
        scopes: t.scopes.split(' '),
        createdAt: new Date(t.createdAt).toISOString(),
        expiresAt: new Date(t.expiresAt).toISOString(),
        lastUsedAt: t.lastUsedAt ? new Date(t.lastUsedAt).toISOString() : null
      })),
      total: tokens.length
    });
  } catch (error) {
    res.json({
      tokens: [],
      total: 0,
      note: 'Token tracking not yet implemented in database'
    });
  }
});

// ============================================================================
// OAUTH-LIKE AUTHORIZATION FLOW
// ============================================================================

/**
 * GET /api/oauth/authorize
 * Authorization endpoint - request user consent for scopes
 */
app.get('/api/oauth/authorize', async (req, res) => {
  const { 
    response_type, 
    scope, 
    client_id, 
    redirect_uri, 
    state,
    code_challenge,
    code_challenge_method 
  } = req.query;

  // Validate required parameters
  if (!response_type || response_type !== 'code') {
    return res.status(400).json({
      error: 'invalid_request',
      message: 'response_type must be "code"'
    });
  }

  if (!scope) {
    return res.status(400).json({
      error: 'invalid_request',
      message: 'scope parameter is required'
    });
  }

  if (!redirect_uri) {
    return res.status(400).json({
      error: 'invalid_request',
      message: 'redirect_uri is required'
    });
  }

  // Parse and validate scopes
  const requestedScopes = scope.split(' ').filter(s => s);
  const validScopes = filterValidScopes(requestedScopes);

  if (validScopes.length === 0) {
    return res.status(400).json({
      error: 'invalid_scope',
      message: 'No valid scopes requested'
    });
  }

  // Return authorization request details
  // In a real app, this would redirect to a consent page
  res.json({
    message: 'Authorization request received',
    authorization: {
      response_type,
      client_id: client_id || 'default',
      redirect_uri,
      state,
      requested_scopes: validScopes,
      code_challenge: code_challenge || null,
      code_challenge_method: code_challenge_method || null
    },
    next_step: 'POST /api/oauth/consent with user authentication'
  });
});

/**
 * POST /api/oauth/consent
 * User grants consent for requested scopes
 */
app.post('/api/oauth/consent', requireAuth, (req, res) => {
  const {
    client_id,
    redirect_uri,
    scopes,
    state,
    code_challenge,
    code_challenge_method
  } = req.body;

  if (!scopes || !Array.isArray(scopes)) {
    return res.status(400).json({
      error: 'invalid_request',
      message: 'scopes must be an array'
    });
  }

  const validScopes = filterValidScopes(scopes);

  if (validScopes.length === 0) {
    return res.status(400).json({
      error: 'invalid_scope',
      message: 'No valid scopes provided'
    });
  }

  // Grant scopes to user
  grantScopes(req.user.id, validScopes, req.user.id);

  // Generate authorization code
  const code = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + (10 * 60 * 1000); // 10 minutes

  // Store authorization code
  const stmt = db.prepare(`
    INSERT INTO authorization_code 
    (id, code, userId, clientId, scopes, redirectUri, codeChallenge, codeChallengeMethod, expiresAt, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    crypto.randomUUID(),
    code,
    req.user.id,
    client_id || 'default',
    validScopes.join(' '),
    redirect_uri,
    code_challenge || null,
    code_challenge_method || null,
    expiresAt,
    Date.now()
  );

  // Build redirect URL
  const redirectUrl = new URL(redirect_uri);
  redirectUrl.searchParams.set('code', code);
  if (state) {
    redirectUrl.searchParams.set('state', state);
  }

  res.json({
    message: 'Consent granted',
    code,
    redirect_uri: redirectUrl.toString(),
    granted_scopes: validScopes
  });
});

/**
 * POST /api/oauth/token
 * Exchange authorization code for access token
 */
app.post('/api/oauth/token', (req, res) => {
  const {
    grant_type,
    code,
    redirect_uri,
    client_id,
    code_verifier
  } = req.body;

  if (grant_type !== 'authorization_code') {
    return res.status(400).json({
      error: 'unsupported_grant_type',
      message: 'Only authorization_code grant type is supported'
    });
  }

  if (!code) {
    return res.status(400).json({
      error: 'invalid_request',
      message: 'code is required'
    });
  }

  // Retrieve authorization code
  const stmt = db.prepare(`
    SELECT * FROM authorization_code 
    WHERE code = ? AND used = 0 AND expiresAt > ?
  `);

  const authCode = stmt.get(code, Date.now());

  if (!authCode) {
    return res.status(400).json({
      error: 'invalid_grant',
      message: 'Invalid or expired authorization code'
    });
  }

  // Verify PKCE if code_challenge was provided
  if (authCode.codeChallenge && code_verifier) {
    const hash = crypto
      .createHash('sha256')
      .update(code_verifier)
      .digest('base64url');

    if (hash !== authCode.codeChallenge) {
      return res.status(400).json({
        error: 'invalid_grant',
        message: 'Invalid code_verifier'
      });
    }
  }

  // Mark code as used
  db.prepare(`
    UPDATE authorization_code SET used = 1 WHERE code = ?
  `).run(code);

  // Generate access token
  const scopes = authCode.scopes.split(' ');
  const tokenResponse = generateAccessToken(
    authCode.userId,
    scopes,
    authCode.clientId
  );

  res.json(tokenResponse);
});

/**
 * POST /api/oauth/revoke
 * Revoke an access token
 */
app.post('/api/oauth/revoke', (req, res) => {
  const { token } = req.body;

  if (!token) {
    return res.status(400).json({
      error: 'invalid_request',
      message: 'token is required'
    });
  }

  revokeAccessToken(token);

  res.json({
    message: 'Token revoked successfully'
  });
});

// ============================================================================
// EXAMPLE PROTECTED API ROUTES
// ============================================================================

/**
 * GET /api/profile
 * Get user profile (requires read:profile scope)
 */
app.get('/api/profile', requireAuth, requireScope('read:profile'), (req, res) => {
  // Get user from database
  const user = db.prepare('SELECT id, email, name, createdAt FROM user WHERE id = ?')
    .get(req.user.id);

  if (!user) {
    return res.status(404).json({
      error: 'not_found',
      message: 'User not found'
    });
  }

  res.json({
    profile: user,
    scopes: req.user.scopes
  });
});

/**
 * PUT /api/profile
 * Update user profile (requires write:profile scope)
 */
app.put('/api/profile', requireAuth, requireScope('write:profile'), (req, res) => {
  const { name } = req.body;

  if (!name) {
    return res.status(400).json({
      error: 'bad_request',
      message: 'name is required'
    });
  }

  db.prepare('UPDATE user SET name = ?, updatedAt = ? WHERE id = ?')
    .run(name, Date.now(), req.user.id);

  res.json({
    message: 'Profile updated successfully',
    name
  });
});

/**
 * GET /api/photos
 * List user's photos (requires read:photos scope)
 */
app.get('/api/photos', requireAuth, requireScope('read:photos'), (req, res) => {
  res.json({
    message: 'Photos endpoint',
    photos: [
      { id: 1, title: 'Sample Photo 1', url: '/photos/1.jpg' },
      { id: 2, title: 'Sample Photo 2', url: '/photos/2.jpg' }
    ],
    note: 'This is a demo endpoint. Implement your actual photo logic here.'
  });
});

/**
 * POST /api/photos
 * Upload a photo (requires create:photos scope)
 */
app.post('/api/photos', requireAuth, requireScope('create:photos'), (req, res) => {
  const { title, url } = req.body;

  res.json({
    message: 'Photo uploaded successfully',
    photo: { id: Date.now(), title, url },
    note: 'This is a demo endpoint. Implement your actual photo upload logic here.'
  });
});

/**
 * DELETE /api/photos/:id
 * Delete a photo (requires delete:photos scope)
 */
app.delete('/api/photos/:id', requireAuth, requireScope('delete:photos'), (req, res) => {
  const { id } = req.params;

  res.json({
    message: 'Photo deleted successfully',
    photoId: id,
    note: 'This is a demo endpoint. Implement your actual photo deletion logic here.'
  });
});

// ============================================================================
// DOCUMENTS ENDPOINTS (Demo)
// ============================================================================

/**
 * Get all documents (requires read:documents scope)
 */
app.get('/api/documents', requireAuth, requireScope('read:documents'), (req, res) => {
  res.json({
    documents: [
      {
        id: 'doc-1',
        title: 'Project Proposal',
        content: 'This is a sample project proposal document...',
        createdAt: '2024-01-15T10:00:00Z',
        updatedAt: '2024-01-15T10:00:00Z'
      },
      {
        id: 'doc-2',
        title: 'Meeting Notes',
        content: 'Notes from the team meeting on January 20th...',
        createdAt: '2024-01-20T14:30:00Z',
        updatedAt: '2024-01-20T14:30:00Z'
      },
      {
        id: 'doc-3',
        title: 'Technical Specification',
        content: 'Detailed technical specifications for the new feature...',
        createdAt: '2024-01-25T09:15:00Z',
        updatedAt: '2024-01-26T11:45:00Z'
      }
    ],
    total: 3,
    note: 'This is a demo endpoint. Implement your actual document retrieval logic here.'
  });
});

/**
 * Create a new document (requires create:documents scope)
 */
app.post('/api/documents', requireAuth, requireScope('create:documents'), (req, res) => {
  const { title, content } = req.body;

  if (!title || !content) {
    return res.status(400).json({
      error: 'validation_error',
      message: 'Title and content are required'
    });
  }

  res.status(201).json({
    message: 'Document created successfully',
    document: {
      id: `doc-${Date.now()}`,
      title,
      content,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    note: 'This is a demo endpoint. Implement your actual document creation logic here.'
  });
});

/**
 * Update a document (requires update:documents scope)
 */
app.put('/api/documents/:id', requireAuth, requireScope('update:documents'), (req, res) => {
  const { id } = req.params;
  const { title, content } = req.body;

  res.json({
    message: 'Document updated successfully',
    document: {
      id,
      title: title || 'Updated Document',
      content: content || 'Updated content',
      updatedAt: new Date().toISOString()
    },
    note: 'This is a demo endpoint. Implement your actual document update logic here.'
  });
});

/**
 * Delete a document (requires delete:documents scope)
 */
app.delete('/api/documents/:id', requireAuth, requireScope('delete:documents'), (req, res) => {
  const { id } = req.params;

  res.json({
    message: 'Document deleted successfully',
    documentId: id,
    note: 'This is a demo endpoint. Implement your actual document deletion logic here.'
  });
});

// ============================================================================
// ADMIN ENDPOINTS (Demo)
// ============================================================================

/**
 * Get all users (requires admin:users scope)
 */
app.get('/api/admin/users', requireAuth, requireScope('admin:users'), (req, res) => {
  res.json({
    users: [
      {
        id: 'user-1',
        email: 'alice@example.com',
        name: 'Alice Johnson',
        role: 'user',
        createdAt: '2024-01-10T08:00:00Z',
        lastLogin: '2024-01-28T15:30:00Z'
      },
      {
        id: 'user-2',
        email: 'bob@example.com',
        name: 'Bob Smith',
        role: 'user',
        createdAt: '2024-01-12T09:15:00Z',
        lastLogin: '2024-01-27T10:45:00Z'
      },
      {
        id: 'user-3',
        email: 'admin@example.com',
        name: 'Admin User',
        role: 'admin',
        createdAt: '2024-01-01T00:00:00Z',
        lastLogin: '2024-01-28T16:00:00Z'
      }
    ],
    total: 3,
    note: 'This is a demo endpoint. Implement your actual user management logic here.'
  });
});

/**
 * Get system statistics (requires admin:system scope)
 */
app.get('/api/admin/system', requireAuth, requireScope('admin:system'), (req, res) => {
  res.json({
    system: {
      uptime: process.uptime(),
      memory: {
        used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
        unit: 'MB'
      },
      nodeVersion: process.version,
      platform: process.platform
    },
    statistics: {
      totalUsers: 156,
      activeUsers: 42,
      totalDocuments: 1247,
      totalPhotos: 3891,
      apiCalls24h: 15234
    },
    timestamp: new Date().toISOString(),
    note: 'This is a demo endpoint. Implement your actual system monitoring logic here.'
  });
});


// ============================================================================
// HEALTH CHECK
// ============================================================================

app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'API Gateway',
    timestamp: new Date().toISOString()
  });
});

// Error handling
app.use(authErrorHandler);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'not_found',
    message: 'Endpoint not found',
    path: req.path
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚪 API Gateway running on http://localhost:${PORT}`);
  console.log('📋 Available endpoints:');
  console.log('   - GET  /api/scopes - List all available scopes');
  console.log('   - GET  /api/user/scopes - Get user\'s scopes');
  console.log('   - POST /api/user/scopes/grant - Grant scopes');
  console.log('   - GET  /api/oauth/authorize - Start OAuth flow');
  console.log('   - POST /api/oauth/consent - Grant consent');
  console.log('   - POST /api/oauth/token - Get access token');
  console.log('   - GET  /api/profile - Protected profile endpoint');
  console.log('   - GET  /api/photos - Protected photos endpoint');
  console.log('🔐 All protected endpoints require Bearer token authentication');
});

module.exports = app;

// Made with Bob
