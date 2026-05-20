// Check authentication first
chrome.storage.local.get(['isAuthenticated', 'user'], (result) => {
  if (!result.isAuthenticated) {
    // Not authenticated, redirect to auth page
    window.location.href = 'auth.html';
    return;
  }
  
  // User is authenticated, display user info
  displayUserInfo(result.user);
});

function displayUserInfo(user) {
  if (user && user.email) {
    const userInfoEl = document.getElementById('user-info');
    if (userInfoEl) {
      userInfoEl.innerHTML = `
        <div class="user-card">
          <strong>👤 Logged in as: ${user.name || user.email}</strong>
          <button id="logout-btn" class="logout-btn">Logout</button>
        </div>
      `;
      
      // Logout handler
      document.getElementById('logout-btn').addEventListener('click', () => {
        chrome.storage.local.remove(['isAuthenticated', 'user'], () => {
          window.location.href = 'auth.html';
        });
      });
    }
  }
}

const apiKeyInput = document.getElementById('apiKey');
const status = document.getElementById('status');
const modeSelect = document.getElementById('mode');
const apikeyLabel = document.getElementById('apikey-label');
const enableInjectionCheckbox = document.getElementById('enableInjection');

// Load saved
chrome.storage.local.get(['apiKey'], (res) => {
  if (res.apiKey) apiKeyInput.value = res.apiKey;
});
// load mode
chrome.storage.local.get(['mode'], (res) => {
  if (res.mode) modeSelect.value = res.mode;
  toggleApiKeyVisibility();
});
// load enable flag
chrome.storage.local.get(['enableInjection'], (res) => {
  enableInjectionCheckbox.checked = !!res.enableInjection;
});

modeSelect.addEventListener('change', () => {
  chrome.storage.local.set({ mode: modeSelect.value });
  toggleApiKeyVisibility();
});

function toggleApiKeyVisibility() {
  if (modeSelect.value === 'live') {
    apikeyLabel.style.display = 'block';
  } else {
    apikeyLabel.style.display = 'none';
  }
}

document.getElementById('save').addEventListener('click', () => {
  const key = apiKeyInput.value.trim();
  const enable = enableInjectionCheckbox.checked;
  chrome.storage.local.set({ apiKey: key, enableInjection: enable }, () => {
    status.textContent = '✅ Settings saved successfully!';
    status.className = 'success';
    setTimeout(() => {
      status.textContent = '';
      status.className = '';
    }, 3000);
  });
});
