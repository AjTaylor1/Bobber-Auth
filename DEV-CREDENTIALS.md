# Bobber Auth - Development Credentials

## Shared Dev Account

Use these credentials to access the developer dashboard and test the OAuth flow:

**Email:** `dev@bobber-auth.com`  
**Password:** `DevPassword123!`

## Access Points

- **Developer Dashboard:** http://localhost:3000/dev.html
- **Main Auth Page:** http://localhost:3000
- **API Gateway:** http://localhost:3001

## Quick Start

1. Start the servers (if not already running):
   ```bash
   npm start          # Auth server on port 3000
   npm run gateway    # API Gateway on port 3001
   ```

2. Open the developer dashboard:
   ```
   http://localhost:3000/dev.html
   ```

3. Sign in with the credentials above

4. Test the OAuth flow:
   - Click "Generate JWT Token" button
   - Review the consent modal showing all 13 scopes
   - Select desired scopes
   - Click "Authorize"
   - View the generated JWT token in the dashboard

## Available Scopes

### Profile (4 scopes)
- `profile:read` - View basic profile information
- `profile:write` - Update profile information
- `profile:email` - Access email address
- `profile:delete` - Delete account

### Photos (3 scopes)
- `photos:read` - View photos
- `photos:write` - Upload and edit photos
- `photos:delete` - Delete photos

### Documents (3 scopes)
- `documents:read` - View documents
- `documents:write` - Create and edit documents
- `documents:delete` - Delete documents

### Admin (3 scopes)
- `admin:users` - Manage user accounts
- `admin:system` - System configuration
- `admin:logs` - View system logs

## Database Management

To reset the dev account or create a new one:

```bash
# Clean database
sqlite3 auth.db "DELETE FROM user; DELETE FROM session; DELETE FROM account;"

# Create new dev account
node create-dev-account.js
```

## Notes

- The password meets Better Auth's minimum requirements (8+ characters)
- All test accounts have been cleaned up - only this shared dev account exists
- Sessions persist across server restarts via SQLite database