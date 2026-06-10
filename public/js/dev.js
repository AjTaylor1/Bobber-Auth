const API_BASE = '/api/auth';
const GATEWAY_BASE = '/api/gateway';

// Initialize PKCE Manager
const pkceManager = new PKCEManager();

// State management
const state = {
    events: [],
    selectedEvent: null,
    liveMode: true,
    currentFilter: 'all',
    stats: {
        totalRequests: 0,
        successfulRequests: 0,
        errorRequests: 0,
        totalDuration: 0
    },
    gateway: {
        jwtToken: null,
        authCode: null,
        accessToken: null,
        refreshToken: null,
        scopes: []
    },
    pkce: {
        enabled: true,
        verifier: null,
        challenge: null,
        method: 'S256'
    }
};

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    initializeDevPage();
    checkSession();
    setupEventListeners();
});

function initializeDevPage() {
    console.log('🚪 Developer Dashboard initialized');
    addLogEntry('info', 'Developer Dashboard loaded');
}

// Setup event listeners
function setupEventListeners() {
    // Auth tab switching
    document.querySelectorAll('.auth-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            const tabName = this.dataset.tab;
            switchDevTab(tabName);
        });
    });

    // Details tab switching
    document.querySelectorAll('.details-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            const detailType = this.dataset.detail;
            switchDetailsTab(detailType);
        });
    });

    // Log filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const filter = this.dataset.filter;
            setLogFilter(filter);
        });
    });

    // Clear logs button
    const clearBtn = document.getElementById('clear-logs');
    if (clearBtn) {
        clearBtn.addEventListener('click', clearLogs);
    }

    // Refresh button
    const refreshBtn = document.getElementById('refresh-data');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', function() {
            checkSession();
            addLogEntry('info', 'Data refreshed');
        });
    }

    // Live mode toggle
    const liveToggle = document.getElementById('toggle-live');
    if (liveToggle) {
        liveToggle.addEventListener('click', function() {
            state.liveMode = !state.liveMode;
            const indicator = this.querySelector('.indicator');
            if (state.liveMode) {
                indicator.classList.add('live');
                addLogEntry('info', 'Live mode enabled');
            } else {
                indicator.classList.remove('live');
                addLogEntry('info', 'Live mode disabled');
            }
        });
    }

    // API Gateway buttons
    const generateJwtBtn = document.getElementById('generate-jwt');
    if (generateJwtBtn) {
        generateJwtBtn.addEventListener('click', generateJWT);
    }

    const startOAuthBtn = document.getElementById('start-oauth-flow');
    if (startOAuthBtn) {
        startOAuthBtn.addEventListener('click', startOAuthFlow);
    }

    const viewScopesBtn = document.getElementById('view-scopes');
    if (viewScopesBtn) {
        viewScopesBtn.addEventListener('click', viewAvailableScopes);
    }

    // API Playground tabs
    document.querySelectorAll('.playground-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            const category = this.dataset.category;
            switchPlaygroundTab(category);
        });
    });

    // API test buttons
    document.querySelectorAll('.btn-test').forEach(btn => {
        btn.addEventListener('click', function() {
            handleApiTest(this);
        });
    });
}

// Tab switching
function switchDevTab(tab) {
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
    
    document.querySelector(`[data-tab="${tab}"]`).classList.add('active');
    document.getElementById(`dev-${tab}-form`).classList.add('active');
}

function switchDetailsTab(detailType) {
    document.querySelectorAll('.details-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.detail-panel').forEach(p => p.classList.remove('active'));
    
    document.querySelector(`[data-detail="${detailType}"]`).classList.add('active');
    document.getElementById(`detail-${detailType}`).classList.add('active');
}

// Log filtering
function setLogFilter(filter) {
    state.currentFilter = filter;
    
    document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelector(`[data-filter="${filter}"]`).classList.add('active');
    
    renderLogs();
}

// Authentication handlers
async function devHandleLogin(event) {
    event.preventDefault();
    
    const email = document.getElementById('dev-login-email').value;
    const password = document.getElementById('dev-login-password').value;
    
    const startTime = Date.now();
    addLogEntry('request', `POST ${API_BASE}/sign-in/email`);
    
    try {
        const requestData = { email, password };
        
        // Add request event
        const requestEvent = {
            id: Date.now(),
            type: 'request',
            method: 'POST',
            url: `${API_BASE}/sign-in/email`,
            timestamp: new Date().toISOString(),
            data: requestData,
            headers: {
                'Content-Type': 'application/json'
            }
        };
        addEvent(requestEvent);
        
        const response = await fetch(`${API_BASE}/sign-in/email`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestData),
            credentials: 'include'
        });
        
        const duration = Date.now() - startTime;
        const responseData = await response.json();
        
        // Add response event
        const responseEvent = {
            id: Date.now() + 1,
            type: 'response',
            method: 'POST',
            url: `${API_BASE}/sign-in/email`,
            timestamp: new Date().toISOString(),
            status: response.status,
            statusText: response.ok ? 'OK' : 'Error',
            duration: `${duration}ms`,
            durationMs: duration,
            data: responseData,
            headers: Object.fromEntries(response.headers.entries()),
            cookies: document.cookie
        };
        addEvent(responseEvent);
        updateStats(response.ok, duration);
        
        if (response.ok) {
            addLogEntry('response', `✓ Sign in successful (${duration}ms)`);
            await checkSession();
        } else {
            addLogEntry('error', `✗ Sign in failed: ${responseData.error || 'Unknown error'}`);
        }
    } catch (error) {
        addLogEntry('error', `✗ Sign in error: ${error.message}`);
        console.error('Login error:', error);
    }
}

async function devHandleSignup(event) {
    event.preventDefault();
    
    const name = document.getElementById('dev-signup-name').value;
    const email = document.getElementById('dev-signup-email').value;
    const password = document.getElementById('dev-signup-password').value;
    const confirm = document.getElementById('dev-signup-confirm').value;
    
    if (password !== confirm) {
        addLogEntry('error', '✗ Passwords do not match');
        return;
    }
    
    const startTime = Date.now();
    addLogEntry('request', `POST ${API_BASE}/sign-up/email`);
    
    try {
        const requestData = { name, email, password };
        
        // Add request event
        const requestEvent = {
            id: Date.now(),
            type: 'request',
            method: 'POST',
            url: `${API_BASE}/sign-up/email`,
            timestamp: new Date().toISOString(),
            data: { ...requestData, password: '***' }, // Hide password in logs
            headers: {
                'Content-Type': 'application/json'
            }
        };
        addEvent(requestEvent);
        
        const response = await fetch(`${API_BASE}/sign-up/email`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestData),
            credentials: 'include'
        });
        
        const duration = Date.now() - startTime;
        const responseData = await response.json();
        
        // Add response event
        const responseEvent = {
            id: Date.now() + 1,
            type: 'response',
            method: 'POST',
            url: `${API_BASE}/sign-up/email`,
            timestamp: new Date().toISOString(),
            status: response.status,
            statusText: response.ok ? 'OK' : 'Error',
            duration: `${duration}ms`,
            durationMs: duration,
            data: responseData,
            headers: Object.fromEntries(response.headers.entries()),
            cookies: document.cookie
        };
        addEvent(responseEvent);
        updateStats(response.ok, duration);
        
        if (response.ok) {
            addLogEntry('response', `✓ Account created successfully (${duration}ms)`);
            
            // Clear form
            document.getElementById('dev-signup-name').value = '';
            document.getElementById('dev-signup-email').value = '';
            document.getElementById('dev-signup-password').value = '';
            document.getElementById('dev-signup-confirm').value = '';
            
            // Switch to login tab
            switchDevTab('login');
            document.getElementById('dev-login-email').value = email;
        } else {
            addLogEntry('error', `✗ Sign up failed: ${responseData.error || 'Unknown error'}`);
        }
    } catch (error) {
        addLogEntry('error', `✗ Sign up error: ${error.message}`);
        console.error('Signup error:', error);
    }
}

// Session management
async function checkSession() {
    const startTime = Date.now();
    
    try {
        const response = await fetch(`${API_BASE}/get-session`, {
            credentials: 'include'
        });
        
        const duration = Date.now() - startTime;
        const data = await response.json();
        
        if (state.liveMode) {
            // Add session check event
            const sessionEvent = {
                id: Date.now(),
                type: 'response',
                method: 'GET',
                url: `${API_BASE}/get-session`,
                timestamp: new Date().toISOString(),
                status: response.status,
                statusText: 'OK',
                duration: `${duration}ms`,
                data: data,
                headers: Object.fromEntries(response.headers.entries())
            };
            addEvent(sessionEvent);
        }
        
        updateSessionInfo(data);
    } catch (error) {
        console.error('Session check error:', error);
        updateSessionInfo(null);
    }
}

function updateSessionInfo(sessionData) {
    const statusDiv = document.getElementById('session-status');
    const detailsDiv = document.getElementById('session-details');
    
    if (sessionData && sessionData.user) {
        statusDiv.classList.add('authenticated');
        statusDiv.querySelector('.status-text').textContent = 'Authenticated';
        
        detailsDiv.innerHTML = `
            <div style="margin-top: 12px;">
                <div style="margin-bottom: 8px;"><strong>User ID:</strong> ${sessionData.user.id}</div>
                <div style="margin-bottom: 8px;"><strong>Email:</strong> ${sessionData.user.email}</div>
                <div style="margin-bottom: 8px;"><strong>Name:</strong> ${sessionData.user.name || 'N/A'}</div>
                <div><strong>Session:</strong> ${sessionData.session?.id?.substring(0, 16)}...</div>
            </div>
        `;
    } else {
        statusDiv.classList.remove('authenticated');
        statusDiv.querySelector('.status-text').textContent = 'Not authenticated';
        detailsDiv.innerHTML = '';
    }
}

// Event management
function addEvent(event) {
    state.events.unshift(event);
    
    // Keep only last 50 events
    if (state.events.length > 50) {
        state.events = state.events.slice(0, 50);
    }
    
    renderTimeline();
}

function renderTimeline() {
    const timeline = document.getElementById('flow-timeline');
    
    if (state.events.length === 0) {
        timeline.innerHTML = `
            <div class="timeline-empty">
                <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                </svg>
                <p>No authentication events yet</p>
                <span>Try signing in or creating an account to see the OAuth flow</span>
            </div>
        `;
        return;
    }
    
    timeline.innerHTML = state.events.map(event => {
        const time = new Date(event.timestamp).toLocaleTimeString();
        const isSelected = state.selectedEvent?.id === event.id;
        
        return `
            <div class="timeline-event ${isSelected ? 'selected' : ''}" onclick="selectEvent(${event.id})">
                <div class="event-header">
                    <span class="event-method">${event.method}</span>
                    <span class="event-time">${time}</span>
                </div>
                <div class="event-url">${event.url}</div>
                ${event.status ? `
                    <span class="event-status ${event.status >= 400 ? 'error' : ''}">
                        ${event.status} ${event.statusText}
                        ${event.duration ? `• ${event.duration}` : ''}
                    </span>
                ` : ''}
            </div>
        `;
    }).join('');
}

function selectEvent(eventId) {
    state.selectedEvent = state.events.find(e => e.id === eventId);
    renderTimeline();
    renderEventDetails();
}

function renderEventDetails() {
    if (!state.selectedEvent) return;
    
    const event = state.selectedEvent;
    
    // Request details
    document.getElementById('detail-request').innerHTML = `
        <pre><code>${JSON.stringify({
            method: event.method,
            url: event.url,
            timestamp: event.timestamp,
            body: event.data
        }, null, 2)}</code></pre>
    `;
    
    // Response details
    if (event.type === 'response') {
        document.getElementById('detail-response').innerHTML = `
            <pre><code>${JSON.stringify({
                status: event.status,
                statusText: event.statusText,
                duration: event.duration,
                body: event.data
            }, null, 2)}</code></pre>
        `;
    } else {
        document.getElementById('detail-response').innerHTML = `
            <pre><code>Waiting for response...</code></pre>
        `;
    }
    
    // Headers
    document.getElementById('detail-headers').innerHTML = `
        <pre><code>${JSON.stringify(event.headers || {}, null, 2)}</code></pre>
    `;
    
    // Cookies
    document.getElementById('detail-cookies').innerHTML = `
        <pre><code>${event.cookies || 'No cookies'}</code></pre>
    `;
}

// Logging
function addLogEntry(type, message) {
    const logContent = document.getElementById('log-content');
    const timestamp = new Date().toLocaleTimeString();
    
    // Remove empty state if present
    const emptyState = logContent.querySelector('.log-empty');
    if (emptyState) {
        emptyState.remove();
    }
    
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    entry.innerHTML = `
        <span class="log-timestamp">${timestamp}</span>
        <span class="log-type">[${type.toUpperCase()}]</span>
        <span class="log-message">${message}</span>
    `;
    
    logContent.insertBefore(entry, logContent.firstChild);
    
    // Keep only last 100 entries
    const entries = logContent.querySelectorAll('.log-entry');
    if (entries.length > 100) {
        entries[entries.length - 1].remove();
    }
}

function renderLogs() {
    const logContent = document.getElementById('log-content');
    const entries = logContent.querySelectorAll('.log-entry');
    
    entries.forEach(entry => {
        if (state.currentFilter === 'all') {
            entry.style.display = 'block';
        } else {
            entry.style.display = entry.classList.contains(state.currentFilter) ? 'block' : 'none';
        }
    });
}

function clearLogs() {
    const logContent = document.getElementById('log-content');
    logContent.innerHTML = `
        <div class="log-empty">
            <p>Event log is empty</p>
            <span>Authentication events will appear here</span>
        </div>
    `;
    
    state.events = [];
    state.selectedEvent = null;
    state.stats = {
        totalRequests: 0,
        successfulRequests: 0,
        errorRequests: 0,
        totalDuration: 0
    };
    
    renderTimeline();
    renderStats();
    
    addLogEntry('info', 'Logs and statistics cleared');
}

// Auto-refresh session every 30 seconds
setInterval(() => {
    if (state.liveMode) {
        checkSession();
    }
}, 30000);


// ============================================
// API GATEWAY FUNCTIONS
// ============================================

/**
 * Generate JWT Token - Uses same flow as OAuth
 * This is just a shortcut that triggers the OAuth flow
 */
async function generateJWT() {
    // Just trigger the OAuth flow - it's the same process
    await startOAuthFlow();
}

// Display JWT Token
function displayJWTToken(token) {
    const display = document.getElementById('jwt-token-display');
    
    // Decode JWT to show payload
    try {
        const parts = token.split('.');
        const payload = JSON.parse(atob(parts[1]));
        
        display.innerHTML = `
            <div class="token-info">
                <div class="token-header">
                    <strong>Token Generated</strong>
                    <button class="btn-copy" onclick="copyToClipboard('${token}')">Copy</button>
                </div>
                <div class="token-value">
                    <code>${token.substring(0, 50)}...${token.substring(token.length - 20)}</code>
                </div>
                <div class="token-payload">
                    <strong>Payload:</strong>
                    <pre><code>${JSON.stringify(payload, null, 2)}</code></pre>
                </div>
                <div class="token-expires">
                    <strong>Expires:</strong> ${new Date(payload.exp * 1000).toLocaleString()}
                </div>
            </div>
        `;
    } catch (error) {
        display.innerHTML = `
            <div class="token-info">
                <div class="token-value">
                    <code>${token}</code>
                </div>
                <button class="btn-copy" onclick="copyToClipboard('${token}')">Copy Token</button>
            </div>
        `;
    }
}

/**
 * Start OAuth Flow - Proper Implementation
 * 1. Fetch available scopes
 * 2. Show consent modal
 * 3. Grant scopes to user
 * 4. Generate JWT token
 * 5. Display token
 */
async function startOAuthFlow() {
    try {
        addLogEntry('info', '🚀 Starting OAuth authorization flow...');
        trackFrontChannel('OAuth Flow Started', 'User initiated authorization', { client_id: 'dev-dashboard' });
        
        // Step 1: Generate PKCE pair
        if (state.pkce.enabled) {
            addLogEntry('info', '🔐 Generating PKCE challenge...');
            const pkcePair = await pkceManager.generatePKCEPair();
            state.pkce.verifier = pkcePair.verifier;
            state.pkce.challenge = pkcePair.challenge;
            state.pkce.method = pkcePair.method;
            
            trackFrontChannel('PKCE Generated', 'Code challenge created', {
                method: pkcePair.method,
                challenge_preview: pkcePair.challenge.substring(0, 20) + '...'
            });
            addLogEntry('success', `✓ PKCE challenge generated (${pkcePair.method})`);
        }
        
        // Step 2: Get available scopes
        const scopesResponse = await fetch(`${GATEWAY_BASE}/scopes`, {
            credentials: 'include'
        });
        const scopesData = await scopesResponse.json();
        
        if (!scopesData.scopes) {
            throw new Error('Failed to fetch available scopes');
        }

        // Flatten scopes for the consent modal
        const allScopes = [];
        Object.values(scopesData.scopes).forEach(categoryScopes => {
            categoryScopes.forEach(scope => allScopes.push(scope.name));
        });

        // Step 3: Show consent modal
        const consentModal = new OAuthConsentModal();
        const authRequest = {
            client_id: 'dev-dashboard',
            requested_scopes: allScopes,
            redirect_uri: window.location.origin + '/oauth/callback',
            code_challenge: state.pkce.challenge,
            code_challenge_method: state.pkce.method
        };

        consentModal.show(
            authRequest,
            async (approvedScopes) => {
                // User approved - complete the flow
                await completeOAuthFlow(approvedScopes);
            },
            () => {
                // User denied
                addLogEntry('error', '❌ User denied authorization');
                trackFrontChannel('OAuth Denied', 'User rejected authorization', {});
                updateOAuthStatus('error', 'Authorization denied by user');
                // Clear PKCE on denial
                state.pkce.verifier = null;
                state.pkce.challenge = null;
            }
        );

    } catch (error) {
        addLogEntry('error', `✗ OAuth flow error: ${error.message}`);
        trackFrontChannel('OAuth Error', error.message, {});
        console.error('OAuth flow error:', error);
        updateOAuthStatus('error', error.message);
    }
}

/**
 * Complete OAuth Flow after user consent
 */
async function completeOAuthFlow(approvedScopes) {
    try {
        addLogEntry('info', `✓ User approved ${approvedScopes.length} scopes`);
        trackFrontChannel('OAuth Approved', `User granted ${approvedScopes.length} scopes`, { scopes: approvedScopes });
        updateOAuthStatus('pending', 'Granting scopes...');

        // Step 3: Grant scopes to user (with PKCE challenge)
        const grantPayload = { scopes: approvedScopes };
        if (state.pkce.enabled && state.pkce.challenge) {
            grantPayload.code_challenge = state.pkce.challenge;
            grantPayload.code_challenge_method = state.pkce.method;
            trackBackChannel('POST /api/user/scopes/grant', 'Granting scopes with PKCE', {
                scopes: approvedScopes,
                pkce_method: state.pkce.method
            });
        } else {
            trackBackChannel('POST /api/user/scopes/grant', 'Granting scopes to user', { scopes: approvedScopes });
        }
        
        const grantResponse = await fetch(`${GATEWAY_BASE}/user/scopes/grant`, {
            method: 'POST',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify(grantPayload)
        });

        const grantData = await grantResponse.json();
        
        if (!grantResponse.ok) {
            throw new Error(grantData.message || 'Failed to grant scopes');
        }

        addLogEntry('success', `✓ Granted ${grantData.granted.length} scopes`);
        trackBackChannel('✓ Scopes Granted', `Successfully granted ${grantData.granted.length} scopes`, grantData);
        updateOAuthStatus('pending', 'Generating JWT token...');

        // Step 4: Generate JWT token with granted scopes (with PKCE verifier)
        const tokenPayload = {
            scopes: approvedScopes,
            clientId: 'dev-dashboard'
        };
        
        if (state.pkce.enabled && state.pkce.verifier) {
            tokenPayload.code_verifier = state.pkce.verifier;
            trackBackChannel('POST /api/user/token', 'Generating JWT with PKCE verification', {
                scopes: approvedScopes,
                pkce_verification: true
            });
            addLogEntry('info', '🔐 Verifying PKCE code_verifier...');
        } else {
            trackBackChannel('POST /api/user/token', 'Generating JWT token', { scopes: approvedScopes });
        }
        
        const tokenResponse = await fetch(`${GATEWAY_BASE}/user/token`, {
            method: 'POST',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify(tokenPayload)
        });

        const tokenData = await tokenResponse.json();
        
        if (!tokenResponse.ok) {
            throw new Error(tokenData.message || 'Failed to generate token');
        }

        // Step 5: Store and display token
        state.gateway.jwtToken = tokenData.access_token;
        state.gateway.scopes = approvedScopes;
        
        displayJWTToken(tokenData.access_token);
        
        if (state.pkce.enabled && state.pkce.verifier) {
            addLogEntry('success', `✓ JWT token generated with PKCE verification`);
            trackBackChannel('✓ JWT Generated', 'Token created with PKCE', {
                token_type: tokenData.token_type,
                expires_in: tokenData.expires_in,
                scopes: approvedScopes.length,
                pkce_verified: true
            });
        } else {
            addLogEntry('success', `✓ JWT token generated successfully`);
            trackBackChannel('✓ JWT Generated', 'Token created with scopes', {
                token_type: tokenData.token_type,
                expires_in: tokenData.expires_in,
                scopes: approvedScopes.length
            });
        }
        
        updateOAuthStatus('success', `Authorization complete! Token generated with ${approvedScopes.length} scopes`);

        // Clear PKCE after successful token generation
        if (state.pkce.enabled) {
            state.pkce.verifier = null;
            state.pkce.challenge = null;
            addLogEntry('info', '🔐 PKCE credentials cleared');
        }

        // Refresh active tokens display
        await loadActiveTokens();

    } catch (error) {
        addLogEntry('error', `✗ OAuth completion error: ${error.message}`);
        trackBackChannel('✗ OAuth Error', error.message, {});
        console.error('OAuth completion error:', error);
        updateOAuthStatus('error', error.message);
        
        // Clear PKCE on error
        if (state.pkce.enabled) {
            state.pkce.verifier = null;
            state.pkce.challenge = null;
        }
    }
}

// View Available Scopes
async function viewAvailableScopes() {
    try {
        addLogEntry('request', 'Fetching available scopes...');
        
        const response = await fetch(`${GATEWAY_BASE}/scopes`, {
            credentials: 'include'
        });
        const data = await response.json();
        
        if (response.ok && data.scopes) {
            displayScopesDialog(data.scopes);
            addLogEntry('response', `✓ Loaded ${Object.keys(data.scopes).length} scope categories`);
        } else {
            addLogEntry('error', '✗ Failed to fetch scopes');
        }
    } catch (error) {
        addLogEntry('error', `✗ Scopes fetch error: ${error.message}`);
        console.error('Scopes fetch error:', error);
    }
}

// Display Scopes Dialog
function displayScopesDialog(scopes) {
    const dialog = document.createElement('div');
    dialog.className = 'scope-dialog-overlay';
    dialog.innerHTML = `
        <div class="scope-dialog">
            <div class="scope-dialog-header">
                <h3>Available Scopes</h3>
                <button class="btn-close" onclick="this.closest('.scope-dialog-overlay').remove()">×</button>
            </div>
            <div class="scope-dialog-content">
                ${Object.entries(scopes).map(([category, categoryScopes]) => `
                    <div class="scope-category">
                        <h4>${category.charAt(0).toUpperCase() + category.slice(1)} (${categoryScopes.length})</h4>
                        <div class="scope-list">
                            ${categoryScopes.map(scope => `
                                <div class="scope-item">
                                    <strong>${scope.name}</strong>
                                    <p>${scope.description}</p>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                `).join('')}
            </div>
            <div class="scope-dialog-footer">
                <button class="btn-primary" onclick="this.closest('.scope-dialog-overlay').remove()">Close</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(dialog);
}

// Update OAuth Status
function updateOAuthStatus(status, message) {
    const statusDiv = document.getElementById('oauth-status');
    const statusClass = status === 'success' ? 'success' : status === 'error' ? 'error' : 'pending';
    
    statusDiv.innerHTML = `
        <div class="oauth-status-${statusClass}">
            <span class="status-icon">${status === 'success' ? '✓' : status === 'error' ? '✗' : '⏳'}</span>
            <span>${message}</span>
        </div>
    `;
}

// Generate Random State
function generateRandomState() {
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

// Copy to Clipboard
function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        addLogEntry('info', 'Token copied to clipboard');
    }).catch(err => {
        addLogEntry('error', 'Failed to copy token');
        console.error('Copy error:', err);
    });
}

// Load Active Tokens
async function loadActiveTokens() {
    try {
        const response = await fetch(`${GATEWAY_BASE}/user/tokens`, {
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.tokens) {
            displayActiveTokens(data.tokens);
        }
    } catch (error) {
        console.error('Failed to load active tokens:', error);
    }
}

// Display Active Tokens
function displayActiveTokens(tokens) {
    const tokensList = document.getElementById('tokens-list');
    
    if (!tokens || tokens.length === 0) {
        tokensList.innerHTML = '<div class="tokens-empty">No active tokens</div>';
        return;
    }
    
    tokensList.innerHTML = tokens.map(token => `
        <div class="token-item">
            <div class="token-item-header">
                <strong>${token.type || 'Access Token'}</strong>
                <span class="token-scopes">${token.scopes?.join(', ') || 'No scopes'}</span>
            </div>
            <div class="token-item-details">
                <span>Created: ${new Date(token.createdAt).toLocaleString()}</span>
                <span>Expires: ${new Date(token.expiresAt).toLocaleString()}</span>
            </div>
        </div>
    `).join('');
}

// Initialize Gateway on page load
document.addEventListener('DOMContentLoaded', function() {
    loadActiveTokens();
    initChannelTabs();
});
// Made with Bob

// Update statistics
function updateStats(success, duration) {
    state.stats.totalRequests++;
    if (success) {
        state.stats.successfulRequests++;
    } else {
        state.stats.errorRequests++;
    }
    state.stats.totalDuration += duration;
    
    renderStats();
}

function renderStats() {
    const avgTime = state.stats.totalRequests > 0 
        ? Math.round(state.stats.totalDuration / state.stats.totalRequests) 
        : 0;
    
    document.getElementById('stat-requests').textContent = state.stats.totalRequests;
    document.getElementById('stat-success').textContent = state.stats.successfulRequests;
    document.getElementById('stat-errors').textContent = state.stats.errorRequests;
    document.getElementById('stat-avg-time').textContent = `${avgTime}ms`;
}


// OAuth Channel Activity Tracking
const channelActivity = {
    front: [],
    back: [],
    currentChannel: 'front'
};

// Initialize channel tabs
function initChannelTabs() {
    const tabs = document.querySelectorAll('.channel-tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const channel = tab.dataset.channel;
            switchChannel(channel);
        });
    });
}

// Switch between front and back channel views
function switchChannel(channel) {
    channelActivity.currentChannel = channel;
    
    // Update tab states
    document.querySelectorAll('.channel-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.channel === channel);
    });
    
    // Render activities for selected channel
    renderChannelActivity();
}

// Add activity to channel
function addChannelActivity(channel, activity) {
    const activityItem = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        ...activity
    };
    
    channelActivity[channel].push(activityItem);
    
    // Update counter
    updateChannelCount(channel);
    
    // Render if current channel
    if (channelActivity.currentChannel === channel) {
        renderChannelActivity();
    }
}

// Update channel counter
function updateChannelCount(channel) {
    const countEl = document.getElementById(`${channel}-channel-count`);
    if (countEl) {
        countEl.textContent = channelActivity[channel].length;
    }
}

// Render channel activity
function renderChannelActivity() {
    const container = document.getElementById('channel-activity');
    const channel = channelActivity.currentChannel;
    const activities = channelActivity[channel];
    
    if (activities.length === 0) {
        container.innerHTML = '<div class="activity-empty">No OAuth activity yet</div>';
        return;
    }
    
    container.innerHTML = activities.map(activity => `
        <div class="activity-item ${channel}-channel">
            <div class="activity-icon">${activity.icon || '📡'}</div>
            <div class="activity-content">
                <div class="activity-header">
                    <div class="activity-title">${activity.title}</div>
                    <div class="activity-time">${new Date(activity.timestamp).toLocaleTimeString()}</div>
                </div>
                <div class="activity-description">${activity.description}</div>
                ${activity.meta ? `
                    <div class="activity-meta">
                        ${activity.meta.method ? `<span class="activity-tag method">${activity.meta.method}</span>` : ''}
                        ${activity.meta.endpoint ? `<span class="activity-tag">${activity.meta.endpoint}</span>` : ''}
                        ${activity.meta.status ? `<span class="activity-tag status-${activity.meta.status}">${activity.meta.statusCode || activity.meta.status}</span>` : ''}
                    </div>
                ` : ''}
            </div>
        </div>
    `).reverse().join('');
}

// Track front-channel activities (browser-visible)
function trackFrontChannel(title, description, meta = {}) {
    addChannelActivity('front', {
        icon: '🌐',
        title,
        description,
        meta
    });
}

// Track back-channel activities (server-to-server)
function trackBackChannel(title, description, meta = {}) {
    addChannelActivity('back', {
        icon: '🔒',
        title,
        description,
        meta
    });
}

// ============================================
// API Playground Functions
// ============================================

// Switch playground tabs
function switchPlaygroundTab(category) {
    document.querySelectorAll('.playground-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.playground-content').forEach(c => c.classList.remove('active'));
    
    document.querySelector(`[data-category="${category}"]`).classList.add('active');
    document.getElementById(`playground-${category}`).classList.add('active');
}

// Handle API test button clicks
async function handleApiTest(button) {
    const endpoint = button.dataset.endpoint;
    const method = button.dataset.method;
    const scope = button.dataset.scope;
    const bodyField = button.dataset.bodyField;
    const bodyFields = button.dataset.bodyFields;
    const paramField = button.dataset.paramField;
    
    // Check if JWT token exists
    if (!state.gateway.jwtToken) {
        showApiResponse(button, {
            success: false,
            status: 401,
            message: 'No JWT token available. Please generate a JWT token first.',
            time: 0
        });
        return;
    }
    
    // Build request URL
    let url = `${GATEWAY_BASE}${endpoint}`;
    if (paramField) {
        const paramValue = document.getElementById(paramField).value;
        if (!paramValue) {
            showApiResponse(button, {
                success: false,
                status: 400,
                message: 'Please provide a value for the required parameter',
                time: 0
            });
            return;
        }
        url += `/${paramValue}`;
    }
    
    // Build request body
    let body = null;
    if (method !== 'GET' && method !== 'DELETE') {
        if (bodyField) {
            const fieldValue = document.getElementById(bodyField).value;
            if (!fieldValue) {
                showApiResponse(button, {
                    success: false,
                    status: 400,
                    message: 'Please provide a value for the required field',
                    time: 0
                });
                return;
            }
            body = { name: fieldValue };
        } else if (bodyFields) {
            body = {};
            const fields = bodyFields.split(',');
            for (const field of fields) {
                const input = document.getElementById(field);
                if (!input || !input.value) {
                    showApiResponse(button, {
                        success: false,
                        status: 400,
                        message: `Please provide a value for ${field}`,
                        time: 0
                    });
                    return;
                }
                // Extract field name from ID (e.g., 'photo-title-input' -> 'title')
                const fieldName = field.replace(/^(photo|doc)-/, '').replace(/-input$/, '');
                body[fieldName] = input.value;
            }
        }
    }
    
    // Disable button and show loading
    button.disabled = true;
    button.innerHTML = '<span class="btn-icon">⏳</span> Testing...';
    
    const startTime = Date.now();
    
    try {
        const options = {
            method,
            headers: {
                'Authorization': `Bearer ${state.gateway.jwtToken}`,
                'Content-Type': 'application/json'
            }
        };
        
        if (body) {
            options.body = JSON.stringify(body);
        }
        
        trackBackChannel(`${method} ${endpoint}`, `Testing ${scope} scope`, {
            endpoint: url,
            method,
            scope,
            hasBody: !!body
        });
        
        const response = await fetch(url, options);
        const data = await response.json();
        const time = Date.now() - startTime;
        
        showApiResponse(button, {
            success: response.ok,
            status: response.status,
            data,
            time
        });
        
        if (response.ok) {
            trackBackChannel(`✓ ${method} ${endpoint}`, `Success: ${response.status}`, data);
            addLogEntry('success', `✓ API call successful: ${method} ${endpoint} (${time}ms)`);
        } else {
            trackBackChannel(`✗ ${method} ${endpoint}`, `Error: ${response.status}`, data);
            addLogEntry('error', `✗ API call failed: ${method} ${endpoint} - ${data.message || 'Unknown error'}`);
        }
        
    } catch (error) {
        const time = Date.now() - startTime;
        showApiResponse(button, {
            success: false,
            status: 0,
            message: error.message,
            time
        });
        trackBackChannel(`✗ ${method} ${endpoint}`, `Network error`, { error: error.message });
        addLogEntry('error', `✗ API call error: ${error.message}`);
    } finally {
        // Re-enable button
        button.disabled = false;
        button.innerHTML = '<span class="btn-icon">▶</span> ' + button.textContent.replace(/⏳ Testing\.\.\./, '').trim();
    }
}

// Show API response
function showApiResponse(button, result) {
    const card = button.closest('.api-test-card');
    const responseDiv = card.querySelector('.api-response');
    
    responseDiv.className = 'api-response show ' + (result.success ? 'success' : 'error');
    
    const statusText = result.status === 0 ? 'Network Error' : 
                      result.success ? `${result.status} OK` : 
                      `${result.status} ${getStatusText(result.status)}`;
    
    responseDiv.innerHTML = `
        <div class="response-header">
            <span class="response-status ${result.success ? 'success' : 'error'}">${statusText}</span>
            <span class="response-time">${result.time}ms</span>
        </div>
        <pre><code>${JSON.stringify(result.data || { message: result.message }, null, 2)}</code></pre>
    `;
}

// Get HTTP status text
function getStatusText(status) {
    const statusTexts = {
        400: 'Bad Request',
        401: 'Unauthorized',
        403: 'Forbidden',
        404: 'Not Found',
        500: 'Internal Server Error'
    };
    return statusTexts[status] || 'Error';
}

// Hook into existing functions to track activity
const originalGenerateJWT = window.generateJWT;
window.generateJWT = async function() {
    trackBackChannel(
        'JWT Token Generation',
        'Server generating JWT access token with user scopes',
        { method: 'POST', endpoint: '/api/user/token', status: 'pending' }
    );
    
    try {
        const result = await originalGenerateJWT.apply(this, arguments);
        trackBackChannel(
            'JWT Token Generated',
            'Access token created successfully with user context',
            { method: 'POST', endpoint: '/api/user/token', status: 'success', statusCode: '200' }
        );
        return result;
    } catch (error) {
        trackBackChannel(
            'JWT Generation Failed',
            `Error: ${error.message}`,
            { method: 'POST', endpoint: '/api/user/token', status: 'error', statusCode: '500' }
        );
        throw error;
    }
};

const originalStartOAuthFlow = window.startOAuthFlow;
window.startOAuthFlow = async function() {
    trackFrontChannel(
        'OAuth Flow Initiated',
        'User starting OAuth authorization flow from browser',
        { method: 'GET', endpoint: '/oauth/authorize', status: 'pending' }
    );
    
    try {
        const result = await originalStartOAuthFlow.apply(this, arguments);
        trackFrontChannel(
            'Scope Selection',
            'User selecting permissions to grant',
            { status: 'success' }
        );
        return result;
    } catch (error) {
        trackFrontChannel(
            'OAuth Flow Error',
            `Error: ${error.message}`,
            { status: 'error' }
        );
        throw error;
    }
};
