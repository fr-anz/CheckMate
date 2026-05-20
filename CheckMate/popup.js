// Check authentication first
chrome.storage.local.get(['isAuthenticated', 'user'], (result) => {
  if (!result.isAuthenticated) {
    // Not authenticated, show auth prompt
    showAuthPrompt();
    return;
  }
  
  // User is authenticated, show normal UI
  displayUserInfo(result.user);
});

function showAuthPrompt() {
  document.body.innerHTML = `
    <div class="popup-header">
      <img src="icons/logo.png" alt="CheckMate Logo" class="logo">
      <div class="header-text">
        <h3>CheckMate</h3>
        <div class="tagline">Outsmarting fake news, one move at a time.</div>
      </div>
    </div>
    
    <div class="popup-content" style="text-align: center; padding: 40px 30px;">
      <p style="margin-bottom: 20px; color: #666; font-size: 15px;">Please login to use CheckMate</p>
      <button id="login-btn" style="
        width: 100%;
        padding: 14px;
        background: linear-gradient(135deg, #50a8b9 0%, #1F7A8C 100%);
        color: white;
        border: none;
        border-radius: 10px;
        font-size: 15px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        box-shadow: 0 4px 12px rgba(80, 168, 185, 0.3);
      ">🔐 Login / Sign Up</button>
    </div>
  `;
  
  const btn = document.getElementById('login-btn');
  btn.addEventListener('mouseenter', () => {
    btn.style.transform = 'translateY(-2px)';
    btn.style.boxShadow = '0 6px 20px rgba(80, 168, 185, 0.4)';
  });
  btn.addEventListener('mouseleave', () => {
    btn.style.transform = 'translateY(0)';
    btn.style.boxShadow = '0 4px 12px rgba(80, 168, 185, 0.3)';
  });
  btn.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('auth.html') });
  });
}

function displayUserInfo(user) {
  if (user && user.email) {
    const userInfoEl = document.getElementById('user-info');
    if (userInfoEl) {
      userInfoEl.innerHTML = `
        <div class="user-card">
          <strong>👤 ${user.name || user.email}</strong>
          <button id="logout-btn" class="logout-btn">Logout</button>
        </div>
      `;
      
      document.getElementById('logout-btn').addEventListener('click', () => {
        chrome.storage.local.remove(['isAuthenticated', 'user'], () => {
          location.reload();
        });
      });
    }
  }
}

// Initialize check button (only if authenticated)
function initializeCheckButton() {
  const checkBtn = document.getElementById('check');
  if (!checkBtn) return;
  
  checkBtn.addEventListener('click', async () => {
    const input = document.getElementById('input').value.trim();
    const resultEl = document.getElementById('result');
    resultEl.textContent = '';
    if (!input) {
      resultEl.textContent = 'Please paste text or a URL to check.';
      return;
    }
    
    // Show loading state
    resultEl.innerHTML = '<div style="text-align: center; padding: 20px;">🔄 Analyzing with AI...</div>';
    
    try {
      // Call the real API
      const response = await window.API.FactCheck.verify({
        content_text: input,
        language: 'en'
      });
      
      // Transform API response to match UI format
      const formattedResult = {
        input: input,
        verdict: response.overall_verdict || 'UNVERIFIED',
        confidence: response.credibility_score || 0,
        explanation: response.analysis?.summary_en || response.confidence_explanation || 'No explanation available',
        references: response.sources?.map(s => s.url) || [],
        sources: response.sources || [],
        from_cache: response.from_cache || false,
        from_database: response.from_database || false,
        key_findings: response.analysis?.key_findings || []
      };
      
      renderResult(formattedResult, resultEl);
      // Save to history
      await saveToHistory(formattedResult);
    } catch (err) {
      console.error('Fact-check error:', err);
      resultEl.innerHTML = `
        <div style="padding: 20px; text-align: center; color: #d32f2f;">
          <div style="font-size: 24px; margin-bottom: 10px;">❌</div>
          <div style="font-weight: bold; margin-bottom: 5px;">Error</div>
          <div style="font-size: 14px;">${err.message}</div>
          <div style="font-size: 12px; margin-top: 10px; opacity: 0.7;">
            ${err.message.includes('authenticated') ? 'Please make sure you are logged in.' : 'Please check if the backend server is running.'}
          </div>
        </div>
      `;
    }
  });
}

// Initialize tabs
function initializeTabs() {
  const tabs = document.querySelectorAll('.tab');
  const tabContents = document.querySelectorAll('.tab-content');
  
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const tabName = tab.dataset.tab;
      
      // Update active tab
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      
      // Update active content
      tabContents.forEach(content => {
        content.classList.remove('active');
      });
      
      const activeContent = document.getElementById(`${tabName}-tab`);
      if (activeContent) {
        activeContent.classList.add('active');
      }
      
      // Load history when history tab is clicked
      if (tabName === 'history') {
        loadHistory();
      }
    });
  });
}

// Save fact-check result to history
async function saveToHistory(result) {
  const historyItem = {
    id: Date.now().toString(),
    content: result.input,
    verdict: result.verdict,
    confidence: result.confidence,
    explanation: result.explanation,
    references: result.references,
    timestamp: new Date().toISOString(),
  };
  
  // Get existing history
  const storage = await chrome.storage.local.get(['history']);
  const history = storage.history || [];
  
  // Add new item at the beginning
  history.unshift(historyItem);
  
  // Keep only last 50 items
  const trimmedHistory = history.slice(0, 50);
  
  // Save back to storage
  await chrome.storage.local.set({ history: trimmedHistory });
}

// Load and display history
async function loadHistory() {
  const historyListEl = document.getElementById('history-list');
  if (!historyListEl) return;
  
  const storage = await chrome.storage.local.get(['history']);
  const history = storage.history || [];
  
  if (history.length === 0) {
    historyListEl.innerHTML = `
      <div class="empty-history">
        <div class="empty-history-icon">📭</div>
        <div>No fact-check history yet</div>
      </div>
    `;
    return;
  }
  
  historyListEl.innerHTML = history.map(item => {
    const date = new Date(item.timestamp);
    const timeAgo = getTimeAgo(date);
    
    return `
      <div class="history-item" data-id="${item.id}">
        <div class="history-item-verdict">${item.verdict} (${Math.round(item.confidence * 100)}%)</div>
        <div class="history-item-content">${item.content}</div>
        <div class="history-item-time">${timeAgo}</div>
      </div>
    `;
  }).join('');
  
  // Add click handlers to history items
  document.querySelectorAll('.history-item').forEach(item => {
    item.addEventListener('click', () => {
      const id = item.dataset.id;
      const historyItem = history.find(h => h.id === id);
      if (historyItem) {
        showHistoryDetail(historyItem);
      }
    });
  });
}

// Show history item detail
function showHistoryDetail(item) {
  const resultEl = document.getElementById('result');
  const inputEl = document.getElementById('input');
  
  // Switch to check tab
  document.querySelector('.tab[data-tab="check"]').click();
  
  // Populate input and result
  inputEl.value = item.content;
  renderResult(item, resultEl);
}

// Helper function to get time ago string
function getTimeAgo(date) {
  const seconds = Math.floor((new Date() - date) / 1000);
  
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  
  return date.toLocaleDateString();
}

// Call this after auth check
chrome.storage.local.get(['isAuthenticated'], (result) => {
  if (result.isAuthenticated) {
    initializeCheckButton();
    initializeTabs();
    loadHistory();
  }
});

function renderResult(res, container) {
  container.innerHTML = '';
  
  // Verdict section with color coding
  const verdict = document.createElement('div');
  verdict.style.fontWeight = '700';
  verdict.style.fontSize = '18px';
  verdict.style.marginBottom = '10px';
  
  // Color code based on verdict
  const verdictColors = {
    'VERIFIED': '#4caf50',
    'MOSTLY_VERIFIED': '#8bc34a',
    'PARTIALLY_VERIFIED': '#ff9800',
    'MOSTLY_FALSE': '#ff5722',
    'FALSE': '#f44336',
    'UNVERIFIED': '#9e9e9e'
  };
  verdict.style.color = verdictColors[res.verdict] || '#1F7A8C';
  verdict.textContent = `Verdict: ${res.verdict.replace(/_/g, ' ')}`;
  container.appendChild(verdict);

  // Credibility Score with visual indicator
  const scoreContainer = document.createElement('div');
  scoreContainer.style.marginBottom = '16px';
  
  const scoreLabel = document.createElement('div');
  scoreLabel.style.fontSize = '14px';
  scoreLabel.style.fontWeight = '600';
  scoreLabel.style.marginBottom = '6px';
  scoreLabel.textContent = `Credibility Score: ${res.confidence.toFixed(2)}/100`;
  scoreContainer.appendChild(scoreLabel);
  
  // Progress bar
  const progressBar = document.createElement('div');
  progressBar.style.width = '100%';
  progressBar.style.height = '8px';
  progressBar.style.background = '#e0e0e0';
  progressBar.style.borderRadius = '4px';
  progressBar.style.overflow = 'hidden';
  
  const progressFill = document.createElement('div');
  progressFill.style.width = `${res.confidence}%`;
  progressFill.style.height = '100%';
  progressFill.style.background = res.confidence >= 70 ? '#4caf50' : res.confidence >= 50 ? '#ff9800' : '#f44336';
  progressFill.style.transition = 'width 0.3s ease';
  progressBar.appendChild(progressFill);
  scoreContainer.appendChild(progressBar);
  container.appendChild(scoreContainer);

  // Explanation section
  if (res.explanation) {
    const ex = document.createElement('div');
    ex.style.marginTop = '12px';
    ex.style.marginBottom = '12px';
    ex.style.padding = '12px';
    ex.style.background = '#f9f9f9';
    ex.style.borderLeft = '3px solid #50a8b9';
    ex.style.borderRadius = '4px';
    ex.style.fontSize = '13px';
    ex.style.lineHeight = '1.5';
    ex.style.color = '#444';
    ex.textContent = res.explanation;
    container.appendChild(ex);
  }

  // Sources/References section
  if (res.sources && res.sources.length) {
    const refHeader = document.createElement('div');
    refHeader.style.marginTop = '16px';
    refHeader.style.marginBottom = '8px';
    refHeader.style.fontWeight = '600';
    refHeader.style.fontSize = '13px';
    refHeader.style.color = '#666';
    refHeader.style.textTransform = 'uppercase';
    refHeader.style.letterSpacing = '0.5px';
    refHeader.textContent = '📚 Sources';
    container.appendChild(refHeader);
    
    const ul = document.createElement('ul');
    ul.style.margin = '0';
    ul.style.padding = '0';
    ul.style.listStyle = 'none';
    
    res.sources.forEach((source, index) => {
      const li = document.createElement('li');
      li.style.padding = '10px 12px';
      li.style.marginBottom = '8px';
      li.style.background = '#f5f7fa';
      li.style.borderLeft = '3px solid #50a8b9';
      li.style.borderRadius = '4px';
      li.style.fontSize = '12px';
      li.style.lineHeight = '1.4';
      
      const title = document.createElement('div');
      title.style.fontWeight = '600';
      title.style.marginBottom = '4px';
      title.style.color = '#333';
      title.textContent = source.title || `Source ${index + 1}`;
      li.appendChild(title);
      
      if (source.snippet) {
        const snippet = document.createElement('div');
        snippet.style.fontSize = '11px';
        snippet.style.color = '#666';
        snippet.style.marginBottom = '6px';
        snippet.textContent = source.snippet;
        li.appendChild(snippet);
      }
      
      if (source.url) {
        const link = document.createElement('a');
        link.href = source.url;
        link.target = '_blank';
        link.style.color = '#1F7A8C';
        link.style.textDecoration = 'none';
        link.style.fontSize = '11px';
        link.innerHTML = `🔗 ${source.url}`;
        li.appendChild(link);
      }
      
      ul.appendChild(li);
    });
    container.appendChild(ul);
  } else if (res.references && res.references.length) {
    // Fallback for old format
    const refHeader = document.createElement('div');
    refHeader.style.marginTop = '16px';
    refHeader.style.marginBottom = '8px';
    refHeader.style.fontWeight = '600';
    refHeader.style.fontSize = '13px';
    refHeader.style.color = '#666';
    refHeader.textContent = '📚 References';
    container.appendChild(refHeader);
    
    const ul = document.createElement('ul');
    ul.style.margin = '0';
    ul.style.padding = '0';
    ul.style.listStyle = 'none';
    
    res.references.forEach((r, index) => {
      const li = document.createElement('li');
      li.style.padding = '8px 12px';
      li.style.marginBottom = '6px';
      li.style.background = '#f5f7fa';
      li.style.borderLeft = '3px solid #50a8b9';
      li.style.borderRadius = '4px';
      li.style.fontSize = '12px';
      li.style.lineHeight = '1.4';
      li.style.color = '#555';
      
      if (r.includes('http://') || r.includes('https://')) {
        li.innerHTML = `<strong>${index + 1}.</strong> <a href="${r}" target="_blank" style="color: #1F7A8C; text-decoration: none;">${r}</a>`;
      } else {
        li.innerHTML = `<strong>${index + 1}.</strong> ${r}`;
      }
      
      ul.appendChild(li);
    });
    container.appendChild(ul);
  }
  
  // Cache indicator
  if (res.from_cache || res.from_database) {
    const cacheIndicator = document.createElement('div');
    cacheIndicator.style.marginTop = '12px';
    cacheIndicator.style.padding = '8px 12px';
    cacheIndicator.style.background = '#e3f2fd';
    cacheIndicator.style.borderLeft = '3px solid #2196f3';
    cacheIndicator.style.borderRadius = '4px';
    cacheIndicator.style.fontSize = '12px';
    cacheIndicator.style.color = '#1976d2';
    cacheIndicator.innerHTML = `⚡ ${res.from_database ? 'Database cache' : 'Memory cache'} - Retrieved instantly`;
    container.appendChild(cacheIndicator);
  }
  
  // Key findings
  if (res.key_findings && res.key_findings.length > 0) {
    const findingsHeader = document.createElement('div');
    findingsHeader.style.marginTop = '16px';
    findingsHeader.style.marginBottom = '8px';
    findingsHeader.style.fontWeight = '600';
    findingsHeader.style.fontSize = '13px';
    findingsHeader.style.color = '#666';
    findingsHeader.textContent = '🔍 Key Findings';
    container.appendChild(findingsHeader);
    
    const findingsList = document.createElement('ul');
    findingsList.style.margin = '0';
    findingsList.style.paddingLeft = '20px';
    res.key_findings.forEach(finding => {
      const li = document.createElement('li');
      li.style.marginBottom = '6px';
      li.style.fontSize = '13px';
      li.style.lineHeight = '1.5';
      li.style.color = '#555';
      li.textContent = finding;
      findingsList.appendChild(li);
    });
    container.appendChild(findingsList);
  }
}