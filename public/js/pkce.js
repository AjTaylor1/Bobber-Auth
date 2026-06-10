/**
 * PKCE (Proof Key for Code Exchange) Utilities
 * Implements RFC 7636 for OAuth 2.0 Authorization Code Flow
 * 
 * PKCE prevents authorization code interception attacks by:
 * 1. Client generates a random code_verifier
 * 2. Client creates code_challenge = BASE64URL(SHA256(code_verifier))
 * 3. Client sends code_challenge with authorization request
 * 4. Server stores code_challenge with authorization code
 * 5. Client sends code_verifier when exchanging code for token
 * 6. Server verifies: SHA256(code_verifier) == stored code_challenge
 */

class PKCEManager {
    constructor() {
        this.codeVerifier = null;
        this.codeChallenge = null;
    }

    /**
     * Generate a cryptographically random code verifier
     * Must be 43-128 characters from [A-Z][a-z][0-9]-._~
     * @returns {string} Base64URL-encoded random string
     */
    generateCodeVerifier() {
        const array = new Uint8Array(32); // 32 bytes = 256 bits
        crypto.getRandomValues(array);
        this.codeVerifier = this.base64URLEncode(array);
        return this.codeVerifier;
    }

    /**
     * Generate code challenge from code verifier using S256 method
     * code_challenge = BASE64URL(SHA256(ASCII(code_verifier)))
     * @param {string} verifier - The code verifier
     * @returns {Promise<string>} Base64URL-encoded SHA256 hash
     */
    async generateCodeChallenge(verifier = this.codeVerifier) {
        if (!verifier) {
            throw new Error('Code verifier is required');
        }

        const encoder = new TextEncoder();
        const data = encoder.encode(verifier);
        const hash = await crypto.subtle.digest('SHA-256', data);
        this.codeChallenge = this.base64URLEncode(new Uint8Array(hash));
        return this.codeChallenge;
    }

    /**
     * Generate both verifier and challenge
     * @returns {Promise<{verifier: string, challenge: string}>}
     */
    async generatePKCEPair() {
        const verifier = this.generateCodeVerifier();
        const challenge = await this.generateCodeChallenge(verifier);
        return {
            verifier,
            challenge,
            method: 'S256' // SHA-256 method
        };
    }

    /**
     * Base64URL encode (RFC 4648 §5)
     * Standard Base64 but with URL-safe characters and no padding
     * @param {Uint8Array} buffer
     * @returns {string}
     */
    base64URLEncode(buffer) {
        const base64 = btoa(String.fromCharCode(...buffer));
        return base64
            .replace(/\+/g, '-')
            .replace(/\//g, '_')
            .replace(/=/g, '');
    }

    /**
     * Store PKCE pair in session storage for later retrieval
     * @param {string} state - OAuth state parameter to use as key
     */
    storePKCE(state) {
        if (!this.codeVerifier || !this.codeChallenge) {
            throw new Error('PKCE pair not generated');
        }

        sessionStorage.setItem(`pkce_${state}`, JSON.stringify({
            verifier: this.codeVerifier,
            challenge: this.codeChallenge,
            timestamp: Date.now()
        }));
    }

    /**
     * Retrieve stored PKCE pair
     * @param {string} state - OAuth state parameter used as key
     * @returns {{verifier: string, challenge: string, timestamp: number} | null}
     */
    retrievePKCE(state) {
        const stored = sessionStorage.getItem(`pkce_${state}`);
        if (!stored) return null;

        try {
            const data = JSON.parse(stored);
            // Check if PKCE pair is not older than 10 minutes
            if (Date.now() - data.timestamp > 10 * 60 * 1000) {
                sessionStorage.removeItem(`pkce_${state}`);
                return null;
            }
            return data;
        } catch (error) {
            console.error('Failed to parse stored PKCE:', error);
            return null;
        }
    }

    /**
     * Clear stored PKCE pair
     * @param {string} state - OAuth state parameter used as key
     */
    clearPKCE(state) {
        sessionStorage.removeItem(`pkce_${state}`);
        this.codeVerifier = null;
        this.codeChallenge = null;
    }

    /**
     * Verify a code verifier against a challenge (for testing)
     * @param {string} verifier
     * @param {string} challenge
     * @returns {Promise<boolean>}
     */
    async verifyPKCE(verifier, challenge) {
        const computedChallenge = await this.generateCodeChallenge(verifier);
        return computedChallenge === challenge;
    }
}

// Export singleton instance
window.PKCEManager = PKCEManager;

// Made with Bob
