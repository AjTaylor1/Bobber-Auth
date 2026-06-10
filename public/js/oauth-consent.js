/**
 * OAuth Consent Modal Component
 * Handles the user consent flow for scope authorization
 */

class OAuthConsentModal {
    constructor() {
        this.modal = null;
        this.onApprove = null;
        this.onDeny = null;
        this.selectedScopes = new Set();
    }

    /**
     * Show the consent modal with requested scopes
     * @param {Object} authRequest - The authorization request details
     * @param {Function} onApprove - Callback when user approves
     * @param {Function} onDeny - Callback when user denies
     */
    show(authRequest, onApprove, onDeny) {
        this.onApprove = onApprove;
        this.onDeny = onDeny;
        this.selectedScopes = new Set(authRequest.requested_scopes || []);
        
        // Create modal HTML
        this.modal = document.createElement('div');
        this.modal.className = 'oauth-consent-overlay';
        this.modal.innerHTML = `
            <div class="oauth-consent-modal">
                <div class="consent-header">
                    <h2>🔐 Authorization Request</h2>
                    <p class="consent-subtitle">
                        <strong>${authRequest.client_id || 'Application'}</strong> is requesting access to your account
                    </p>
                </div>

                <div class="consent-body">
                    <div class="consent-info">
                        <p>This application is requesting the following permissions:</p>
                    </div>

                    <div class="scope-selection">
                        ${this.renderScopesByCategory(authRequest.requested_scopes)}
                    </div>

                    <div class="consent-warning">
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                            <path d="M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0zM7 4v5h2V4H7zm0 6v2h2v-2H7z"/>
                        </svg>
                        <span>Only approve if you trust this application</span>
                    </div>
                </div>

                <div class="consent-footer">
                    <button class="btn-deny" id="consent-deny">Deny</button>
                    <button class="btn-approve" id="consent-approve">Authorize</button>
                </div>
            </div>
        `;

        document.body.appendChild(this.modal);
        this.attachEventListeners();
        
        // Animate in
        requestAnimationFrame(() => {
            this.modal.classList.add('active');
        });
    }

    /**
     * Render scopes grouped by category
     */
    renderScopesByCategory(scopes) {
        const categories = {
            profile: { icon: '👤', name: 'Profile', scopes: [] },
            photos: { icon: '📸', name: 'Photos', scopes: [] },
            documents: { icon: '📄', name: 'Documents', scopes: [] },
            admin: { icon: '⚙️', name: 'Admin', scopes: [] }
        };

        // Group scopes by category
        scopes.forEach(scope => {
            const category = scope.split(':')[1] || scope.split(':')[0];
            const categoryKey = ['profile', 'photos', 'documents'].includes(category) ? category : 'admin';
            if (categories[categoryKey]) {
                categories[categoryKey].scopes.push(scope);
            }
        });

        return Object.entries(categories)
            .filter(([_, cat]) => cat.scopes.length > 0)
            .map(([key, cat]) => `
                <div class="scope-category">
                    <div class="category-header">
                        <span class="category-icon">${cat.icon}</span>
                        <span class="category-name">${cat.name}</span>
                        <span class="category-count">${cat.scopes.length} permission${cat.scopes.length > 1 ? 's' : ''}</span>
                    </div>
                    <div class="category-scopes">
                        ${cat.scopes.map(scope => this.renderScopeItem(scope)).join('')}
                    </div>
                </div>
            `).join('');
    }

    /**
     * Render individual scope item
     */
    renderScopeItem(scope) {
        const descriptions = {
            'read:profile': 'View your profile information',
            'write:profile': 'Update your profile',
            'delete:profile': 'Delete your profile',
            'read:photos': 'View your photos',
            'create:photos': 'Upload new photos',
            'update:photos': 'Edit your photos',
            'delete:photos': 'Delete your photos',
            'read:documents': 'View your documents',
            'create:documents': 'Create new documents',
            'update:documents': 'Edit your documents',
            'delete:documents': 'Delete your documents',
            'admin:users': 'Manage user accounts',
            'admin:system': 'Access system settings'
        };

        const isChecked = this.selectedScopes.has(scope);
        const description = descriptions[scope] || scope;

        return `
            <label class="scope-item">
                <input type="checkbox" 
                       class="scope-checkbox" 
                       data-scope="${scope}" 
                       ${isChecked ? 'checked' : ''}>
                <div class="scope-details">
                    <span class="scope-name">${scope}</span>
                    <span class="scope-description">${description}</span>
                </div>
            </label>
        `;
    }

    /**
     * Attach event listeners
     */
    attachEventListeners() {
        // Checkbox changes
        this.modal.querySelectorAll('.scope-checkbox').forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                const scope = e.target.dataset.scope;
                if (e.target.checked) {
                    this.selectedScopes.add(scope);
                } else {
                    this.selectedScopes.delete(scope);
                }
            });
        });

        // Approve button
        const approveBtn = this.modal.querySelector('#consent-approve');
        approveBtn.addEventListener('click', () => {
            if (this.selectedScopes.size === 0) {
                alert('Please select at least one permission to authorize');
                return;
            }
            this.close();
            if (this.onApprove) {
                this.onApprove(Array.from(this.selectedScopes));
            }
        });

        // Deny button
        const denyBtn = this.modal.querySelector('#consent-deny');
        denyBtn.addEventListener('click', () => {
            this.close();
            if (this.onDeny) {
                this.onDeny();
            }
        });

        // Close on overlay click
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) {
                this.close();
                if (this.onDeny) {
                    this.onDeny();
                }
            }
        });
    }

    /**
     * Close and remove the modal
     */
    close() {
        if (this.modal) {
            this.modal.classList.remove('active');
            setTimeout(() => {
                if (this.modal && this.modal.parentNode) {
                    this.modal.parentNode.removeChild(this.modal);
                }
                this.modal = null;
            }, 300);
        }
    }
}

// Export for use in other scripts
window.OAuthConsentModal = OAuthConsentModal;

// Made with Bob
