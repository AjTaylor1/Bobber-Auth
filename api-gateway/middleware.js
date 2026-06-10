/**
 * JWT Validation Middleware for API Gateway
 * 
 * This module provides Express middleware for:
 * - JWT token validation
 * - Scope-based authorization
 * - Request authentication
 */

const { verifyAccessToken } = require('./auth-extended');
const { hasScope, hasAnyScope, hasAllScopes } = require('./scopes');

/**
 * Middleware to require authentication
 * Supports both JWT Bearer tokens and session-based auth
 * Session auth is set by the main middleware in gateway-server.js
 */
function requireAuth(req, res, next) {
  // Check if user is already authenticated via session (from main middleware)
  if (req.user) {
    return next();
  }

  // Fall back to JWT Bearer token authentication
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'unauthorized',
      message: 'Authentication required. Please sign in or provide a valid Bearer token.'
    });
  }

  const token = authHeader.substring(7); // Remove 'Bearer ' prefix
  const decoded = verifyAccessToken(token);

  if (!decoded) {
    return res.status(401).json({
      error: 'unauthorized',
      message: 'Invalid or expired access token'
    });
  }

  // Attach user info to request
  req.user = {
    id: decoded.userId,
    scopes: decoded.scopes,
    clientId: decoded.clientId
  };

  next();
}

/**
 * Middleware to require specific scope
 * Usage: requireScope('read:photos')
 */
function requireScope(requiredScope) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'unauthorized',
        message: 'Authentication required'
      });
    }

    if (!hasScope(req.user.scopes, requiredScope)) {
      return res.status(403).json({
        error: 'forbidden',
        message: `Missing required scope: ${requiredScope}`,
        required_scope: requiredScope,
        user_scopes: req.user.scopes
      });
    }

    next();
  };
}

/**
 * Middleware to require any of the specified scopes
 * Usage: requireAnyScope(['read:photos', 'read:documents'])
 */
function requireAnyScope(requiredScopes) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'unauthorized',
        message: 'Authentication required'
      });
    }

    if (!hasAnyScope(req.user.scopes, requiredScopes)) {
      return res.status(403).json({
        error: 'forbidden',
        message: `Missing required scopes. Need at least one of: ${requiredScopes.join(', ')}`,
        required_scopes: requiredScopes,
        user_scopes: req.user.scopes
      });
    }

    next();
  };
}

/**
 * Middleware to require all specified scopes
 * Usage: requireAllScopes(['read:photos', 'write:photos'])
 */
function requireAllScopes(requiredScopes) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'unauthorized',
        message: 'Authentication required'
      });
    }

    if (!hasAllScopes(req.user.scopes, requiredScopes)) {
      const missingScopes = requiredScopes.filter(
        scope => !req.user.scopes.includes(scope)
      );

      return res.status(403).json({
        error: 'forbidden',
        message: `Missing required scopes: ${missingScopes.join(', ')}`,
        required_scopes: requiredScopes,
        missing_scopes: missingScopes,
        user_scopes: req.user.scopes
      });
    }

    next();
  };
}

/**
 * Optional authentication middleware
 * Attaches user info if token is present, but doesn't require it
 */
function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.substring(7);
  const decoded = verifyAccessToken(token);

  if (decoded) {
    req.user = {
      id: decoded.userId,
      scopes: decoded.scopes,
      clientId: decoded.clientId
    };
  }

  next();
}

/**
 * Middleware to log API requests with authentication info
 */
function logApiRequest(req, res, next) {
  const timestamp = new Date().toISOString();
  const userId = req.user ? req.user.id : 'anonymous';
  const scopes = req.user ? req.user.scopes.join(', ') : 'none';
  
  console.log(`[${timestamp}] ${req.method} ${req.path} - User: ${userId} - Scopes: ${scopes}`);
  
  next();
}

/**
 * Error handler for authentication/authorization errors
 */
function authErrorHandler(err, req, res, next) {
  if (err.name === 'UnauthorizedError') {
    return res.status(401).json({
      error: 'unauthorized',
      message: 'Invalid or expired token'
    });
  }

  if (err.name === 'ForbiddenError') {
    return res.status(403).json({
      error: 'forbidden',
      message: 'Insufficient permissions'
    });
  }

  next(err);
}

module.exports = {
  requireAuth,
  requireScope,
  requireAnyScope,
  requireAllScopes,
  optionalAuth,
  logApiRequest,
  authErrorHandler
};

// Made with Bob
