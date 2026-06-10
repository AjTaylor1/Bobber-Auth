/**
 * Extended Better Auth Configuration with Scope Support
 * 
 * This module extends the base Better Auth instance with:
 * - Custom scope management
 * - JWT token generation with scopes
 * - Permission storage in database
 */

const { betterAuth } = require("better-auth");
const Database = require("better-sqlite3");
const jwt = require("jsonwebtoken");
const { filterValidScopes } = require("./scopes");

const db = new Database("./auth.db");

// Extend database schema with scope tables
db.exec(`
  -- User scopes table
  CREATE TABLE IF NOT EXISTS user_scope (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    scope TEXT NOT NULL,
    grantedAt INTEGER NOT NULL,
    grantedBy TEXT,
    expiresAt INTEGER,
    FOREIGN KEY (userId) REFERENCES user(id) ON DELETE CASCADE,
    UNIQUE(userId, scope)
  );

  -- Client applications table (for OAuth-like flows)
  CREATE TABLE IF NOT EXISTS client_application (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    clientId TEXT UNIQUE NOT NULL,
    clientSecret TEXT NOT NULL,
    redirectUris TEXT NOT NULL,
    allowedScopes TEXT NOT NULL,
    createdAt INTEGER NOT NULL,
    updatedAt INTEGER NOT NULL
  );

  -- Authorization codes table (for OAuth-like flows)
  CREATE TABLE IF NOT EXISTS authorization_code (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    userId TEXT NOT NULL,
    clientId TEXT NOT NULL,
    scopes TEXT NOT NULL,
    redirectUri TEXT NOT NULL,
    codeChallenge TEXT,
    codeChallengeMethod TEXT,
    expiresAt INTEGER NOT NULL,
    createdAt INTEGER NOT NULL,
    used INTEGER DEFAULT 0,
    FOREIGN KEY (userId) REFERENCES user(id) ON DELETE CASCADE
  );

  -- Access tokens with scopes
  CREATE TABLE IF NOT EXISTS access_token (
    id TEXT PRIMARY KEY,
    token TEXT UNIQUE NOT NULL,
    userId TEXT NOT NULL,
    clientId TEXT,
    scopes TEXT NOT NULL,
    expiresAt INTEGER NOT NULL,
    createdAt INTEGER NOT NULL,
    FOREIGN KEY (userId) REFERENCES user(id) ON DELETE CASCADE
  );

  -- Create indexes for performance
  CREATE INDEX IF NOT EXISTS idx_user_scope_userId ON user_scope(userId);
  CREATE INDEX IF NOT EXISTS idx_authorization_code_code ON authorization_code(code);
  CREATE INDEX IF NOT EXISTS idx_access_token_token ON access_token(token);
  CREATE INDEX IF NOT EXISTS idx_access_token_userId ON access_token(userId);
`);

// Initialize Better Auth
const auth = betterAuth({
  database: db,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12,
    maxPasswordLength: 128,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSpecialCharacters: true,
  },
  secret: process.env.BETTER_AUTH_SECRET || "your-secret-key-change-in-production-min-32-chars-long",
  baseURL: process.env.BASE_URL || "http://localhost:3000",
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 1 day
  },
  advanced: {
    crossSubDomainCookies: {
      enabled: false,
    },
    useSecureCookies: process.env.NODE_ENV === "production",
  },
});

/**
 * Grant scopes to a user
 */
function grantScopes(userId, scopes, grantedBy = null) {
  const validScopes = filterValidScopes(scopes);
  const now = Date.now();
  
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO user_scope (id, userId, scope, grantedAt, grantedBy)
    VALUES (?, ?, ?, ?, ?)
  `);

  for (const scope of validScopes) {
    const id = `${userId}-${scope}-${now}`;
    stmt.run(id, userId, scope, now, grantedBy);
  }

  return validScopes;
}

/**
 * Revoke scopes from a user
 */
function revokeScopes(userId, scopes) {
  const stmt = db.prepare(`
    DELETE FROM user_scope WHERE userId = ? AND scope = ?
  `);

  for (const scope of scopes) {
    stmt.run(userId, scope);
  }
}

/**
 * Get user's scopes
 */
function getUserScopes(userId) {
  const stmt = db.prepare(`
    SELECT scope FROM user_scope WHERE userId = ?
  `);
  
  const rows = stmt.all(userId);
  return rows.map(row => row.scope);
}

/**
 * Generate JWT access token with scopes
 */
function generateAccessToken(userId, scopes, clientId = null) {
  const secret = process.env.BETTER_AUTH_SECRET || "your-secret-key-change-in-production-min-32-chars-long";
  const expiresIn = 60 * 60; // 1 hour
  const now = Math.floor(Date.now() / 1000);
  
  const payload = {
    sub: userId,
    aud: process.env.BASE_URL || "http://localhost:3000",
    iss: process.env.BASE_URL || "http://localhost:3000",
    iat: now,
    exp: now + expiresIn,
    scope: scopes.join(' '),
    ...(clientId && { client_id: clientId })
  };

  const token = jwt.sign(payload, secret, { algorithm: 'HS256' });
  
  // Store token in database
  const id = `${userId}-${now}`;
  const stmt = db.prepare(`
    INSERT INTO access_token (id, token, userId, clientId, scopes, expiresAt, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  
  stmt.run(
    id,
    token,
    userId,
    clientId,
    scopes.join(' '),
    (now + expiresIn) * 1000,
    now * 1000
  );

  return {
    access_token: token,
    token_type: 'Bearer',
    expires_in: expiresIn,
    scope: scopes.join(' ')
  };
}

/**
 * Verify and decode JWT access token
 */
function verifyAccessToken(token) {
  try {
    const secret = process.env.BETTER_AUTH_SECRET || "your-secret-key-change-in-production-min-32-chars-long";
    const decoded = jwt.verify(token, secret, { algorithms: ['HS256'] });
    
    // Check if token exists in database and is not expired
    const stmt = db.prepare(`
      SELECT * FROM access_token 
      WHERE token = ? AND expiresAt > ?
    `);
    
    const tokenRecord = stmt.get(token, Date.now());
    
    if (!tokenRecord) {
      return null;
    }

    return {
      userId: decoded.sub,
      scopes: decoded.scope ? decoded.scope.split(' ') : [],
      clientId: decoded.client_id,
      exp: decoded.exp,
      iat: decoded.iat
    };
  } catch (error) {
    console.error('Token verification failed:', error.message);
    return null;
  }
}

/**
 * Revoke access token
 */
function revokeAccessToken(token) {
  const stmt = db.prepare(`
    DELETE FROM access_token WHERE token = ?
  `);
  
  stmt.run(token);
}

/**
 * Clean up expired tokens
 */
function cleanupExpiredTokens() {
  const now = Date.now();
  
  db.prepare(`
    DELETE FROM access_token WHERE expiresAt < ?
  `).run(now);
  
  db.prepare(`
    DELETE FROM authorization_code WHERE expiresAt < ?
  `).run(now);
}

// Run cleanup every hour
setInterval(cleanupExpiredTokens, 60 * 60 * 1000);

module.exports = {
  auth,
  db,
  grantScopes,
  revokeScopes,
  getUserScopes,
  generateAccessToken,
  verifyAccessToken,
  revokeAccessToken,
  cleanupExpiredTokens
};

// Made with Bob
