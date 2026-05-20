# CheckMate API - Individual curl Commands for CMD

## Setup Instructions

1. **Start the server** (in one terminal):
```cmd
cd C:\Users\Vash\Documents\GitHub\CheckMate\backend
venv\Scripts\activate
uvicorn src.main:app --reload
```

2. **Open another CMD terminal** for testing

---

## 1. Health Check

```cmd
curl -X GET http://localhost:8000/health
```

**Expected Response:**
```json
{"status":"healthy","version":"1.0.0"}
```

---

## 2. Register New User

```cmd
curl -X POST http://localhost:8000/api/v1/auth/register ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"test@example.com\",\"username\":\"testuser\",\"password\":\"TestPass123!\"}"
```

**Expected Response:**
```json
{
  "access_token": "eyJ...",
  "token_type": "bearer"
}
```

---

## 3. Login (Get Token)

```cmd
curl -X POST http://localhost:8000/api/v1/auth/token ^
  -H "Content-Type: application/x-www-form-urlencoded" ^
  -d "username=test@example.com&password=TestPass123!"
```

**IMPORTANT:** Copy the `access_token` from the response and set it:

```cmd
set TOKEN=your_token_here
```

---

## 4. Simple Text Fact Check

```cmd
curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"Manila is the capital of the Philippines\",\"content_type\":\"text\",\"language\":\"en\"}"
```

**Check for:**
- `credibility_score`
- `from_cache: false` (first time)
- `analysis` object with English and Filipino summaries

---

## 5. Test Caching (Same Request)

```cmd
curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"Manila is the capital of the Philippines\",\"content_type\":\"text\",\"language\":\"en\"}"
```

**Check for:**
- `from_cache: true`
- Much faster response time

---

## 6. Filipino Language Test

```cmd
curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"Ang Maynila ay kabisera ng Pilipinas\",\"content_type\":\"text\",\"language\":\"fil\"}"
```

---

## 7. URL Fact Check

```cmd
curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"https://en.wikipedia.org/wiki/Manila\",\"content_type\":\"url\"}"
```

---

## 8. Image Fact Check

```cmd
curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"https://upload.wikimedia.org/wikipedia/commons/thumb/9/99/Flag_of_the_Philippines.svg/320px-Flag_of_the_Philippines.svg.png\",\"content_type\":\"image\"}"
```

---

## 9. Post with Caption Only

```cmd
curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"Breaking news about Manila Bay\",\"content_type\":\"post\",\"language\":\"en\"}"
```

---

## 10. Post with Caption and Images

```cmd
curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"Look at this amazing discovery\",\"content_type\":\"post\",\"image_urls\":[\"https://upload.wikimedia.org/wikipedia/commons/thumb/9/99/Flag_of_the_Philippines.svg/320px-Flag_of_the_Philippines.svg.png\"]}"
```

---

## 11. View Metrics

```cmd
curl -X GET http://localhost:8000/api/v1/fact-check/metrics ^
  -H "Authorization: Bearer %TOKEN%"
```

**Check for:**
- `total_requests`
- `cache_hits`
- `cache_hit_rate`
- `avg_processing_time`
- `request_breakdown`

---

## 12. View History

```cmd
curl -X GET http://localhost:8000/api/v1/fact-check/history ^
  -H "Authorization: Bearer %TOKEN%"
```

---

## 13. Test Input Validation - Content Too Long

```cmd
curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\",\"content_type\":\"text\"}"
```

**Expected:** Validation error (content too long)

---

## 14. Test Rate Limiting

Run this command 11 times quickly:

```cmd
curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"Test request\",\"content_type\":\"text\"}"
```

**Expected:** 11th request returns HTTP 429 (Rate Limit Exceeded)

---

## 15. Test Invalid Content Type

```cmd
curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"Test\",\"content_type\":\"invalid\"}"
```

**Expected:** Validation error

---

## Quick Copy-Paste Sequence

After setting TOKEN, run these in order:

```cmd
REM 1. Health
curl http://localhost:8000/health

REM 2. Simple check
curl -X POST http://localhost:8000/api/v1/fact-check/verify -H "Authorization: Bearer %TOKEN%" -H "Content-Type: application/json" -d "{\"content\":\"Manila is the capital of Philippines\",\"content_type\":\"text\"}"

REM 3. Same request (should be cached)
curl -X POST http://localhost:8000/api/v1/fact-check/verify -H "Authorization: Bearer %TOKEN%" -H "Content-Type: application/json" -d "{\"content\":\"Manila is the capital of Philippines\",\"content_type\":\"text\"}"

REM 4. Metrics
curl http://localhost:8000/api/v1/fact-check/metrics -H "Authorization: Bearer %TOKEN%"
```

---

## Troubleshooting

**Issue:** `curl: command not found`
- Install curl or use PowerShell instead

**Issue:** Token expired
- Login again to get a new token

**Issue:** Connection refused
- Make sure server is running on port 8000

**Issue:** 401 Unauthorized
- Check your TOKEN is set correctly
- Make sure there are no extra spaces

---

## Expected Success Indicators

✅ Health check returns `"status":"healthy"`
✅ Login returns `access_token`
✅ First fact-check has `"from_cache":false`
✅ Second identical fact-check has `"from_cache":true`
✅ Metrics show increasing `total_requests`
✅ 11th rapid request returns rate limit error
✅ Long content returns validation error

---

## Notes

- Use `^` for line continuation in CMD
- Use `"` for JSON strings (escape with `\"` inside)
- Set TOKEN before running authenticated requests
- Check server logs for detailed error messages
