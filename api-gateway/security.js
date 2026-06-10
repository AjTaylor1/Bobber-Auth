/**
 * Security Utilities and Hardening
 * 
 * Implements enterprise-grade security controls:
 * - Input validation and sanitization
 * - Rate limiting
 * - CSRF protection
 * - Audit logging
 * - Token encryption
 */

const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const validator = require('validator');

// ============================================================================
// ENCRYPTION & HASHING
// ============================================================================

/**
 * Encrypt sensitive data (tokens, secrets)
 */
function encrypt(text, secret) {
  const algorithm = 'aes-256-gcm';
  const key = crypto.scryptSync(secret, 'salt', 32);
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(algorithm, key, iv);
  
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const authTag = cipher.getAuthTag();
  
  return {
    encrypted,
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex')
  };
}

/**
 * Decrypt sensitive data
 */
function decrypt(encryptedData, secret) {
  try {
    const algorithm = 'aes-256-gcm';
    const key = crypto.scryptSync(secret, 'salt', 32);
    const decipher = crypto.createDecipheriv(
      algorithm,
      key,
      Buffer.from(encryptedData.iv, 'hex')
    );
    
    decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'));
    
    let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    return null;
  }
}

/**
 * Hash sensitive data (one-way)
 */
function hash(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

/**
 * Generate cryptographically secure random string
 */
function generateSecureRandom(length = 32) {
  return crypto.randomBytes(length).toString('hex');
}

// ============================================================================
// INPUT VALIDATION
// ============================================================================

/**
 * Validate and sanitize email
 */
function validateEmail(email) {
  if (!email || typeof email !== 'string') {
    return { valid: false, error: 'Email is required' };
  }
  
  const sanitized = validator.trim(email).toLowerCase();
  
  if (!validator.isEmail(sanitized)) {
    return { valid: false, error: 'Invalid email format' };
  }
  
  if (sanitized.length > 254) {
    return { valid: false, error: 'Email too long' };
  }
  
  return { valid: true, value: sanitized };
}

/**
 * Validate scope name
 */
function validateScope(scope) {
  if (!scope || typeof scope !== 'string') {
    return { valid: false, error: 'Scope is required' };
  }
  
  // Scope format: action:resource (e.g., read:profile)
  const scopeRegex = /^[a-z]+:[a-z]+$/;
  
  if (!scopeRegex.test(scope)) {
    return { valid: false, error: 'Invalid scope format' };
  }
  
  if (scope.length > 50) {
    return { valid: false, error: 'Scope name too long' };
  }
  
  return { valid: true, value: scope };
}

/**
 * Validate URL
 */
function validateUrl(url) {
  if (!url || typeof url !== 'string') {
    return { valid: false, error: 'URL is required' };
  }
  
  try {
    const parsed = new URL(url);
    
    // Only allow http and https
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { valid: false, error: 'Invalid URL protocol' };
    }
    
    // Prevent SSRF attacks
    const hostname = parsed.hostname.toLowerCase();
    const blockedHosts = ['localhost', '127.0.0.1', '0.0.0.0', '::1'];
    
    if (process.env.NODE_ENV === 'production' && blockedHosts.includes(hostname)) {
      return { valid: false, error: 'Invalid URL hostname' };
    }
    
    return { valid: true, value: url };
  } catch (error) {
    return { valid: false, error: 'Invalid URL format' };
  }
}

/**
 * Validate client ID
 */
function validateClientId(clientId) {
  if (!clientId || typeof clientId !== 'string') {
    return { valid: false, error: 'Client ID is required' };
  }
  
  // Alphanumeric and hyphens only
  const clientIdRegex = /^[a-zA-Z0-9-]+$/;
  
  if (!clientIdRegex.test(clientId)) {
    return { valid: false, error: 'Invalid client ID format' };
  }
  
  if (clientId.length < 3 || clientId.length > 64) {
    return { valid: false, error: 'Client ID must be 3-64 characters' };
  }
  
  return { valid: true, value: clientId };
}

/**
 * Validate state parameter (CSRF protection)
 */
function validateState(state) {
  if (!state || typeof state !== 'string') {
    return { valid: false, error: 'State is required' };
  }
  
  // Must be at least 16 characters of random data
  if (state.length < 16 || state.length > 128) {
    return { valid: false, error: 'State must be 16-128 characters' };
  }
  
  // Alphanumeric only
  const stateRegex = /^[a-zA-Z0-9]+$/;
  
  if (!stateRegex.test(state)) {
    return { valid: false, error: 'Invalid state format' };
  }
  
  return { valid: true, value: state };
}

/**
 * Sanitize string input
 */
function sanitizeString(input, maxLength = 255) {
  if (!input || typeof input !== 'string') {
    return '';
  }
  
  // Remove any HTML/script tags
  let sanitized = validator.stripLow(input);
  sanitized = validator.escape(sanitized);
  sanitized = validator.trim(sanitized);
  
  // Truncate to max length
  if (sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }
  
  return sanitized;
}

// ============================================================================
// RATE LIMITING
// ============================================================================

/**
 * General API rate limiter
 */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  message: {
    error: 'too_many_requests',
    message: 'Too many requests, please try again later'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting for health checks
    return req.path === '/health';
  }
});

/**
 * Strict rate limiter for auth endpoints
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per window
  message: {
    error: 'too_many_requests',
    message: 'Too many authentication attempts, please try again later'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true // Only count failed attempts
});

/**
 * Token generation rate limiter
 */
const tokenLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // 10 tokens per hour
  message: {
    error: 'too_many_requests',
    message: 'Too many token requests, please try again later'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// ============================================================================
// SECURITY HEADERS
// ============================================================================

/**
 * Configure Helmet.js security headers
 */
function configureSecurityHeaders() {
  return helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ['\'self\''],
        styleSrc: ['\'self\'', '\'unsafe-inline\'', 'https://fonts.googleapis.com'],
        fontSrc: ['\'self\'', 'https://fonts.gstatic.com'],
        scriptSrc: ['\'self\''],
        imgSrc: ['\'self\'', 'data:', 'https:'],
        connectSrc: ['\'self\''],
        frameSrc: ['\'none\''],
        objectSrc: ['\'none\''],
        upgradeInsecureRequests: []
      }
    },
    hsts: {
      maxAge: 31536000, // 1 year
      includeSubDomains: true,
      preload: true
    },
    frameguard: {
      action: 'deny'
    },
    noSniff: true,
    xssFilter: true,
    referrerPolicy: {
      policy: 'strict-origin-when-cross-origin'
    }
  });
}

// ============================================================================
// AUDIT LOGGING
// ============================================================================

/**
 * Log security event
 */
function logSecurityEvent(event, details = {}) {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    event,
    ...details,
    severity: getSeverity(event)
  };
  
  // In production, send to SIEM/logging service
  console.log('[SECURITY]', JSON.stringify(logEntry));
  
  // Store critical events in database
  if (logEntry.severity === 'critical' || logEntry.severity === 'high') {
    // TODO: Store in audit_log table
  }
}

function getSeverity(event) {
  const criticalEvents = [
    'unauthorized_access_attempt',
    'token_theft_detected',
    'sql_injection_attempt',
    'xss_attempt'
  ];
  
  const highEvents = [
    'failed_authentication',
    'invalid_token',
    'scope_violation',
    'rate_limit_exceeded'
  ];
  
  if (criticalEvents.includes(event)) return 'critical';
  if (highEvents.includes(event)) return 'high';
  return 'medium';
}

// ============================================================================
// CSRF PROTECTION
// ============================================================================

/**
 * Generate CSRF token
 */
function generateCsrfToken() {
  return generateSecureRandom(32);
}

/**
 * Validate CSRF token
 */
function validateCsrfToken(token, expectedToken) {
  if (!token || !expectedToken) {
    return false;
  }
  
  // Constant-time comparison to prevent timing attacks
  return crypto.timingSafeEqual(
    Buffer.from(token),
    Buffer.from(expectedToken)
  );
}

// ============================================================================
// EXPORTS
// ============================================================================

module.exports = {
  // Encryption
  encrypt,
  decrypt,
  hash,
  generateSecureRandom,
  
  // Validation
  validateEmail,
  validateScope,
  validateUrl,
  validateClientId,
  validateState,
  sanitizeString,
  
  // Rate Limiting
  apiLimiter,
  authLimiter,
  tokenLimiter,
  
  // Security Headers
  configureSecurityHeaders,
  
  // Audit Logging
  logSecurityEvent,
  
  // CSRF Protection
  generateCsrfToken,
  validateCsrfToken
};

// Made with Bob
