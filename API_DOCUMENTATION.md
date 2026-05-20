# CheckMate API Documentation

## Base URL
```
https://your-api-domain.com/api/v1
```

## Authentication
All authenticated endpoints require a Bearer token in the Authorization header:
```
Authorization: Bearer <token>
```

---

## Endpoints

### 1. Register User
Create a new user account.

**Endpoint:** `POST /auth/register`

**Request Body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "securepassword123"
}
```

**Response:** `201 Created`
```json
{
  "user": {
    "id": "user_123abc",
    "name": "John Doe",
    "email": "john@example.com",
    "createdAt": "2025-10-15T10:30:00Z"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Error Responses:**
- `400 Bad Request` - Invalid input data
- `409 Conflict` - Email already exists

---

### 2. Login / Get Token
Authenticate user and receive access token.

**Endpoint:** `POST /auth/token`

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "securepassword123"
}
```

**Response:** `200 OK`
```json
{
  "user": {
    "id": "user_123abc",
    "name": "John Doe",
    "email": "john@example.com"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Error Responses:**
- `400 Bad Request` - Missing credentials
- `401 Unauthorized` - Invalid credentials

---

### 3. Verify Content (Fact Check)
Submit content for fact-checking analysis.

**Endpoint:** `POST /fact-check/verify`

**Headers:**
```
Authorization: Bearer <token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "content": "The text content to fact-check goes here...",
  "url": "https://optional-source-url.com" // Optional
}
```

**Response:** `200 OK`
```json
{
  "id": "check_abc123xyz",
  "verdict": "Likely False",
  "confidence": 0.85,
  "explanation": "The claim contradicts multiple verified sources. According to...",
  "references": [
    "https://source1.com/article",
    "https://source2.com/study",
    "WHO Guidelines"
  ],
  "timestamp": "2025-10-15T10:35:00Z",
  "metadata": {
    "processingTime": 2.3,
    "sourcesChecked": 15
  }
}
```

**Verdict Values:**
- `"True"` - Claim is verified as accurate
- `"Likely True"` - Strong evidence supports the claim
- `"Unclear"` - Insufficient evidence
- `"Likely False"` - Strong evidence contradicts the claim
- `"False"` - Claim is verified as false
- `"Misleading"` - Partially true but context is misleading

**Error Responses:**
- `400 Bad Request` - Invalid content
- `401 Unauthorized` - Invalid or missing token
- `429 Too Many Requests` - Rate limit exceeded

---

### 4. Get Fact-Check History
Retrieve user's previous fact-check results.

**Endpoint:** `GET /fact-check/history`

**Headers:**
```
Authorization: Bearer <token>
```

**Query Parameters:**
- `limit` (optional, default: 10) - Number of items per page (max: 100)
- `offset` (optional, default: 0) - Pagination offset

**Example Request:**
```
GET /fact-check/history?limit=20&offset=0
```

**Response:** `200 OK`
```json
{
  "items": [
    {
      "id": "check_xyz789",
      "content": "Shortened preview of fact-checked content...",
      "verdict": "True",
      "confidence": 0.92,
      "timestamp": "2025-10-15T10:35:00Z"
    },
    {
      "id": "check_abc123",
      "content": "Another fact-checked item...",
      "verdict": "False",
      "confidence": 0.88,
      "timestamp": "2025-10-15T09:15:00Z"
    }
  ],
  "total": 47,
  "limit": 20,
  "offset": 0
}
```

**To get a specific fact-check detail:**
You can use the `id` from history to fetch full details if needed (optional endpoint):
```
GET /fact-check/{id}
```

**Error Responses:**
- `401 Unauthorized` - Invalid or missing token
- `404 Not Found` - No history found

---

## Rate Limiting

All endpoints are rate-limited:
- **Authentication endpoints:** 10 requests per minute
- **Fact-check verify:** 20 requests per minute
- **History endpoint:** 60 requests per minute

Rate limit headers are included in responses:
```
X-RateLimit-Limit: 20
X-RateLimit-Remaining: 15
X-RateLimit-Reset: 1697368800
```

---

## Error Response Format

All errors follow this structure:

```json
{
  "error": {
    "code": "INVALID_INPUT",
    "message": "The provided email format is invalid",
    "details": {
      "field": "email",
      "value": "invalid-email"
    }
  }
}
```

**Common Error Codes:**
- `INVALID_INPUT` - Request validation failed
- `UNAUTHORIZED` - Authentication required or failed
- `FORBIDDEN` - Insufficient permissions
- `NOT_FOUND` - Resource not found
- `RATE_LIMIT_EXCEEDED` - Too many requests
- `INTERNAL_ERROR` - Server error

---

## Integration Guide

### Step 1: Update API Base URL
In `api.js`, update the base URL:
```javascript
const API_BASE_URL = 'https://your-actual-api-domain.com/api/v1';
```

### Step 2: Enable Live Mode
1. In `auth.js`, uncomment the API calls in login and signup functions
2. In `popup.js`, update `simulateAnalysis()` to use the real API:

```javascript
async function simulateAnalysis(input) {
  try {
    const response = await window.API.FactCheck.verify({
      content: input
    });
    return response;
  } catch (error) {
    throw new Error('Fact-check failed: ' + error.message);
  }
}
```

### Step 3: Enable History Sync
Update `loadHistory()` in `popup.js` to fetch from API:
```javascript
async function loadHistory() {
  try {
    const response = await window.API.FactCheck.getHistory({ limit: 50 });
    // Render response.items
  } catch (error) {
    console.error('Failed to load history:', error);
  }
}
```

---

## Testing

Use these test credentials in development:
- **Email:** `test@checkmate.com`
- **Password:** `testpassword123`

Example cURL commands:

```bash
# Register
curl -X POST https://your-api-domain.com/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@example.com","password":"password123"}'

# Login
curl -X POST https://your-api-domain.com/api/v1/auth/token \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'

# Fact Check
curl -X POST https://your-api-domain.com/api/v1/fact-check/verify \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"content":"Your content to check"}'

# Get History
curl -X GET "https://your-api-domain.com/api/v1/fact-check/history?limit=10" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## Security Considerations

1. **HTTPS Only** - All API calls must use HTTPS
2. **Token Storage** - Tokens are stored in `chrome.storage.local` (encrypted by Chrome)
3. **Token Expiry** - Implement token refresh if tokens expire
4. **CORS** - API must allow requests from `chrome-extension://`
5. **Input Validation** - Always validate user input before sending to API
