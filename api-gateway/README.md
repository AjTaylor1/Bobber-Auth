# Bobber-Auth API Gateway

A complete OAuth-like API Gateway with scope-based authorization built on Better Auth.

## Features

- ✅ **Custom Scopes** - Fine-grained permission system
- ✅ **JWT Tokens** - Secure access token generation and validation
- ✅ **OAuth-like Flow** - Authorization code grant with PKCE support
- ✅ **Middleware** - Easy-to-use Express middleware for route protection
- ✅ **Self-Hosted** - No external dependencies
- ✅ **Better Auth Integration** - Seamless integration with existing auth system

## Architecture

```
┌─────────────┐      ┌──────────────┐      ┌─────────────┐
│   Client    │─────▶│  Auth Server │─────▶│  Database   │
│ Application │      │ (Port 3000)  │      │  (SQLite)   │
└─────────────┘      └──────────────┘      └─────────────┘
       │                     │
       │                     │
       ▼                     ▼
┌─────────────┐      ┌──────────────┐
│ API Gateway │◀─────│ Scope System │
│ (Port 3001) │      │  & JWT Auth  │
└─────────────┘      └──────────────┘
```

## Quick Start

### 1. Install Dependencies

```bash
npm install jsonwebtoken
```

### 2. Start the API Gateway

```bash
node api-gateway/gateway-server.js
```

The gateway will start on `http://localhost:3001`

### 3. Test the Flow

Open `http://localhost:3000/api-test.html` in your browser to test the complete OAuth flow.

## Available Scopes

### Profile Scopes
- `read:profile` - View profile information
- `write:profile` - Update profile information
- `delete:profile` - Delete account

### Photo Scopes
- `read:photos` - View photos
- `create:photos` - Upload photos
- `update:photos` - Edit photos
- `delete:photos` - Delete photos

### Document Scopes
- `read:documents` - View documents
- `create:documents` - Create documents
- `update:documents` - Edit documents
- `delete:documents` - Delete documents

### Admin Scopes
- `admin:users` - Manage all users
- `admin:system` - System administration

## API Endpoints

### Scope Management

#### GET /api/scopes
Get all available scopes.

**Response:**
```json
{
  "scopes": [
    {
      "name": "read:profile",
      "description": "View your profile information",
      "category": "profile",
      "level": "read"
    }
  ],
  "total": 14
}
```

#### GET /api/scopes/:scope
Get details for a specific scope.

**Response:**
```json
{
  "name": "read:profile",
  "description": "View your profile information",
  "category": "profile",
  "level": "read"
}
```

#### GET /api/user/scopes
Get current user's granted scopes.

**Headers:**
```
Authorization: Bearer <access_token>
```

**Response:**
```json
{
  "userId": "user-123",
  "scopes": ["read:profile", "read:photos"],
  "total": 2
}
```

#### POST /api/user/scopes/grant
Grant scopes to current user.

**Headers:**
```
Authorization: Bearer <access_token>
```

**Body:**
```json
{
  "scopes": ["read:profile", "write:profile"]
}
```

**Response:**
```json
{
  "message": "Scopes granted successfully",
  "granted": ["read:profile", "write:profile"],
  "total": 2
}
```

### OAuth Flow

#### GET /api/oauth/authorize
Start the authorization flow.

**Query Parameters:**
- `response_type` (required) - Must be "code"
- `scope` (required) - Space-separated list of scopes
- `client_id` (optional) - Client application ID
- `redirect_uri` (required) - Callback URL
- `state` (optional) - Random string for CSRF protection
- `code_challenge` (optional) - PKCE code challenge
- `code_challenge_method` (optional) - PKCE method (S256)

**Example:**
```
GET /api/oauth/authorize?response_type=code&scope=read:profile+read:photos&client_id=test-client&redirect_uri=http://localhost:3000/callback&state=xyz123
```

**Response:**
```json
{
  "message": "Authorization request received",
  "authorization": {
    "response_type": "code",
    "client_id": "test-client",
    "redirect_uri": "http://localhost:3000/callback",
    "state": "xyz123",
    "requested_scopes": ["read:profile", "read:photos"]
  }
}
```

#### POST /api/oauth/consent
Grant consent for requested scopes.

**Headers:**
```
Authorization: Bearer <session_token>
```

**Body:**
```json
{
  "client_id": "test-client",
  "redirect_uri": "http://localhost:3000/callback",
  "scopes": ["read:profile", "read:photos"],
  "state": "xyz123"
}
```

**Response:**
```json
{
  "message": "Consent granted",
  "code": "abc123...",
  "redirect_uri": "http://localhost:3000/callback?code=abc123&state=xyz123",
  "granted_scopes": ["read:profile", "read:photos"]
}
```

#### POST /api/oauth/token
Exchange authorization code for access token.

**Body:**
```json
{
  "grant_type": "authorization_code",
  "code": "abc123...",
  "redirect_uri": "http://localhost:3000/callback",
  "client_id": "test-client",
  "code_verifier": "xyz..." 
}
```

**Response:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "scope": "read:profile read:photos"
}
```

#### POST /api/oauth/revoke
Revoke an access token.

**Body:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response:**
```json
{
  "message": "Token revoked successfully"
}
```

### Protected Endpoints (Examples)

#### GET /api/profile
Get user profile.

**Required Scope:** `read:profile`

**Headers:**
```
Authorization: Bearer <access_token>
```

**Response:**
```json
{
  "profile": {
    "id": "user-123",
    "email": "user@example.com",
    "name": "John Doe",
    "createdAt": 1234567890
  },
  "scopes": ["read:profile"]
}
```

#### PUT /api/profile
Update user profile.

**Required Scope:** `write:profile`

**Headers:**
```
Authorization: Bearer <access_token>
```

**Body:**
```json
{
  "name": "Jane Doe"
}
```

**Response:**
```json
{
  "message": "Profile updated successfully",
  "name": "Jane Doe"
}
```

#### GET /api/photos
List user's photos.

**Required Scope:** `read:photos`

**Headers:**
```
Authorization: Bearer <access_token>
```

**Response:**
```json
{
  "message": "Photos endpoint",
  "photos": [
    {"id": 1, "title": "Sample Photo 1", "url": "/photos/1.jpg"}
  ]
}
```

#### POST /api/photos
Upload a photo.

**Required Scope:** `create:photos`

**Headers:**
```
Authorization: Bearer <access_token>
```

**Body:**
```json
{
  "title": "My Photo",
  "url": "/photos/new.jpg"
}
```

**Response:**
```json
{
  "message": "Photo uploaded successfully",
  "photo": {"id": 123, "title": "My Photo", "url": "/photos/new.jpg"}
}
```

#### DELETE /api/photos/:id
Delete a photo.

**Required Scope:** `delete:photos`

**Headers:**
```
Authorization: Bearer <access_token>
```

**Response:**
```json
{
  "message": "Photo deleted successfully",
  "photoId": "123"
}
```

## Using the Middleware

### Require Authentication

```javascript
const { requireAuth } = require('./api-gateway/middleware');

app.get('/api/protected', requireAuth, (req, res) => {
  // req.user contains: { id, scopes, clientId }
  res.json({ message: 'Protected resource', user: req.user });
});
```

### Require Specific Scope

```javascript
const { requireAuth, requireScope } = require('./api-gateway/middleware');

app.get('/api/profile', 
  requireAuth, 
  requireScope('read:profile'), 
  (req, res) => {
    res.json({ profile: 'User profile data' });
  }
);
```

### Require Any of Multiple Scopes

```javascript
const { requireAuth, requireAnyScope } = require('./api-gateway/middleware');

app.get('/api/content', 
  requireAuth, 
  requireAnyScope(['read:photos', 'read:documents']), 
  (req, res) => {
    res.json({ content: 'Content data' });
  }
);
```

### Require All Scopes

```javascript
const { requireAuth, requireAllScopes } = require('./api-gateway/middleware');

app.post('/api/admin/action', 
  requireAuth, 
  requireAllScopes(['admin:users', 'admin:system']), 
  (req, res) => {
    res.json({ message: 'Admin action performed' });
  }
);
```

## Complete OAuth Flow Example

### Step 1: Request Authorization

```bash
curl "http://localhost:3001/api/oauth/authorize?response_type=code&scope=read:profile+read:photos&client_id=test-client&redirect_uri=http://localhost:3000/callback&state=xyz123"
```

### Step 2: Grant Consent (requires authentication)

```bash
curl -X POST http://localhost:3001/api/oauth/consent \
  -H "Authorization: Bearer <session_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "client_id": "test-client",
    "redirect_uri": "http://localhost:3000/callback",
    "scopes": ["read:profile", "read:photos"],
    "state": "xyz123"
  }'
```

### Step 3: Exchange Code for Token

```bash
curl -X POST http://localhost:3001/api/oauth/token \
  -H "Content-Type: application/json" \
  -d '{
    "grant_type": "authorization_code",
    "code": "<authorization_code>",
    "redirect_uri": "http://localhost:3000/callback",
    "client_id": "test-client"
  }'
```

### Step 4: Use Access Token

```bash
curl http://localhost:3001/api/profile \
  -H "Authorization: Bearer <access_token>"
```

## JWT Token Structure

Access tokens are JWT tokens with the following structure:

```json
{
  "sub": "user-123",
  "aud": "http://localhost:3000",
  "iss": "http://localhost:3000",
  "iat": 1234567890,
  "exp": 1234571490,
  "scope": "read:profile read:photos",
  "client_id": "test-client"
}
```

## Error Responses

### 401 Unauthorized

```json
{
  "error": "unauthorized",
  "message": "Missing or invalid authorization header"
}
```

### 403 Forbidden

```json
{
  "error": "forbidden",
  "message": "Missing required scope: read:profile",
  "required_scope": "read:profile",
  "user_scopes": ["read:photos"]
}
```

### 400 Bad Request

```json
{
  "error": "invalid_request",
  "message": "scope parameter is required"
}
```

### 404 Not Found

```json
{
  "error": "not_found",
  "message": "Endpoint not found",
  "path": "/api/invalid"
}
```

## Security Considerations

1. **HTTPS in Production** - Always use HTTPS in production
2. **Secure Secrets** - Use strong, random secrets (min 32 characters)
3. **Token Expiration** - Access tokens expire after 1 hour
4. **PKCE Support** - Use PKCE for public clients
5. **Scope Validation** - All scopes are validated before granting
6. **Token Storage** - Tokens are stored in database for revocation
7. **CORS Configuration** - Configure allowed origins properly

## Database Schema

The API Gateway extends the Better Auth database with these tables:

- `user_scope` - User-granted scopes
- `client_application` - OAuth client applications
- `authorization_code` - Authorization codes
- `access_token` - Issued access tokens

## Environment Variables

```env
BETTER_AUTH_SECRET=your-secret-key-min-32-chars
BASE_URL=http://localhost:3000
GATEWAY_PORT=3001
NODE_ENV=development
```

## Testing

Use the included test page at `http://localhost:3000/api-test.html` to:

1. Select scopes
2. Request authorization
3. Grant consent
4. Get access token
5. Test protected endpoints

## Comparison with Auth0

| Feature | Bobber-Auth Gateway | Auth0 |
|---------|-------------------|-------|
| Custom Scopes | ✅ Yes | ✅ Yes |
| JWT Tokens | ✅ Yes | ✅ Yes |
| OAuth Flow | ✅ Yes | ✅ Yes |
| Self-Hosted | ✅ Yes | ❌ No |
| Cost | ✅ Free | 💰 Paid |
| Setup | ✅ Simple | ⚠️ Complex |
| Data Control | ✅ Full | ⚠️ External |

## License

ISC

---

**Built with ❤️ using Better Auth**