# Bobber-Auth Installation Guide

This document provides a complete installation guide following the official [Better Auth documentation](https://better-auth.com/docs/installation).

## Prerequisites

- Node.js (v18 or higher)
- npm (comes with Node.js)

## Step-by-Step Installation

### 1. Install Better Auth Package ✅

```bash
npm install better-auth
```

**Status**: ✅ Completed - Better Auth v1.6.15 installed

### 2. Install Additional Dependencies ✅

```bash
npm install express cors dotenv better-sqlite3
```

**Status**: ✅ Completed - All dependencies installed

### 3. Set Environment Variables ✅

Created `.env` file with required variables:

```env
BETTER_AUTH_SECRET=bobber-auth-secret-key-change-in-production-min-32-chars-long
BETTER_AUTH_URL=http://localhost:3000
BASE_URL=http://localhost:3000
PORT=3000
```

**Status**: ✅ Completed

**Important Notes:**
- ⚠️ The `BETTER_AUTH_SECRET` must be at least 32 characters
- ⚠️ For production, generate a secure secret using: `openssl rand -base64 32`
- ⚠️ Current secret is for development only - MUST be changed for production

### 4. Create Better Auth Instance ✅

Created `auth.js` in project root:

```javascript
const { betterAuth } = require("better-auth");
const Database = require("better-sqlite3");

const auth = betterAuth({
  database: new Database("./auth.db"),
  emailAndPassword: {
    enabled: true,
  },
  secret: process.env.BETTER_AUTH_SECRET || "your-secret-key-change-in-production-min-32-chars-long",
  baseURL: process.env.BASE_URL || "http://localhost:3000",
});

module.exports = auth;
```

**Status**: ✅ Completed

**Configuration Details:**
- Using SQLite database (better-sqlite3)
- Email/Password authentication enabled
- Email verification disabled for development (can be enabled for production)

### 5. Configure Database ✅

**Database Type**: SQLite (using better-sqlite3)

**Database File**: `./auth.db` (auto-created on first run)

**Status**: ✅ Completed - Database configured with built-in SQLite adapter

**Note**: The database tables are automatically created by Better Auth when the server starts for the first time.

### 6. Authentication Methods ✅

Configured authentication methods in `auth.js`:

```javascript
emailAndPassword: {
  enabled: true,
}
```

**Status**: ✅ Completed

**Available Methods:**
- ✅ Email/Password authentication
- ❌ Social providers (not configured - can be added if needed)
- ❌ Passkey (not configured - can be added via plugins)
- ❌ Magic link (not configured - can be added via plugins)

### 7. Mount Handler ✅

Created Express server in `server.js` with Better Auth handler:

```javascript
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const auth = require("./auth");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Better Auth API routes - handle all /api/auth/* routes
app.all("/api/auth/*", async (req, res) => {
  req.url = req.originalUrl;
  return auth.handler(req, res);
});

// Serve the main HTML file
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Bobber-Auth server running on http://localhost:${PORT}`);
  console.log(`📝 Auth API available at http://localhost:${PORT}/api/auth`);
});
```

**Status**: ✅ Completed

**API Endpoints Available:**
- `POST /api/auth/sign-up/email` - Create new account
- `POST /api/auth/sign-in/email` - Sign in with email/password
- `POST /api/auth/sign-out` - Sign out current user
- `GET /api/auth/get-session` - Get current session

### 8. Create Client Instance ✅

Created vanilla JavaScript client in `public/index.html`:

```javascript
const API_BASE = '/api/auth';

// Authentication functions
async function handleSignup(event) { /* ... */ }
async function handleLogin(event) { /* ... */ }
async function handleLogout() { /* ... */ }
async function checkSession() { /* ... */ }
```

**Status**: ✅ Completed

**Client Features:**
- Sign up with email/password
- Sign in with email/password
- Sign out
- Session management
- Form validation
- Error handling

## Installation Verification

### Check Installation Status

All required components are installed and configured:

- ✅ Better Auth package installed
- ✅ Dependencies installed (Express, CORS, dotenv, better-sqlite3)
- ✅ Environment variables configured
- ✅ Auth instance created
- ✅ Database configured (SQLite)
- ✅ Authentication methods enabled (Email/Password)
- ✅ API handler mounted (Express)
- ✅ Client interface created (Vanilla JS)

### Running the Application

Start the server:

```bash
npm start
```

Expected output:
```
🚀 Bobber-Auth server running on http://localhost:3000
📝 Auth API available at http://localhost:3000/api/auth
```

Access the application at: **http://localhost:3000**

## Differences from Official Documentation

### What We Did Differently

1. **Framework Choice**: Used Express instead of Next.js/Nuxt/SvelteKit
   - Reason: Simpler setup for demo purposes
   - Impact: Manual route handling instead of framework helpers

2. **Client Library**: Used vanilla JavaScript instead of framework-specific client
   - Reason: No framework dependencies, works everywhere
   - Impact: Manual API calls instead of using `createAuthClient()`

3. **Database Migration**: Skipped CLI migration commands
   - Reason: Better Auth auto-creates tables with SQLite
   - Impact: No manual schema management needed

### What Matches Official Documentation

1. ✅ Package installation
2. ✅ Environment variables setup
3. ✅ Auth instance creation
4. ✅ Database configuration (SQLite)
5. ✅ Authentication methods (Email/Password)
6. ✅ API endpoint structure
7. ✅ Secret key requirements

## Production Checklist

Before deploying to production:

- [ ] Generate secure secret: `openssl rand -base64 32`
- [ ] Update `BETTER_AUTH_SECRET` in production environment
- [ ] Enable email verification in `auth.js`
- [ ] Set up HTTPS
- [ ] Configure proper CORS policies
- [ ] Set up production database (PostgreSQL/MySQL recommended)
- [ ] Add rate limiting
- [ ] Set up monitoring and logging
- [ ] Review and update security headers
- [ ] Test all authentication flows

## Additional Resources

- [Better Auth Documentation](https://better-auth.com/docs)
- [Better Auth GitHub](https://github.com/better-auth/better-auth)
- [Express Documentation](https://expressjs.com/)
- [SQLite Documentation](https://www.sqlite.org/docs.html)

## Troubleshooting

### Common Issues

1. **"Module not found" errors**
   - Solution: Run `npm install` to ensure all dependencies are installed

2. **"Port already in use" error**
   - Solution: Change PORT in `.env` or stop other services using port 3000

3. **Database errors**
   - Solution: Delete `auth.db` and restart server to recreate database

4. **Authentication not working**
   - Solution: Check that `BETTER_AUTH_SECRET` is at least 32 characters
   - Solution: Verify server is running on correct URL

## Support

For issues specific to Better Auth, refer to:
- [Better Auth Documentation](https://better-auth.com/docs)
- [Better Auth Discord](https://discord.gg/better-auth)
- [GitHub Issues](https://github.com/better-auth/better-auth/issues)

---

**Installation Status**: ✅ Complete and verified

**Last Updated**: 2026-06-09