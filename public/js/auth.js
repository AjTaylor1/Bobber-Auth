const API_BASE = '/api/auth';

// Initialize everything on DOM load
document.addEventListener('DOMContentLoaded', function() {
    // Mouse-reactive gradient background
    document.addEventListener('mousemove', function(e) {
        const x = (e.clientX / window.innerWidth) * 100;
        const y = (e.clientY / window.innerHeight) * 100;
        document.body.style.setProperty('--mouse-x', x + '%');
        document.body.style.setProperty('--mouse-y', y + '%');
    });

    // Password validation
    const passwordInput = document.getElementById('signup-password');
    if (passwordInput) {
        passwordInput.addEventListener('input', function(e) {
            const password = e.target.value;
            
            const hasLength = password.length >= 12;
            const hasUpper = /[A-Z]/.test(password);
            const hasLower = /[a-z]/.test(password);
            const hasNumber = /[0-9]/.test(password);
            const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);
            
            document.getElementById('req-length').classList.toggle('valid', hasLength);
            document.getElementById('req-upper').classList.toggle('valid', hasUpper);
            document.getElementById('req-lower').classList.toggle('valid', hasLower);
            document.getElementById('req-number').classList.toggle('valid', hasNumber);
            document.getElementById('req-special').classList.toggle('valid', hasSpecial);
        });
    }

    // Back Door Widget functionality
    const doorIcon = document.getElementById('door-icon');
    const doorPopup = document.getElementById('door-popup');
    const doorClose = document.getElementById('door-close');
    const showCoolStuff = document.getElementById('show-cool-stuff');
    const passwordSection = document.getElementById('password-section');
    const doorPassword = document.getElementById('door-password');
    const submitPassword = document.getElementById('submit-password');
    const passwordError = document.getElementById('password-error');
    
    if (doorIcon && doorPopup) {
        // Toggle popup on door icon click
        doorIcon.addEventListener('click', function(e) {
            e.stopPropagation();
            doorPopup.classList.toggle('active');
            // Reset to initial state when opening
            if (passwordSection) {
                passwordSection.style.display = 'none';
                showCoolStuff.style.display = 'block';
                doorPassword.value = '';
                passwordError.textContent = '';
            }
        });
        
        // Close popup on close button click
        if (doorClose) {
            doorClose.addEventListener('click', function(e) {
                e.stopPropagation();
                doorPopup.classList.remove('active');
                // Reset state
                passwordSection.style.display = 'none';
                showCoolStuff.style.display = 'block';
            });
        }
        
        // Show password input when "Show me the cool stuff" is clicked
        if (showCoolStuff && passwordSection) {
            showCoolStuff.addEventListener('click', function() {
                showCoolStuff.style.display = 'none';
                passwordSection.style.display = 'flex';
                doorPassword.focus();
            });
        }
        
        // Password validation and navigation
        if (submitPassword && doorPassword) {
            const validatePassword = function() {
                const password = doorPassword.value;
                if (password === 'bob') {
                    // Correct password - navigate to dev page
                    window.location.href = '/dev.html';
                } else {
                    // Wrong password - show error
                    passwordError.textContent = '❌ Incorrect password';
                    doorPassword.value = '';
                    doorPassword.focus();
                    
                    // Shake animation
                    doorPassword.style.animation = 'shake 0.5s';
                    setTimeout(() => {
                        doorPassword.style.animation = '';
                    }, 500);
                }
            };
            
            submitPassword.addEventListener('click', validatePassword);
            
            // Allow Enter key to submit
            doorPassword.addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    validatePassword();
                }
            });
        }
        
        // Close popup when clicking outside
        document.addEventListener('click', function(e) {
            if (!doorPopup.contains(e.target) && !doorIcon.contains(e.target)) {
                doorPopup.classList.remove('active');
                // Reset state
                if (passwordSection) {
                    passwordSection.style.display = 'none';
                    showCoolStuff.style.display = 'block';
                }
            }
        });
    }
});

function switchTab(tab, email = '') {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.form-section').forEach(f => f.classList.remove('active'));
    
    // Find and activate the correct tab button
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(t => {
        if (t.textContent.includes('Sign In') && tab === 'login') {
            t.classList.add('active');
        } else if (t.textContent.includes('Sign Up') && tab === 'signup') {
            t.classList.add('active');
        }
    });
    
    document.getElementById(`${tab}-form`).classList.add('active');
    
    // Auto-populate email if provided
    if (email && tab === 'login') {
        document.getElementById('login-email').value = email;
        document.getElementById('login-password').focus();
    }
    
    hideMessage();
}

function showMessage(text, type = 'success') {
    const messageEl = document.getElementById('message');
    messageEl.textContent = text;
    messageEl.className = `message ${type} show`;
}

function hideMessage() {
    document.getElementById('message').classList.remove('show');
}

async function handleSignup(event) {
    event.preventDefault();
    const btn = document.getElementById('signup-btn');
    
    const name = document.getElementById('signup-name').value;
    const email = document.getElementById('signup-email').value;
    const password = document.getElementById('signup-password').value;
    const confirm = document.getElementById('signup-confirm').value;

    if (password !== confirm) {
        showMessage('Passwords do not match', 'error');
        return;
    }

    btn.disabled = true;
    btn.innerHTML = 'Creating Account<span class="loading"></span>';

    try {
        const response = await fetch(`${API_BASE}/sign-up/email`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password })
        });

        const data = await response.json();

        if (response.ok) {
            showMessage('Account created! Switching to sign in...', 'success');
            
            // Clear signup form
            document.getElementById('signup-name').value = '';
            document.getElementById('signup-email').value = '';
            document.getElementById('signup-password').value = '';
            document.getElementById('signup-confirm').value = '';
            
            setTimeout(() => {
                switchTab('login', email);
                showMessage('Please enter your password to sign in', 'success');
            }, 1500);
        } else {
            showMessage(data.message || 'Signup failed', 'error');
        }
    } catch (error) {
        showMessage('Network error. Please try again.', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Create Account';
    }
}

async function handleLogin(event) {
    event.preventDefault();
    const btn = document.getElementById('login-btn');
    
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    btn.disabled = true;
    btn.innerHTML = 'Signing In<span class="loading"></span>';

    try {
        const response = await fetch(`${API_BASE}/sign-in/email`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (response.ok) {
            showMessage('Login successful!', 'success');
            setTimeout(() => {
                showUserInfo(data.user);
            }, 1000);
        } else {
            showMessage(data.message || 'Login failed', 'error');
        }
    } catch (error) {
        showMessage('Network error. Please try again.', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Sign In';
    }
}

async function handleLogout() {
    try {
        await fetch(`${API_BASE}/sign-out`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });
        
        showMessage('Logged out successfully', 'success');
        document.getElementById('user-info').classList.remove('show');
        document.getElementById('auth-forms').style.display = 'block';
        
        document.querySelectorAll('input').forEach(input => input.value = '');
    } catch (error) {
        showMessage('Logout failed', 'error');
    }
}

function showUserInfo(user) {
    document.getElementById('auth-forms').style.display = 'none';
    document.getElementById('user-info').classList.add('show');
    
    // Set user name if available
    const nameEl = document.getElementById('user-name');
    if (user.name) {
        nameEl.textContent = user.name;
        nameEl.style.display = 'block';
    } else {
        nameEl.style.display = 'none';
    }
    
    document.getElementById('user-email').textContent = user.email;
    document.getElementById('user-avatar').textContent = user.name ? user.name.charAt(0).toUpperCase() : user.email.charAt(0).toUpperCase();
    hideMessage();
}

async function checkSession() {
    try {
        const response = await fetch(`${API_BASE}/get-session`, {
            credentials: 'include'
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.user) {
                showUserInfo(data.user);
            }
        }
    } catch (error) {
        console.log('No active session');
    }
}

checkSession();

// Made with Bob
