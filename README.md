# CheckMate

**Outsmarting fake news, one move at a time.**

CheckMate is a Chrome/Edge extension (Manifest V3) that provides AI-powered fact-checking directly on social media posts. The extension intelligently analyzes content and provides verdict assessments with comprehensive citations and authoritative sources.

## Quick Install

Load unpacked (Chrome/Edge/Opera):

1. Open `chrome://extensions` (or `opera://extensions`)
2. Enable "Developer mode"
3. Click "Load unpacked" and select the `CheckMate` folder
4. Navigate to the auth page to login/signup

## Features

### 🔍 Smart Content Analysis
- **Topic-Aware Detection**: Automatically identifies the subject matter (health, climate, politics, technology, etc.)
- **Verdict System**: Provides clear assessments (True, Likely True, Unclear, Needs Verification, False, Misleading)
- **Confidence Scoring**: Shows percentage-based confidence levels for each analysis

### 📚 Comprehensive Citations & Sources

- Citations comes from AI analysis
- AI will cite sources it actually consulted
- Citations will be specific to the claim being verified
- Each source will directly support the verdict

> 📖 See `INTEGRATION_GUIDE.md` for how to integrate APIs

### 📊 History Tracking
- Stores last 50 fact-checks locally
- View past analyses with timestamps
- Click history items to review details
- "Time ago" display (e.g., "2h ago", "3d ago")

### 🔐 Authentication System
- Secure login/signup flow
- Session management with chrome.storage
- Modern auth page with floating orb animations

## Files Structure

```
CheckMate/
├── manifest.json          - MV3 manifest with permissions
├── popup.html/js          - Extension popup with tabs (Check/History)
├── options.html/js        - Dashboard/settings page
├── auth.html/js           - Authentication page
├── background.js          - Service worker (minimal)
├── content_script.js      - Injects "Check" buttons on posts
├── api.js                 - API configuration and helpers
├── icons/                 - Extension icons
├── README.md              - This file
└── API_DOCUMENTATION.md   - Backend API specifications
```

## UI-Only Mode

The extension currently runs in **UI-only mode** where all analysis is simulated on-device:

- ✅ No network requests made by default
- ✅ Privacy-focused: content never leaves your device
- ✅ Instant analysis with demo citations
- ✅ Deterministic simulated analyzer
- ✅ Shows UI/UX design and functionality

**What's Simulated (Demo Mode):**
- Verdict determination (keyword-based)
- Confidence scoring (hardcoded values)
- Explanations (template strings)
- **Citations (keyword-matched suggestions, not AI research)**

**Important**: Current citations are example suggestions based on topic keywords. 

## Switching to Live AI Mode

To enable real AI-powered fact-checking with authentic citations:

1. **Read Integration Guide**: See `INTEGRATION_GUIDE.md` for detailed instructions

2. **Setup AI Backend**: Implement endpoints in `API_DOCUMENTATION.md`
   - `POST /api/v1/auth/register` - User registration
   - `POST /api/v1/auth/token` - Authentication
   - `POST /api/v1/fact-check/verify` - A.I works here :)
   - `GET /api/v1/fact-check/history` - Retrieve history

3. **Configure API**: Update `api.js`
   ```javascript
   const API_BASE_URL = 'https://your-api-domain.com/api/v1';

## Citation System

**How It Works**:
1. **AI Research**: AI actually searches credible databases and sources
2. **Real Citations**: AI returns sources it consulted during fact-checking
3. **Verification**: Citations link to actual evidence supporting the verdict
4. **Quality**: Each source directly relates to the specific claim

> 📖 See `INTEGRATION_GUIDE.md` for implementing APIs

## Testing

1. Load the extension unpacked in your browser
2. Navigate to Facebook or other social media
3. Look for "Check" buttons on posts (top-right corner)
4. Click a button to analyze the post content
5. View results in a beautiful overlay modal with:
   - Verdict and confidence percentage
   - AI analysis explanation
   - Relevant sources and citations
6. Open extension popup to:
   - Manually check text
   - View history of past fact-checks
   - Access settings

## Privacy & Security

- Content sent only to your configured API endpoint
- HTTPS required for all API calls
- Token-based authentication
- Consider adding explicit consent dialogs before enabling

## Contributing

See `API_DOCUMENTATION.md` for backend API specifications and integration guide.

## License

MIT License - feel free to use and modify as needed.

---

**Built with ❤️ by [WET, CHOC] Programmers**