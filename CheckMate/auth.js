// Tab switching
const tabs = document.querySelectorAll('.auth-tab');
const loginForm = document.getElementById('login-form');
const signupForm = document.getElementById('signup-form');

tabs.forEach(tab => {
  tab.addEventListener('click', () => {
    const tabName = tab.dataset.tab;
    
    // Update active tab
    tabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    
    // Show/hide forms
    if (tabName === 'login') {
      loginForm.classList.remove('hide');
      signupForm.classList.add('hide');
    } else {
      loginForm.classList.add('hide');
      signupForm.classList.remove('hide');
    }
  });
});

// Login form handler
document.getElementById('login-form-element').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;
  const errorEl = document.getElementById('login-error');
  const successEl = document.getElementById('login-success');
  const loginBtn = document.getElementById('login-btn');
  
  // Clear messages
  errorEl.classList.remove('show');
  successEl.classList.remove('show');
  
  // Validate
  if (!email || !password) {
    errorEl.textContent = 'Please fill in all fields';
    errorEl.classList.add('show');
    return;
  }
  
  // Disable button
  loginBtn.disabled = true;
  loginBtn.textContent = 'Logging in...';
  
  try {
    // Call the real API
    const response = await window.API.Auth.login({ email, password });
    const user = {
      email: response.user.email,
      name: response.user.name,
      token: response.access_token
    };
    
    // Save to storage
    chrome.storage.local.set({
      isAuthenticated: true,
      user: user
    }, () => {
      successEl.textContent = 'Login successful! Redirecting...';
      successEl.classList.add('show');
      
      // Redirect to options page
      setTimeout(() => {
        window.location.href = 'options.html';
      }, 1000);
    });
    
  } catch (error) {
    console.error('Login error:', error);
    errorEl.textContent = error.message || 'Login failed. Please try again.';
    errorEl.classList.add('show');
    loginBtn.disabled = false;
    loginBtn.textContent = 'Login';
  }
});

// Signup form handler
document.getElementById('signup-form-element').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const name = document.getElementById('signup-name').value;
  const email = document.getElementById('signup-email').value;
  const password = document.getElementById('signup-password').value;
  const confirmPassword = document.getElementById('signup-confirm-password').value;
  const errorEl = document.getElementById('signup-error');
  const successEl = document.getElementById('signup-success');
  const signupBtn = document.getElementById('signup-btn');
  
  // Clear messages
  errorEl.classList.remove('show');
  successEl.classList.remove('show');
  
  // Validate
  if (!name || !email || !password || !confirmPassword) {
    errorEl.textContent = 'Please fill in all fields';
    errorEl.classList.add('show');
    return;
  }
  
  if (password !== confirmPassword) {
    errorEl.textContent = 'Passwords do not match';
    errorEl.classList.add('show');
    return;
  }
  
  if (password.length < 8) {
    errorEl.textContent = 'Password must be at least 8 characters';
    errorEl.classList.add('show');
    return;
  }
  
  // Validate password strength (must match backend requirements)
  if (!/[A-Z]/.test(password)) {
    errorEl.textContent = 'Password must contain at least one uppercase letter';
    errorEl.classList.add('show');
    return;
  }
  
  if (!/[a-z]/.test(password)) {
    errorEl.textContent = 'Password must contain at least one lowercase letter';
    errorEl.classList.add('show');
    return;
  }
  
  if (!/[0-9]/.test(password)) {
    errorEl.textContent = 'Password must contain at least one number';
    errorEl.classList.add('show');
    return;
  }
  
  // Disable button
  signupBtn.disabled = true;
  signupBtn.textContent = 'Creating account...';
  
  try {
    // Call the real API
    const response = await window.API.Auth.register({ name, email, password });
    const user = {
      email: response.user.email,
      name: response.user.name,
      token: response.access_token
    };
    
    // Save to storage
    chrome.storage.local.set({
      isAuthenticated: true,
      user: user
    }, () => {
      successEl.textContent = 'Account created! Redirecting...';
      successEl.classList.add('show');
      
      // Redirect to options page
      setTimeout(() => {
        window.location.href = 'options.html';
      }, 1000);
    });
    
  } catch (error) {
    console.error('Signup error:', error);
    // Parse validation errors from backend
    let errorMessage = error.message || 'Signup failed. Please try again.';
    
    // Check if it's a validation error with detail array
    if (error.message && error.message.includes('validation')) {
      errorMessage = 'Please check your input and try again.';
    }
    
    errorEl.textContent = errorMessage;
    errorEl.classList.add('show');
    signupBtn.disabled = false;
    signupBtn.textContent = 'Create Account';
  }
});

// Google login/signup
document.getElementById('google-login').addEventListener('click', handleGoogleAuth);
document.getElementById('google-signup').addEventListener('click', handleGoogleAuth);

async function handleGoogleAuth() {
  try {
    // In a real extension, you'd use chrome.identity.getAuthToken
    // For demo purposes, simulate Google auth
    const user = {
      email: 'demo@google.com',
      name: 'Demo User',
      token: 'google_token_' + Date.now(),
      provider: 'google'
    };
    
    chrome.storage.local.set({
      isAuthenticated: true,
      user: user
    }, () => {
      window.location.href = 'options.html';
    });
    
  } catch (error) {
    console.error('Google auth failed:', error);
  }
}

// Forgot password
document.getElementById('forgot-password-link').addEventListener('click', (e) => {
  e.preventDefault();
  const email = prompt('Enter your email address:');
  if (email) {
    alert('Password reset link sent to ' + email);
  }
});

// Check if already authenticated
chrome.storage.local.get(['isAuthenticated'], (result) => {
  if (result.isAuthenticated) {
    // Already logged in, redirect to options
    window.location.href = 'options.html';
  }
});
