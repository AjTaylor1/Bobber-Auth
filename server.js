require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const compression = require('compression');
const http = require('http');
const auth = require('./auth');

const app = express();
const PORT = process.env.PORT || 3000;

// Compression middleware for better performance
app.use(compression());

// CORS configuration
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || '*',
  credentials: true,
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static file serving with caching
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: process.env.NODE_ENV === 'production' ? '1d' : 0,
  etag: true,
  lastModified: true
}));

// Proxy Gateway API requests to port 3001
app.use('/api/gateway', (req, res) => {
  const gatewayPort = process.env.GATEWAY_PORT || 3001;
  
  // req.url will be the path after /api/gateway (e.g., /scopes, /user/token)
  // We need to prepend /api to match Gateway server routes
  const targetPath = `/api${req.url}`;
  
  const options = {
    hostname: 'localhost',
    port: gatewayPort,
    path: targetPath,
    method: req.method,
    headers: {
      ...req.headers,
      host: `localhost:${gatewayPort}`
    }
  };
  
  const proxyReq = http.request(options, (proxyRes) => {
    // Forward status code
    res.status(proxyRes.statusCode);
    
    // Forward headers
    Object.keys(proxyRes.headers).forEach(key => {
      res.setHeader(key, proxyRes.headers[key]);
    });
    
    // Pipe response
    proxyRes.pipe(res);
  });
  
  proxyReq.on('error', (error) => {
    console.error('Gateway proxy error:', error);
    res.status(500).json({ error: 'Gateway API unavailable' });
  });
  
  // Forward request body for POST/PUT/PATCH
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    proxyReq.write(JSON.stringify(req.body));
  }
  
  proxyReq.end();
});

// Auth API endpoint with improved error handling
app.use('/api/auth', async (req, res) => {
  try {
    const request = toWebRequest(req);
    const response = await auth.handler(request);
    
    // Set status
    res.status(response.status);
    
    // Set headers
    response.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });
    
    // Send body
    const body = await response.text();
    res.send(body);
  } catch (error) {
    console.error('Auth error:', {
      message: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
      path: req.path,
      method: req.method
    });
    
    const statusCode = error.statusCode || 500;
    const message = process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : error.message;
    
    res.status(statusCode).json({
      error: message,
      ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
    });
  }
});

function toWebRequest(req) {
  const protocol = req.protocol || 'http';
  const host = req.get('host') || 'localhost:3000';
  const url = `${protocol}://${host}${req.originalUrl || req.url}`;
  
  const headers = new Headers();
  Object.entries(req.headers).forEach(([key, value]) => {
    if (value) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
  });
  
  return new Request(url, {
    method: req.method,
    headers,
    body: req.method !== 'GET' && req.method !== 'HEAD' ? JSON.stringify(req.body) : undefined,
  });
}

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Global error handler with detailed logging
app.use((err, req, res, next) => {
  console.error('Global error handler:', {
    message: err.message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
    path: req.path,
    method: req.method,
    body: req.body
  });
  
  const statusCode = err.statusCode || 500;
  const message = process.env.NODE_ENV === 'production'
    ? 'Internal server error'
    : err.message;
  
  res.status(statusCode).json({
    message,
    ...(process.env.NODE_ENV === 'development' && {
      stack: err.stack,
      path: req.path
    })
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    message: 'Route not found',
    path: req.path
  });
});

// Graceful shutdown handling
const server = app.listen(PORT, () => {
  console.log(`🚀 Bobber-Auth server running on http://localhost:${PORT}`);
  console.log(`📝 Auth API available at http://localhost:${PORT}/api/auth`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
});

process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });
});

// Made with Bob
