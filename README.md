# 🔐 Bobber Auth

A production-ready OAuth 2.0 authentication system with PKCE support, built on Better Auth with an integrated API Gateway featuring 13 custom scopes across 4 categories.

## ✨ Features

### Core Authentication
- **Better Auth Integration** - Secure session management with SQLite
- **OAuth 2.0 Flow** - Complete authorization code flow with PKCE (RFC 7636)
- **JWT Tokens** - Scope-based access tokens with RS256 signing
- **Session Management** - Persistent sessions with secure cookie handling

### API Gateway
- **13 Custom Scopes** - Granular permissions across Profile, Photos, Documents, and Admin
- **Scope-Based Authorization** - Middleware for `requireScope`, `requireAnyScope`, `requireAllScopes`
- **Token Management** - Generate, validate, and revoke JWT tokens
- **Protected Endpoints** - RESTful API with scope validation

### Developer Experience
- **Interactive Dashboard** - Real-time OAuth flow visualization
- **API Playground** - Test endpoints with live JWT tokens
- **PKCE Monitoring** - Track code challenge/verifier flow
- **OAuth Timeline** - Visual representation of authorization steps

### Security
- **PKCE Support** - SHA-256 code challenge for public clients
- **Rate Limiting** - Express rate limiter on all endpoints
- **Helmet.js** - Security headers and XSS protection
- **Input Validation** - Validator.js for all user inputs
- **CORS Configuration** - Controlled cross-origin access

## 🚀 Quick Start

See [SETUP.md](SETUP.md) for automated installation, or follow these steps:

```bash
# Install dependencies
npm install

# Start auth server (port 3000)
npm start

# Start API gateway (port 3001) - in another terminal
npm run gateway
```

Access the developer dashboard at http://localhost:3000/dev.html

**Default Dev Account:**
- Email: `dev@bobber-auth.com`
- Password: `DevPassword123!`

## 📋 Available Scopes

### Profile (4 scopes)
- `profile:read` - View profile information
- `profile:write` - Update profile
- `profile:email` - Access email address
- `profile:delete` - Delete account

### Photos (3 scopes)
- `photos:read` - View photos
- `photos:write` - Upload/edit photos
- `photos:delete` - Delete photos

### Documents (3 scopes)
- `documents:read` - View documents
- `documents:write` - Create/edit documents
- `documents:delete` - Delete documents

### Admin (3 scopes)
- `admin:users` - Manage users
- `admin:system` - System configuration
- `admin:logs` - View system logs

## 🏗️ Architecture

```
┌─────────────────┐
│  Auth Server    │  Port 3000
│  (Better Auth)  │  - Session management
│                 │  - OAuth endpoints
│                 │  - Proxy to Gateway
└────────┬────────┘
         │
         ├─ /api/auth/*        → Better Auth
         ├─ /api/gateway/*     → API Gateway (proxied)
         └─ /dev.html          → Developer Dashboard
         
┌─────────────────┐
│  API Gateway    │  Port 3001
│                 │  - Scope management
│                 │  - JWT generation
│                 │  - Protected APIs
└─────────────────┘
```

## 📚 API Endpoints

### OAuth Flow
- `GET /api/oauth/authorize` - Start authorization
- `POST /api/oauth/consent` - User consent
- `POST /api/oauth/token` - Exchange code for token
- `POST /api/oauth/revoke` - Revoke token

### Scope Management
- `GET /api/scopes` - List all scopes
- `GET /api/user/scopes` - Get user's scopes
- `POST /api/user/scopes/grant` - Grant scopes
- `POST /api/user/scopes/revoke` - Revoke scopes

### Protected Resources
- `GET /api/profile` - Get profile (requires `read:profile`)
- `PUT /api/profile` - Update profile (requires `write:profile`)
- `GET /api/photos` - List photos (requires `read:photos`)
- `GET /api/documents` - List documents (requires `read:documents`)
- `GET /api/admin/users` - List users (requires `admin:users`)

## 🔧 Configuration

Environment variables (`.env`):
```env
DATABASE_URL=./auth.db
JWT_SECRET=your-secret-key
GATEWAY_PORT=3001
NODE_ENV=development
```

## 📖 Documentation

- [SETUP.md](SETUP.md) - Automated setup guide
- [INSTALLATION.md](INSTALLATION.md) - Manual installation
- [PKCE-IMPLEMENTATION.md](PKCE-IMPLEMENTATION.md) - PKCE technical details
- [DEV-CREDENTIALS.md](DEV-CREDENTIALS.md) - Developer account info

## 🛠️ Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Auth:** Better Auth
- **Database:** SQLite (better-sqlite3)
- **Security:** Helmet, CORS, Rate Limiting
- **Validation:** Validator.js
- **Tokens:** jsonwebtoken (RS256)

## 📝 License

ISC

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 🐛 Known Issues

None currently. Report issues on GitHub.

## 📞 Support

For questions or issues, please open a GitHub issue.
