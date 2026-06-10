# 🚀 Bobber Auth - Automated Setup Guide

This guide provides a one-command setup script for Bobber Auth.

## Quick Setup (Copy & Paste)

```bash
# Clone and setup Bobber Auth
git clone https://github.com/YOUR_USERNAME/Bobber-Auth.git && \
cd Bobber-Auth && \
npm install && \
node create-dev-account.js && \
echo "✅ Setup complete! Run 'npm start' and 'npm run gateway' to launch."
```

## Manual Setup Steps

### 1. Clone Repository
```bash
git clone https://github.com/YOUR_USERNAME/Bobber-Auth.git
cd Bobber-Auth
```

### 2. Install Dependencies
```bash
npm install
```

This installs:
- `better-auth` - Authentication framework
- `express` - Web server
- `better-sqlite3` - Database
- `jsonwebtoken` - JWT tokens
- `helmet` - Security headers
- `cors` - Cross-origin support
- `express-rate-limit` - Rate limiting
- `validator` - Input validation
- `compression` - Response compression
- `dotenv` - Environment variables

### 3. Create Dev Account
```bash
node create-dev-account.js
```

This creates:
- SQLite database (`auth.db`)
- Dev user account
- Default scopes

### 4. Configure Environment (Optional)
```bash
cp .env.example .env
# Edit .env with your settings
```

Default `.env`:
```env
DATABASE_URL=./auth.db
JWT_SECRET=your-secret-key-change-in-production
GATEWAY_PORT=3001
NODE_ENV=development
```

### 5. Start Servers

**Terminal 1 - Auth Server:**
```bash
npm start
```
Runs on http://localhost:3000

**Terminal 2 - API Gateway:**
```bash
npm run gateway
```
Runs on http://localhost:3001

### 6. Access Dashboard
Open http://localhost:3000/dev.html

**Login with:**
- Email: `dev@bobber-auth.com`
- Password: `DevPassword123!`

## Verification Checklist

- [ ] Dependencies installed (`node_modules/` exists)
- [ ] Database created (`auth.db` exists)
- [ ] Auth server running on port 3000
- [ ] Gateway server running on port 3001
- [ ] Can access dev dashboard
- [ ] Can sign in with dev account
- [ ] Can generate JWT token
- [ ] Can test API endpoints

## Troubleshooting

### Port Already in Use
```bash
# Kill process on port 3000
lsof -ti:3000 | xargs kill -9

# Kill process on port 3001
lsof -ti:3001 | xargs kill -9
```

### Database Issues
```bash
# Reset database
rm auth.db
node create-dev-account.js
```

### Module Not Found
```bash
# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
```

### Permission Errors
```bash
# Fix permissions
chmod +x create-dev-account.js
```

## Development Workflow

### Start Both Servers
```bash
npm run start:all
```

### Run Linter
```bash
npm run lint
```

### Fix Linting Issues
```bash
npm run lint:fix
```

## Production Deployment

### 1. Set Environment Variables
```bash
export NODE_ENV=production
export JWT_SECRET="your-secure-secret-key"
export DATABASE_URL="/path/to/production.db"
```

### 2. Build (if needed)
```bash
npm run build
```

### 3. Start with PM2
```bash
npm install -g pm2
pm2 start ecosystem.config.js
```

### 4. Setup Reverse Proxy (Nginx)
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## Docker Setup (Optional)

```bash
# Build image
docker build -t bobber-auth .

# Run container
docker run -p 3000:3000 -p 3001:3001 bobber-auth
```

## Testing

### Run All Tests
```bash
npm test
```

### Test OAuth Flow
1. Open dev dashboard
2. Click "Generate JWT Token"
3. Authorize scopes
4. Test API endpoints in playground

## Updating

```bash
# Pull latest changes
git pull origin main

# Update dependencies
npm install

# Restart servers
npm start
npm run gateway
```

## Uninstall

```bash
# Stop servers
pkill -f "node server.js"
pkill -f "node api-gateway"

# Remove files
cd ..
rm -rf Bobber-Auth
```

## Support

- **Issues:** https://github.com/YOUR_USERNAME/Bobber-Auth/issues
- **Docs:** See README.md
- **Email:** support@your-domain.com

## Next Steps

1. ✅ Complete setup
2. 📖 Read [README.md](README.md) for features
3. 🔧 Customize scopes in `api-gateway/scopes.js`
4. 🎨 Modify UI in `public/` directory
5. 🚀 Deploy to production