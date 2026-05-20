# CheckMate AI Integration Guide

## Enabling Real AI-Powered Citations

Currently, CheckMate runs in **demo mode** with keyword-based placeholder citations. This guide shows how to integrate real AI-powered fact-checking with authentic citations.

---

## Understanding the Current Demo Mode

### What's Simulated?
- ❌ Verdict determination (keyword-based)
- ❌ Confidence scoring (hardcoded values)
- ❌ Explanations (template strings)
- ❌ **Citations/Sources (keyword-matched list)**

### Why Demo Mode?
- ✅ Privacy: No data sent off-device
- ✅ Testing: Works without backend
- ✅ Preview: Shows UI/UX design
- ✅ Development: Frontend-first approach

---

## Integrating Real AI Citations

### Step 1: Setup Your AI Backend

Your AI backend should:

1. **Accept fact-check requests**:
```json
POST /api/v1/fact-check/verify
{
  "content": "Vaccines contain microchips for tracking",
  "url": "https://example.com/post" // optional
}
```

2. **Perform actual research**:
   - Search credible databases (PubMed, Google Scholar, etc.)
   - Query official sources (WHO, CDC, NASA, etc.)
   - Cross-reference fact-checking sites
   - Analyze primary sources

3. **Generate AI response with real citations**:
```json
{
  "verdict": "False",
  "confidence": 0.95,
  "explanation": "This claim has been thoroughly debunked. Vaccines do not contain tracking microchips. All ingredients are publicly disclosed and independently verified.",
  "references": [
    "CDC Vaccine Ingredients (https://www.cdc.gov/vaccines/vac-gen/additives.htm)",
    "Johns Hopkins: COVID-19 Vaccine Myths (https://www.hopkinsmedicine.org/health/conditions-and-diseases/coronavirus/covid-19-vaccines-myth-versus-fact)",
    "Reuters Fact Check: No microchips in vaccines (https://www.reuters.com/article/uk-factcheck-vaccine-microchip)",
    "Nature: mRNA vaccine technology explained (https://www.nature.com/articles/nrd.2017.243)"
  ],
  "metadata": {
    "processingTime": 2.3,
    "sourcesChecked": 15
  }
}
```

### Step 2: AI System Prompt

Here's a recommended system prompt for your AI:

```
You are a professional fact-checker. Analyze claims and provide:

1. VERDICT: Choose one - True, Likely True, Unclear, Likely False, False, Misleading
2. CONFIDENCE: Score 0.0-1.0 based on evidence quality
3. EXPLANATION: Clear, balanced analysis citing specific evidence
4. REFERENCES: 3-5 authoritative sources you actually consulted

CITATION REQUIREMENTS:
- Only cite sources you can verify exist
- Include full URLs when possible
- Prioritize:
  * Peer-reviewed research (PubMed, Nature, Science)
  * Official organizations (WHO, CDC, NASA, NOAA)
  * Reputable fact-checkers (Snopes, FactCheck.org, PolitiFact)
  * Primary sources over news articles
- Avoid: Opinion pieces, blogs, unverified social media

EXAMPLE TOPICS & SOURCES:
- Health: WHO, CDC, NIH, peer-reviewed medical journals
- Climate: IPCC, NASA, NOAA, Nature Climate Change
- Politics: Official government records, verified election data
- Science: arXiv, academic journals, university research
- Economics: Federal Reserve, World Bank, IMF, BEA

Format citations as: "Source Name (URL)" or just "Source Name" if no URL available.
```

### Step 3: Update Extension Code

#### A. Configure API Endpoint

In `api.js`, update the base URL:
```javascript
const API_BASE_URL = 'https://your-actual-api.com/api/v1';
```

#### B. Replace `simulateAnalysis()` in `content_script.js`

**Current (Demo):**
```javascript
async function simulateAnalysis(input) {
  // Keyword matching returns fake citations
  if (lower.includes('covid')) {
    references = ['WHO', 'CDC', 'NIH']; // Hardcoded
  }
  return { verdict, confidence, explanation, references };
}
```

**Updated (Real AI):**
```javascript
async function simulateAnalysis(input) {
  try {
    // Get stored auth token
    const storage = await chrome.storage.local.get(['token']);
    if (!storage.token) {
      throw new Error('Not authenticated');
    }

    // Call real AI API
    const response = await fetch(`${API_BASE_URL}/fact-check/verify`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${storage.token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ content: input })
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const result = await response.json();
    
    // AI now provides real citations from sources it consulted
    return {
      input: input,
      verdict: result.verdict,
      confidence: result.confidence,
      explanation: result.explanation,
      references: result.references // Real citations from AI research!
    };
  } catch (error) {
    console.error('Fact-check failed:', error);
    // Fallback to demo mode
    return simulateAnalysisFallback(input);
  }
}

// Keep demo mode as fallback
async function simulateAnalysisFallback(input) {
  // Original keyword-based demo code
  // ...
}
```

#### C. Update `popup.js` similarly

Replace the `simulateAnalysis()` function in popup.js:
```javascript
async function simulateAnalysis(input) {
  try {
    const response = await window.API.FactCheck.verify({
      content: input
    });
    
    // Response includes AI-generated citations
    return response;
  } catch (error) {
    console.error('API call failed:', error);
    // Fallback to demo mode
    return simulateAnalysisFallback(input);
  }
}
```

### Step 4: Update Manifest Permissions

If calling external APIs, add host permissions in `manifest.json`:
```json
{
  "host_permissions": [
    "https://your-actual-api.com/*"
  ]
}
```

---

## AI Citation Quality Checklist

Your AI should:

- [x] **Actually search sources** - Don't hallucinate citations
- [x] **Verify URLs exist** - Test links before returning
- [x] **Cite credible sources** - Prioritize peer-reviewed, official sources
- [x] **Provide context** - Explain how source supports verdict
- [x] **Include diversity** - Multiple independent sources
- [x] **Date awareness** - Recent sources for current events
- [x] **Avoid bias** - Balance of perspectives where appropriate

### Example: Good vs Bad Citations

**❌ Bad (Hallucinated):**
```json
"references": [
  "Study by Dr. Smith (2023)", // No URL, can't verify
  "Major research proves this", // Vague, no source
  "Everyone knows this is true" // Not a citation
]
```

**✅ Good (Real & Verifiable):**
```json
"references": [
  "CDC: COVID-19 Vaccine Safety (https://www.cdc.gov/coronavirus/2019-ncov/vaccines/safety/safety-of-vaccines.html)",
  "Polack FP, et al. Safety and Efficacy of BNT162b2 mRNA Covid-19 Vaccine. N Engl J Med. 2020;383(27):2603-2615 (https://www.nejm.org/doi/full/10.1056/nejmoa2034577)",
  "WHO COVID-19 Vaccine Tracker (https://www.who.int/emergencies/diseases/novel-coronavirus-2019/covid-19-vaccines)",
  "Reuters Fact Check: Debunking vaccine myths (https://www.reuters.com/article/factcheck-coronavirus-vaccine)"
]
```

---

## Testing AI Citations

### 1. Verify Source Quality
```javascript
// Test that citations are real and accessible
async function validateCitation(citation) {
  const urlMatch = citation.match(/https?:\/\/[^\s)]+/);
  if (urlMatch) {
    const url = urlMatch[0];
    try {
      const response = await fetch(url, { method: 'HEAD' });
      return response.ok; // Should return 200
    } catch (error) {
      console.error(`Invalid citation URL: ${url}`);
      return false;
    }
  }
  return true; // Non-URL citations are acceptable
}
```

### 2. Monitor Citation Quality
Log citation metrics to track AI performance:
```javascript
const citationMetrics = {
  total: references.length,
  withUrls: references.filter(r => r.includes('http')).length,
  domains: references.map(r => {
    const match = r.match(/https?:\/\/([^/]+)/);
    return match ? match[1] : 'no-url';
  })
};
console.log('Citation quality:', citationMetrics);
```

### 3. A/B Testing
Compare AI citations vs demo citations:
- User trust ratings
- Click-through rates on sources
- Verification accuracy

---

## Cost Optimization

AI-powered citations can be expensive. Optimize with:

### 1. Caching
```javascript
const citationCache = new Map();

async function getCachedAnalysis(content) {
  const hash = await hashContent(content);
  
  if (citationCache.has(hash)) {
    return citationCache.get(hash);
  }
  
  const result = await callAI(content);
  citationCache.set(hash, result);
  return result;
}
```

### 2. Rate Limiting
```javascript
const rateLimiter = {
  checks: 0,
  resetTime: Date.now() + 3600000, // 1 hour
  maxChecks: 100,
  
  canCheck() {
    if (Date.now() > this.resetTime) {
      this.checks = 0;
      this.resetTime = Date.now() + 3600000;
    }
    return this.checks < this.maxChecks;
  }
};
```

### 3. Tiered Analysis
- Quick check (0.5s, low cost): Basic verdict, 2-3 citations
- Deep check (3-5s, higher cost): Comprehensive, 5-8 citations
- Premium check (10s+, highest cost): Expert-level, full research report

---

## Best Practices

1. **Always attribute AI**: Make it clear citations come from AI research
2. **Allow manual verification**: Users should verify sources themselves
3. **Cache results**: Don't re-analyze identical content
4. **Handle failures gracefully**: Fall back to demo mode if API fails
5. **Monitor quality**: Track citation accuracy and user feedback
6. **Update sources**: Ensure AI uses latest databases
7. **Respect privacy**: Only send content users explicitly check

---

## Demo vs Production Comparison

| Feature | Demo Mode (Current) | Production Mode (With AI) |
|---------|-------------------|--------------------------|
| Citations | Keyword-matched templates | AI-researched real sources |
| Accuracy | Illustrative only | Based on evidence |
| Privacy | 100% local | Data sent to API |
| Cost | Free | API calls cost money |
| Speed | Instant | 1-5 seconds |
| Trust | Low (placeholders) | High (verified sources) |

---

## Next Steps

1. ✅ Read API_DOCUMENTATION.md for endpoint specs
2. ✅ Implement AI backend with real research capability
3. ✅ Test AI citation quality thoroughly
4. ✅ Update extension code per Step 3 above
5. ✅ Deploy and monitor performance
6. ✅ Gather user feedback on citation usefulness

---

**Remember**: The goal is for AI to provide sources it actually consulted, not templated suggestions. Quality citations are the foundation of user trust in fact-checking! 🎯
