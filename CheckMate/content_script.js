console.log('✅ CheckMate content_script.js is loading...');

// Create Check button
function createButton(text) {
  const btn = document.createElement('button');
  btn.textContent = text;
  // Button position
  btn.style.position = 'absolute';
  btn.style.top = '15px';
  btn.style.right = '-60px';
  // Button style - modern gradient theme
  btn.style.padding = '8px 16px';
  btn.style.fontSize = '13px';
  btn.style.fontWeight = '600';
  btn.style.cursor = 'pointer';
  btn.style.background = 'linear-gradient(135deg, #50a8b9  0%, #1F7A8C  100%)';
  btn.style.color = 'white';
  btn.style.border = 'none';
  btn.style.borderRadius = '8px';
  btn.style.zIndex = '10';
  btn.style.transition = 'all 0.3s ease';
  btn.style.boxShadow = '0 2px 8px rgba(102, 126, 234, 0.3)';
  btn.style.fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';
  btn.className = 'checkmate-button';
  btn.dataset.checkmate = '1';
  
  // Hover effect - lift and glow
  btn.onmouseenter = () => {
    btn.style.transform = 'translateY(-2px)';
    btn.style.boxShadow = '0 4px 12px rgba(102, 126, 234, 0.5)';
  };
  btn.onmouseleave = () => {
    btn.style.transform = 'translateY(0)';
    btn.style.boxShadow = '0 2px 8px rgba(102, 126, 234, 0.3)';
  };

  // Click handler
  btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    
    // Check if user is authenticated
    const storage = await chrome.storage.local.get(['isAuthenticated']);
    if (!storage.isAuthenticated) {
      // Show login required message
      showLoginRequired();
      return;
    }
    
    // Extract caption text and embedded images from the post
    const { text: postText, images: imageUrls } = getPostDataFromElement(btn);

    // Only analyze posts that have both a non-empty caption and at least one embedded image
    if (!postText || postText.trim().length === 0 || !Array.isArray(imageUrls) || imageUrls.length === 0) {
      alert('Only posts that include a caption and an embedded image will be analyzed.');
      return;
    }

    btn.textContent = 'Analyzing...';
    btn.disabled = true;
    try {
      const res = await analyzeWithAPI({ content_text: postText, content_type: 'post', image_urls: imageUrls, language: 'en' });
      showResultPanel(btn, res);
    } catch (error) {
      console.error('CheckMate error:', error);
      // Make sure we show a readable message
      const msg = error && error.message ? error.message : (typeof error === 'string' ? error : JSON.stringify(error));
      alert('Error analyzing content: ' + msg);
    } finally {
      btn.textContent = 'Check';
      btn.disabled = false;
    }
  });
  return btn;
}

// Extract post text AND images for Facebook posts
async function getPostContentFromElement(el) {
  let node = el.parentElement;
  let postText = '';
  let imageUrls = [];
  
  // Find the post container (traverse up to 5 levels)
  for (let i = 0; i < 5 && node; i++, node = node.parentElement) {
    if (node && node.innerText && node.innerText.length > 20) {
      postText = node.innerText.slice(0, 1000);
      
      // Find images within this post container
      // Use data-visualcompletion="media-vc-image" for actual post images
      const images = node.querySelectorAll('img[data-visualcompletion="media-vc-image"]');
      
      console.log(`CheckMate: Found ${images.length} post images`);
      
      // Filter and collect valid image URLs
      for (const img of images) {
        try {
          // Skip if image is too small (likely icons/placeholders)
          if (img.naturalWidth < 100 || img.naturalHeight < 100) {
            console.log(`CheckMate: Skipping small image: ${img.naturalWidth}x${img.naturalHeight}`);
            continue;
          }
          
          // Skip static Facebook resources (icons, buttons, etc.)
          if (img.src.includes('static.xx.fbcdn.net')) {
            console.log(`CheckMate: Skipping static resource: ${img.src}`);
            continue;
          }
          
          // Only include actual post images from fbcdn.net
          if (img.src.includes('fbcdn.net')) {
            imageUrls.push(img.src);
            console.log(`CheckMate: Added image: ${img.src.substring(0, 100)}...`);
          }
        } catch (error) {
          console.error('CheckMate: Error processing image:', error);
        }
      }
      
      break;
    }
  }
  
  return {
    text: postText || el.innerText || '',
    imageUrls: imageUrls
  };
}

// Old function for non-Facebook text extraction
function getPostTextFromElement(el) {
  let node = el.parentElement;
  for (let i = 0; i < 5 && node; i++, node = node.parentElement) {
    if (node && node.innerText && node.innerText.length > 20) return node.innerText.slice(0, 1000);
  }
  return el.innerText || '';
}

// Extract post caption text and embedded image URLs from a post element
function getPostDataFromElement(el) {
  let container = el.parentElement;
  for (let i = 0; i < 6 && container; i++, container = container.parentElement) {
    // If we find a likely post container, try to extract
    if (container && container.querySelector) {
      // Caption/text: prefer elements that look like text blocks
      let text = '';
      const textCandidates = container.querySelectorAll('p, div, span');
      for (const t of textCandidates) {
        const inner = (t.innerText || '').trim();
        if (inner && inner.length > text.length) text = inner;
      }

      // Images: look for <img> tags and common data-src attributes
      const images = [];
      const imgTags = container.querySelectorAll('img');
      imgTags.forEach(img => {
        const src = img.src || img.getAttribute('data-src') || img.getAttribute('data-image');
        
        // Filter out invalid/small images
        if (!src || typeof src !== 'string' || !src.startsWith('http')) return;
        
        // Skip static Facebook resources (icons, buttons, reaction images)
        if (src.includes('static.xx.fbcdn.net') || src.includes('static.fbcdn.net')) {
          console.log(`CheckMate: Skipping static resource: ${src.substring(0, 80)}...`);
          return;
        }
        
        // Skip images that are too small (likely icons/placeholders)
        // Note: naturalWidth/Height only available after image loads, so we check if available
        if (img.complete && (img.naturalWidth < 100 || img.naturalHeight < 100)) {
          console.log(`CheckMate: Skipping small image: ${img.naturalWidth}x${img.naturalHeight}`);
          return;
        }
        
        // Only include actual content images from fbcdn.net
        if (src.includes('fbcdn.net')) {
          images.push(src);
          console.log(`CheckMate: Found valid image: ${src.substring(0, 80)}...`);
        }
      });

      // Also look for inline background-image styles
      const elemsWithBg = container.querySelectorAll('*');
      for (const eln of elemsWithBg) {
        try {
          const bg = (eln.style && eln.style.backgroundImage) || '';
          if (bg && bg.includes('url(')) {
            const match = bg.match(/url\(["']?(.*?)["']?\)/);
            if (match && match[1] && match[1].startsWith('http')) {
              const bgSrc = match[1];
              // Apply same filters as regular images
              if (!bgSrc.includes('static.xx.fbcdn.net') && bgSrc.includes('fbcdn.net')) {
                images.push(bgSrc);
              }
            }
          }
        } catch (e) {}
      }

      // Deduplicate images
      const uniqImages = Array.from(new Set(images));
      console.log(`CheckMate: Total valid images found: ${uniqImages.length}`);

      return { text: text || getPostTextFromElement(el), images: uniqImages };
    }
  }
  return { text: getPostTextFromElement(el), images: [] };
}

// Show login required message
function showLoginRequired() {
  // Remove existing overlay
  const existingOverlay = document.querySelector('.checkmate-overlay');
  if (existingOverlay) {
    existingOverlay.remove();
  }
  
  // Create overlay
  const overlay = document.createElement('div');
  overlay.className = 'checkmate-overlay';
  overlay.style.position = 'fixed';
  overlay.style.top = '0';
  overlay.style.left = '0';
  overlay.style.width = '100%';
  overlay.style.height = '100%';
  overlay.style.background = 'rgba(0, 0, 0, 0.6)';
  overlay.style.zIndex = '9999998';
  overlay.style.display = 'flex';
  overlay.style.alignItems = 'center';
  overlay.style.justifyContent = 'center';
  overlay.style.backdropFilter = 'blur(4px)';
  overlay.style.animation = 'fadeIn 0.3s ease';
  
  // Create modal panel
  const panel = document.createElement('div');
  panel.className = 'checkmate-panel';
  panel.style.background = 'white';
  panel.style.borderRadius = '16px';
  panel.style.padding = '32px';
  panel.style.maxWidth = '400px';
  panel.style.width = '90%';
  panel.style.boxShadow = '0 20px 60px rgba(0, 0, 0, 0.3)';
  panel.style.position = 'relative';
  panel.style.fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';
  panel.style.animation = 'slideUp 0.3s ease';
  panel.style.textAlign = 'center';
  
  // Close button
  const closeBtn = document.createElement('button');
  closeBtn.innerHTML = '✕';
  closeBtn.style.position = 'absolute';
  closeBtn.style.top = '16px';
  closeBtn.style.right = '16px';
  closeBtn.style.background = 'none';
  closeBtn.style.border = 'none';
  closeBtn.style.fontSize = '24px';
  closeBtn.style.cursor = 'pointer';
  closeBtn.style.color = '#666';
  closeBtn.style.lineHeight = '1';
  closeBtn.style.padding = '0';
  closeBtn.style.width = '32px';
  closeBtn.style.height = '32px';
  closeBtn.style.borderRadius = '50%';
  closeBtn.style.transition = 'all 0.2s';
  closeBtn.onmouseenter = () => {
    closeBtn.style.background = '#f0f0f0';
    closeBtn.style.color = '#333';
  };
  closeBtn.onmouseleave = () => {
    closeBtn.style.background = 'none';
    closeBtn.style.color = '#666';
  };
  closeBtn.onclick = () => overlay.remove();
  panel.appendChild(closeBtn);
  
  // Icon
  const icon = document.createElement('div');
  icon.textContent = '🔒';
  icon.style.fontSize = '48px';
  icon.style.marginBottom = '16px';
  panel.appendChild(icon);
  
  // Title
  const title = document.createElement('h2');
  title.textContent = 'Login Required';
  title.style.margin = '0 0 12px 0';
  title.style.fontSize = '24px';
  title.style.fontWeight = '700';
  title.style.color = '#333';
  panel.appendChild(title);
  
  // Message
  const message = document.createElement('p');
  message.textContent = 'Please login to use CheckMate fact-checking features.';
  message.style.margin = '0 0 24px 0';
  message.style.fontSize = '14px';
  message.style.lineHeight = '1.6';
  message.style.color = '#666';
  panel.appendChild(message);
  
  // Login button
  const loginBtn = document.createElement('button');
  loginBtn.textContent = '🔐 Login / Sign Up';
  loginBtn.style.width = '100%';
  loginBtn.style.padding = '14px';
  loginBtn.style.background = 'linear-gradient(135deg, #50a8b9 0%, #1F7A8C 100%)';
  loginBtn.style.color = 'white';
  loginBtn.style.border = 'none';
  loginBtn.style.borderRadius = '10px';
  loginBtn.style.fontSize = '15px';
  loginBtn.style.fontWeight = '600';
  loginBtn.style.cursor = 'pointer';
  loginBtn.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
  loginBtn.style.boxShadow = '0 4px 12px rgba(80, 168, 185, 0.3)';
  loginBtn.onmouseenter = () => {
    loginBtn.style.transform = 'translateY(-2px)';
    loginBtn.style.boxShadow = '0 6px 20px rgba(80, 168, 185, 0.4)';
  };
  loginBtn.onmouseleave = () => {
    loginBtn.style.transform = 'translateY(0)';
    loginBtn.style.boxShadow = '0 4px 12px rgba(80, 168, 185, 0.3)';
  };
  loginBtn.onclick = () => {
    chrome.runtime.sendMessage({ action: 'openAuth' });
    overlay.remove();
  };
  panel.appendChild(loginBtn);
  
  // Add panel to overlay
  overlay.appendChild(panel);
  document.body.appendChild(overlay);
  
  // Close on backdrop click
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      overlay.remove();
    }
  });
}

// Show result overlay
function showResultPanel(btn, res) {
  // Remove existing overlay
  const existingOverlay = document.querySelector('.checkmate-overlay');
  if (existingOverlay) {
    existingOverlay.remove();
    return;
  }
  
  // Create overlay backdrop
  const overlay = document.createElement('div');
  overlay.className = 'checkmate-overlay';
  overlay.style.position = 'fixed';
  overlay.style.top = '0';
  overlay.style.left = '0';
  overlay.style.width = '100%';
  overlay.style.height = '100%';
  overlay.style.background = 'rgba(0, 0, 0, 0.6)';
  overlay.style.zIndex = '9999998';
  overlay.style.display = 'flex';
  overlay.style.alignItems = 'center';
  overlay.style.justifyContent = 'center';
  overlay.style.backdropFilter = 'blur(4px)';
  overlay.style.animation = 'fadeIn 0.3s ease';
  
  // Create modal panel
  const panel = document.createElement('div');
  panel.className = 'checkmate-panel';
  panel.style.background = 'white';
  panel.style.borderRadius = '16px';
  panel.style.padding = '24px';
  panel.style.maxWidth = '500px';
  panel.style.width = '90%';
  panel.style.maxHeight = '80vh';
  panel.style.overflowY = 'auto';
  panel.style.boxShadow = '0 20px 60px rgba(0, 0, 0, 0.3)';
  panel.style.position = 'relative';
  panel.style.fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';
  panel.style.animation = 'slideUp 0.3s ease';
  
  // Close button
  const closeBtn = document.createElement('button');
  closeBtn.innerHTML = '✕';
  closeBtn.style.position = 'absolute';
  closeBtn.style.top = '16px';
  closeBtn.style.right = '16px';
  closeBtn.style.background = 'none';
  closeBtn.style.border = 'none';
  closeBtn.style.fontSize = '24px';
  closeBtn.style.cursor = 'pointer';
  closeBtn.style.color = '#666';
  closeBtn.style.lineHeight = '1';
  closeBtn.style.padding = '0';
  closeBtn.style.width = '32px';
  closeBtn.style.height = '32px';
  closeBtn.style.borderRadius = '50%';
  closeBtn.style.transition = 'all 0.2s';
  closeBtn.onmouseenter = () => {
    closeBtn.style.background = '#f0f0f0';
    closeBtn.style.color = '#333';
  };
  closeBtn.onmouseleave = () => {
    closeBtn.style.background = 'none';
    closeBtn.style.color = '#666';
  };
  closeBtn.onclick = () => overlay.remove();
  panel.appendChild(closeBtn);
  
  // Title
  const title = document.createElement('h2');
  title.textContent = 'CheckMate Analysis';
  title.style.margin = '0 0 20px 0';
  title.style.fontSize = '24px';
  title.style.fontWeight = '700';
  title.style.background = 'linear-gradient(135deg, #50a8b9 0%, #1F7A8C 100%)';
  title.style.WebkitBackgroundClip = 'text';
  title.style.WebkitTextFillColor = 'transparent';
  title.style.backgroundClip = 'text';
  panel.appendChild(title);
  
  // Verdict section
  const verdictSection = document.createElement('div');
  verdictSection.style.marginBottom = '20px';
  verdictSection.style.padding = '16px';
  verdictSection.style.background = 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)';
  verdictSection.style.borderRadius = '12px';
  
  const verdictLabel = document.createElement('div');
  verdictLabel.textContent = 'Verdict';
  verdictLabel.style.fontSize = '12px';
  verdictLabel.style.fontWeight = '600';
  verdictLabel.style.color = '#666';
  verdictLabel.style.textTransform = 'uppercase';
  verdictLabel.style.letterSpacing = '0.5px';
  verdictLabel.style.marginBottom = '8px';
  verdictSection.appendChild(verdictLabel);
  
  const verdictText = document.createElement('div');
  verdictText.textContent = res.verdict;
  verdictText.style.fontSize = '20px';
  verdictText.style.fontWeight = '700';
  verdictText.style.color = '#333';
  verdictSection.appendChild(verdictText);
  
  panel.appendChild(verdictSection);
  
  // Confidence percentage
  const confidenceSection = document.createElement('div');
  confidenceSection.style.marginBottom = '20px';
  
  const confidenceLabel = document.createElement('div');
  confidenceLabel.textContent = 'Confidence Level';
  confidenceLabel.style.fontSize = '12px';
  confidenceLabel.style.fontWeight = '600';
  confidenceLabel.style.color = '#666';
  confidenceLabel.style.textTransform = 'uppercase';
  confidenceLabel.style.letterSpacing = '0.5px';
  confidenceLabel.style.marginBottom = '8px';
  confidenceSection.appendChild(confidenceLabel);
  
  const confidenceBar = document.createElement('div');
  confidenceBar.style.width = '100%';
  confidenceBar.style.height = '32px';
  confidenceBar.style.background = '#e0e0e0';
  confidenceBar.style.borderRadius = '16px';
  confidenceBar.style.overflow = 'hidden';
  confidenceBar.style.position = 'relative';
  
  const confidenceFill = document.createElement('div');
  const percentage = Math.round(res.confidence * 100);
  confidenceFill.style.width = `${percentage}%`;
  confidenceFill.style.height = '100%';
  confidenceFill.style.background = 'linear-gradient(135deg, #50a8b9 0%, #1F7A8C 100%)';
  confidenceFill.style.transition = 'width 0.6s ease';
  confidenceFill.style.display = 'flex';
  confidenceFill.style.alignItems = 'center';
  confidenceFill.style.justifyContent = 'center';
  confidenceFill.style.color = 'white';
  confidenceFill.style.fontWeight = '700';
  confidenceFill.style.fontSize = '14px';
  confidenceFill.textContent = `${percentage}%`;
  
  confidenceBar.appendChild(confidenceFill);
  confidenceSection.appendChild(confidenceBar);
  panel.appendChild(confidenceSection);
  
  // AI Explanation section
  const explanationSection = document.createElement('div');
  explanationSection.style.marginBottom = '20px';
  
  const explanationLabel = document.createElement('div');
  explanationLabel.textContent = 'AI Analysis';
  explanationLabel.style.fontSize = '12px';
  explanationLabel.style.fontWeight = '600';
  explanationLabel.style.color = '#666';
  explanationLabel.style.textTransform = 'uppercase';
  explanationLabel.style.letterSpacing = '0.5px';
  explanationLabel.style.marginBottom = '8px';
  explanationSection.appendChild(explanationLabel);
  
  const explanationBox = document.createElement('div');
  explanationBox.textContent = res.explanation || 'No explanation available.';
  explanationBox.style.padding = '16px';
  explanationBox.style.background = '#f9f9f9';
  explanationBox.style.borderRadius = '8px';
  explanationBox.style.fontSize = '14px';
  explanationBox.style.lineHeight = '1.6';
  explanationBox.style.color = '#444';
  explanationBox.style.border = '1px solid #e0e0e0';
  explanationSection.appendChild(explanationBox);
  panel.appendChild(explanationSection);
  
  // Sources/References section
  if (res.references && res.references.length) {
    const sourcesSection = document.createElement('div');
    sourcesSection.style.marginBottom = '20px';
    
    const sourcesLabel = document.createElement('div');
    sourcesLabel.textContent = 'Sources';
    sourcesLabel.style.fontSize = '12px';
    sourcesLabel.style.fontWeight = '600';
    sourcesLabel.style.color = '#666';
    sourcesLabel.style.textTransform = 'uppercase';
    sourcesLabel.style.letterSpacing = '0.5px';
    sourcesLabel.style.marginBottom = '8px';
    sourcesSection.appendChild(sourcesLabel);
    
    // Add demo notice
    const demoNotice = document.createElement('div');
    demoNotice.textContent = '⚠️ Demo Mode: These are example sources based on keywords. In production, AI will cite sources it actually researched.';
    demoNotice.style.padding = '8px 12px';
    demoNotice.style.marginBottom = '12px';
    demoNotice.style.background = '#fff3cd';
    demoNotice.style.border = '1px solid #ffc107';
    demoNotice.style.borderRadius = '6px';
    demoNotice.style.fontSize = '11px';
    demoNotice.style.lineHeight = '1.4';
    demoNotice.style.color = '#856404';
    sourcesSection.appendChild(demoNotice);
    
    const sourcesList = document.createElement('ul');
    sourcesList.style.margin = '0';
    sourcesList.style.padding = '0 0 0 20px';
    sourcesList.style.listStyle = 'none';
    
    res.references.forEach((source, index) => {
      const sourceItem = document.createElement('li');
      sourceItem.style.padding = '8px 12px';
      sourceItem.style.marginBottom = '8px';
      sourceItem.style.background = '#f9f9f9';
      sourceItem.style.borderLeft = '3px solid #50a8b9';
      sourceItem.style.borderRadius = '4px';
      sourceItem.style.fontSize = '13px';
      sourceItem.style.color = '#555';
      sourceItem.innerHTML = `<strong>${index + 1}.</strong> ${source}`;
      sourcesList.appendChild(sourceItem);
    });
    
    sourcesSection.appendChild(sourcesList);
    panel.appendChild(sourcesSection);
  }
  
  // Add panel to overlay
  overlay.appendChild(panel);
  document.body.appendChild(overlay);
  
  // Close on backdrop click
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      overlay.remove();
    }
  });
  
  // Add CSS animations
  if (!document.getElementById('checkmate-animations')) {
    const style = document.createElement('style');
    style.id = 'checkmate-animations';
    style.textContent = `
      @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @keyframes slideUp {
        from { 
          opacity: 0;
          transform: translateY(30px);
        }
        to { 
          opacity: 1;
          transform: translateY(0);
        }
      }
    `;
    document.head.appendChild(style);
  }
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
  
  console.log('CheckMate: Saved to history:', historyItem.id);
}

// Inject buttons into posts
function attachButtons() {
  // Select post containers
  let selectors = [];
  try {
    if (location.hostname.includes('facebook.com')) {
      selectors = ['div[role="article"][aria-posinset]'];
      console.debug('CheckMate: using ultra-conservative Facebook selector');
    } else {
      selectors = ['article[role="article"]', '[data-testid="tweet"]', '[data-testid="post-container"]'];
    }
  } catch (e) {
    selectors = ['article[role="article"]'];
  }

  // Exclude these areas
  const excludeSelectors = [
    'header', 'nav', 'aside', '.sidebar', '[role="navigation"]', '.topbar', '.search', '.uiSidebar', '.story', '.pagelet_sidebar', '.right_col', '.left_col'
  ];

  selectors.forEach((sel) => {
    const nodes = document.querySelectorAll(sel);
    if (nodes.length) console.debug('CheckMate: selector', sel, 'matched', nodes.length);
    nodes.forEach((c) => {
      try {
        if (!c || !(c.querySelector || c.appendChild)) return;
        if (c.dataset.checkmateAttached || c.querySelector('.checkmate-button')) return;
        if (isInsideExcluded(c, excludeSelectors)) return;
        if (!isLikelyPost(c)) return;

        // Make container relative for absolute positioning
        const computedPosition = window.getComputedStyle(c).position;
        if (computedPosition === 'static') {
          c.style.position = 'relative';
        }

        // Insert button
        const btn = createButton('Check');
        c.insertBefore(btn, c.firstChild);
        c.dataset.checkmateAttached = '1';
      } catch (e) {}
    });
  });
}

function isInsideExcluded(el, excludeSelectors) {
  try {
    for (const s of excludeSelectors) {
      if (el.closest && el.closest(s)) return true;
    }
  } catch (e) {}
  return false;
}

// Check if element is a real post
function isLikelyPost(el) {
  if (!el) return false;
  const tag = (el.tagName || '').toLowerCase();
  if (tag === 'body' || tag === 'html' || tag === 'header' || tag === 'footer' || tag === 'main') return false;
  const style = window.getComputedStyle(el);
  if (style && (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0')) return false;
  
  // Check for post signals
  let signals = 0;
  if (el.querySelector('time, [aria-label*="hour"], [aria-label*="min"], a[href*="posts/"], a[href*="photo"]')) signals++;
  if (el.getAttribute('role') === 'article' || el.querySelector('[data-testid], [data-pagelet]')) signals++;
  if (el.querySelector('a[href*="/user/"], a[href*="/profile"], a[aria-label*="profile"], img[alt*="profile"]')) signals++;
  if (el.querySelector('[aria-label*="Like"], [aria-label*="Comment"], [aria-label*="Share"], [role="group"]')) signals++;
  if (signals < 2) return false;
  
  const text = (el.innerText || '').trim();
  if (!text || text.length < 10) return false;
  
  const rect = el.getBoundingClientRect();
  if (rect && (rect.width < 60 || rect.height < 20)) return false;
  
  return true;
}

// Runtime controls
window.CheckMateEnabled = window.CheckMateEnabled ?? true;
let _cmInterval = null;

function startInjection() {
  if (_cmInterval) return;
  try { attachButtons(); } catch (e) {}
  _cmInterval = new MutationObserver(() => {
    try { attachButtons(); } catch (e) {}
  });
  _cmInterval.observe(document.body, { childList: true, subtree: true });
  console.debug('CheckMate: injection started (MutationObserver mode)');
}

function stopInjection() {
  if (_cmInterval) { _cmInterval.disconnect(); _cmInterval = null; }
  console.debug('CheckMate: injection stopped');
}

function cleanupInjected() {
  const els = Array.from(document.querySelectorAll('.checkmate-button, .checkmate-insert, [data-checkmate], [data-checkmate-wrapper], [data-checkmate-attached]'));
  els.forEach(el => el.remove());
  return els.length;
}

// Expose functions
window.CheckMateStart = startInjection;
window.CheckMateStop = stopInjection;
window.CheckMateCleanup = cleanupInjected;
window.CheckMateToggle = function() {
  window.CheckMateEnabled = !window.CheckMateEnabled;
  if (window.CheckMateEnabled) startInjection(); else stopInjection();
  return window.CheckMateEnabled;
};

console.log('✅ CheckMate functions registered:', {
  CheckMateStart: typeof window.CheckMateStart,
  CheckMateStop: typeof window.CheckMateStop,
  CheckMateEnabled: window.CheckMateEnabled
});

if (window.CheckMateEnabled) startInjection(); else console.debug('CheckMate: injection disabled');

// Real API call for fact-checking
async function analyzeWithAPI(input) {
  try {
    // Get user token
    const storage = await chrome.storage.local.get(['user']);
    const token = storage.user?.token;
    
    if (!token) {
      throw new Error('Not authenticated. Please login first.');
    }
    
    // Support two input shapes: string (legacy) or object { content_text, content_type, image_urls, language }
    let requestBody = {};
    if (typeof input === 'string') {
      requestBody = { content: input, content_type: 'text', language: 'en' };
    } else if (typeof input === 'object' && input !== null) {
      requestBody = {
        content: input.content_text || input.content || '',
        content_type: input.content_type || 'text',
        language: input.language || 'en',
        image_urls: Array.isArray(input.image_urls) && input.image_urls.length ? input.image_urls : undefined
      };
    } else {
      throw new Error('Invalid input to analyzeWithAPI');
    }

    console.log('CheckMate: Sending request:', requestBody);

    const response = await fetch('http://localhost:8000/api/v1/fact-check/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(requestBody)
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail?.message || error.detail || 'API request failed');
    }
    
    const data = await response.json();
    console.log('CheckMate: Received response:', data);
    
    // Transform API response to match UI format
    return {
      input: typeof input === 'string' ? input : input.content,
      verdict: data.overall_verdict || data.analysis?.verification_status || 'UNVERIFIED',
      confidence: data.credibility_score || 0,
      explanation: data.analysis?.summary_en || data.confidence_explanation || 'No explanation available',
      references: data.sources?.map(s => s.url) || [],
      sources: data.sources || [],
      from_cache: data.from_cache || false,
      from_database: data.from_database || false,
      detailed_breakdown: data.detailed_breakdown || null
    };
  } catch (error) {
    console.error('API Error:', error);
    throw error;
  }
}

// Selector inspector tool (Ctrl+Shift+Y)
(() => {
  let inspectorOn = false;
  let lastEl = null;
  let outlineStyle = null;
  let hint = null;

  function makeHint() {
    hint = document.createElement('div');
    hint.style.position = 'fixed';
    hint.style.right = '12px';
    hint.style.bottom = '12px';
    hint.style.padding = '8px 10px';
    hint.style.background = 'rgba(0,0,0,0.75)';
    hint.style.color = '#fff';
    hint.style.fontSize = '13px';
    hint.style.zIndex = 2147483647;
    hint.style.borderRadius = '6px';
    hint.textContent = 'Selector inspector: hover and click element to copy selector. Esc to exit.';
    document.body.appendChild(hint);
  }

  function computeSelector(el) {
    if (!el) return '';
    if (el.id) return `#${el.id}`;
    const attrs = ['data-testid', 'data-pagelet', 'role', 'aria-label', 'data-id'];
    for (const a of attrs) {
      if (el.hasAttribute && el.hasAttribute(a)) {
        const val = el.getAttribute(a);
        if (a === 'role') {
          return `${el.tagName.toLowerCase()}[role="${val}"]`;
        }
        return `${el.tagName.toLowerCase()}[${a}="${val}"]`;
      }
    }
    if (el.classList && el.classList.length) {
      const cls = Array.from(el.classList).filter(Boolean).slice(0, 2).join('.');
      if (cls) return `${el.tagName.toLowerCase()}.${cls}`;
    }
    return el.tagName.toLowerCase();
  }

  function onMouseMove(e) {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || el === lastEl) return;
    if (lastEl) lastEl.style.outline = outlineStyle || '';
    lastEl = el;
    outlineStyle = el.style.outline;
    el.style.outline = '3px solid rgba(255,165,0,0.9)';
  }

  function onClick(e) {
    e.preventDefault();
    e.stopPropagation();
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const selector = computeSelector(el);
    console.log('CheckMate selector inspector ->', selector, el);
    try {
      navigator.clipboard.writeText(selector).then(() => {
        hint.textContent = `Copied selector: ${selector}`;
        setTimeout(() => (hint.textContent = 'Selector inspector: hover and click element to copy selector. Esc to exit.'), 2500);
      });
    } catch (err) {
      hint.textContent = `Selector: ${selector} (copy failed)`;
    }
  }

  function onKey(e) {
    if (e.ctrlKey && e.shiftKey && (e.key === 'Y' || e.key === 'y')) {
      e.preventDefault();
      inspectorOn = !inspectorOn;
      if (inspectorOn) {
        makeHint();
        document.addEventListener('mousemove', onMouseMove, true);
        document.addEventListener('click', onClick, true);
        document.addEventListener('keydown', onKey, true);
      } else {
        if (hint && hint.parentElement) hint.parentElement.removeChild(hint);
        document.removeEventListener('mousemove', onMouseMove, true);
        document.removeEventListener('click', onClick, true);
        document.removeEventListener('keydown', onKey, true);
        if (lastEl) lastEl.style.outline = outlineStyle || '';
        lastEl = null;
      }
    } else if (e.key === 'Escape' && inspectorOn) {
      inspectorOn = false;
      if (hint && hint.parentElement) hint.parentElement.removeChild(hint);
      document.removeEventListener('mousemove', onMouseMove, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey, true);
      if (lastEl) lastEl.style.outline = outlineStyle || '';
      lastEl = null;
    }
  }

  document.addEventListener('keydown', onKey, true);
})();