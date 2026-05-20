# CheckMate Chrome Extension - Setup Guide

## Prerequisites

1. **Backend Server Running**
   - Navigate to `backend` folder
   - Make sure the FastAPI server is running on `http://localhost:8000`
   - Command: `uvicorn src.main:app --reload`

2. **Chrome Browser**
   - Google Chrome or any Chromium-based browser

## Installation Steps

### 1. Load the Extension

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer mode** (toggle in top-right corner)
3. Click **Load unpacked**
4. Select the `CheckMate` folder (this folder)
5. The extension should now appear in your extensions list

### 2. First-Time Setup

1. Click the CheckMate extension icon in your browser toolbar
2. You'll be prompted to login
3. Click **"Login / Sign Up"**
4. Create a new account:
   - Enter your name
   - Enter your email
   - Create a password (min 8 characters)
   - Click **"Create Account"**

### 3. Using the Extension

#### Method 1: Popup Interface
1. Click the CheckMate icon
2. Paste text or URL in the input field
3. Click **"Check Fact"**
4. View results with credibility score and sources

#### Method 2: On Social Media
1. Visit supported sites (Twitter, Facebook, Reddit, Instagram)
2. Look for the **"Check"** button on posts
3. Click to fact-check the post content
4. View results in overlay panel

## API Integration

The extension now connects to your local backend:

- **Base URL**: `http://localhost:8000/api/v1`
- **Endpoints Used**:
  - `POST /auth/register` - User registration
  - `POST /auth/token` - User login
  - `POST /fact-check/verify` - Fact-check content
  - `GET /fact-check/history` - View history

## Features

✅ **Real-time Fact Checking** - Powered by Azure OpenAI GPT-4  
✅ **Multi-language Support** - English and Filipino  
✅ **Source Citations** - Google Search integration  
✅ **Credibility Scoring** - 0-100 scale with decimal precision  
✅ **Cache System** - Database + In-memory caching  
✅ **Rate Limiting** - 10 requests per minute  
✅ **Image Analysis** - Azure Computer Vision integration  

## Troubleshooting

### Extension Won't Load
- Make sure Developer mode is enabled
- Check that all files are in the folder
- Try removing and re-adding the extension

### Can't Login
- Verify backend server is running on port 8000
- Check browser console for errors (F12)
- Make sure `http://localhost:8000` is accessible

### Fact-Check Fails
- Ensure you're logged in
- Check your authentication token in Settings
- Verify API endpoints are responding
- Check backend logs for errors

### CORS Errors
- The backend should already have CORS configured
- If issues persist, check `backend/src/main.py` CORS settings

## Development

### Testing the Integration

1. **Test Authentication**:
   ```
   Open popup → Click "Login / Sign Up" → Create account
   ```

2. **Test Fact-Checking**:
   ```
   Open popup → Paste "The earth is flat" → Click "Check Fact"
   ```

3. **Test On Social Media**:
   ```
   Go to Twitter/Facebook → Find a post → Click "Check" button
   ```

### Viewing Logs

- **Extension Console**: Right-click extension icon → Inspect popup
- **Content Script**: F12 on webpage → Console tab
- **Backend Logs**: Check terminal running uvicorn

## Next Steps

1. **Production Deployment**:
   - Update `API_BASE_URL` in `api.js` to your production URL
   - Build and package the extension for Chrome Web Store
   - Deploy backend to Azure/AWS/GCP

2. **Additional Features**:
   - Add image upload support in popup
   - Implement history view in popup
   - Add settings for language preference
   - Customize credibility thresholds

## Support

For issues or questions:
- Check backend logs: `backend/src/main.py`
- Check extension console (F12)
- Review API documentation: `backend/API_DOCUMENTATION.md`
