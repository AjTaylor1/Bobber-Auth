/**
 * Scope-based Permission System for Bobber-Auth API Gateway
 * 
 * This module defines available scopes and their descriptions.
 * Scopes follow the pattern: action:resource
 */

const SCOPES = {
  // Profile Management
  'read:profile': {
    description: 'View your profile information',
    category: 'profile',
    level: 'read'
  },
  'write:profile': {
    description: 'Update your profile information',
    category: 'profile',
    level: 'write'
  },
  'delete:profile': {
    description: 'Delete your account',
    category: 'profile',
    level: 'delete'
  },

  // Photo Management
  'read:photos': {
    description: 'View your photos',
    category: 'photos',
    level: 'read'
  },
  'create:photos': {
    description: 'Upload photos to your account',
    category: 'photos',
    level: 'create'
  },
  'update:photos': {
    description: 'Edit your photos',
    category: 'photos',
    level: 'update'
  },
  'delete:photos': {
    description: 'Delete your photos',
    category: 'photos',
    level: 'delete'
  },

  // Document Management
  'read:documents': {
    description: 'View your documents',
    category: 'documents',
    level: 'read'
  },
  'create:documents': {
    description: 'Create new documents',
    category: 'documents',
    level: 'create'
  },
  'update:documents': {
    description: 'Edit your documents',
    category: 'documents',
    level: 'update'
  },
  'delete:documents': {
    description: 'Delete your documents',
    category: 'documents',
    level: 'delete'
  },

  // Admin Scopes
  'admin:users': {
    description: 'Manage all users',
    category: 'admin',
    level: 'admin',
    requiresAdmin: true
  },
  'admin:system': {
    description: 'System administration',
    category: 'admin',
    level: 'admin',
    requiresAdmin: true
  }
};

/**
 * Validate if a scope exists
 */
function isValidScope(scope) {
  return scope in SCOPES;
}

/**
 * Get scope details
 */
function getScopeDetails(scope) {
  return SCOPES[scope] || null;
}

/**
 * Get all available scopes
 */
function getAllScopes() {
  return Object.keys(SCOPES);
}

/**
 * Get scopes by category
 */
function getScopesByCategory(category) {
  return Object.entries(SCOPES)
    .filter(([_, details]) => details.category === category)
    .map(([scope, _]) => scope);
}

/**
 * Check if user has required scope
 */
function hasScope(userScopes, requiredScope) {
  if (!userScopes || !Array.isArray(userScopes)) {
    return false;
  }
  return userScopes.includes(requiredScope);
}

/**
 * Check if user has any of the required scopes
 */
function hasAnyScope(userScopes, requiredScopes) {
  if (!userScopes || !Array.isArray(userScopes)) {
    return false;
  }
  return requiredScopes.some(scope => userScopes.includes(scope));
}

/**
 * Check if user has all required scopes
 */
function hasAllScopes(userScopes, requiredScopes) {
  if (!userScopes || !Array.isArray(userScopes)) {
    return false;
  }
  return requiredScopes.every(scope => userScopes.includes(scope));
}

/**
 * Filter valid scopes from a list
 */
function filterValidScopes(scopes) {
  if (!Array.isArray(scopes)) {
    return [];
  }
  return scopes.filter(scope => isValidScope(scope));
}

module.exports = {
  SCOPES,
  isValidScope,
  getScopeDetails,
  getAllScopes,
  getScopesByCategory,
  hasScope,
  hasAnyScope,
  hasAllScopes,
  filterValidScopes
};

// Made with Bob
