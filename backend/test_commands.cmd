@echo off
REM CheckMate API Test Commands for CMD
REM Run these commands one by one to test all features

echo ============================================
echo CheckMate API Test Suite
echo ============================================
echo.

REM ============================================
REM 1. HEALTH CHECK
REM ============================================
echo [1/12] Testing Health Check...
curl -X GET http://localhost:8000/health
echo.
echo.

REM ============================================
REM 2. REGISTER USER
REM ============================================
echo [2/12] Registering New User...
curl -X POST http://localhost:8000/api/v1/auth/register ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"test@example.com\",\"username\":\"testuser\",\"password\":\"TestPass123!\"}"
echo.
echo.

REM ============================================
REM 3. LOGIN (Get Token)
REM ============================================
echo [3/12] Logging In...
echo NOTE: Copy the access_token from the response below and set it in the TOKEN variable
curl -X POST http://localhost:8000/api/v1/auth/token ^
  -H "Content-Type: application/x-www-form-urlencoded" ^
  -d "username=test@example.com&password=TestPass123!"
echo.
echo.

echo ============================================
echo IMPORTANT: Set your token before continuing!
echo Copy the access_token from above and run:
echo set TOKEN=your_access_token_here
echo.
echo Then press any key to continue...
pause
echo ============================================
echo.

REM ============================================
REM 4. SIMPLE TEXT FACT CHECK
REM ============================================
echo [4/12] Testing Simple Text Fact Check...
curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"Manila is the capital of the Philippines\",\"content_type\":\"text\",\"language\":\"en\"}"
echo.
echo.

REM ============================================
REM 5. CACHED REQUEST (Same as above)
REM ============================================
echo [5/12] Testing Cache (Same Request)...
echo This should be INSTANT and show from_cache: true
curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"Manila is the capital of the Philippines\",\"content_type\":\"text\",\"language\":\"en\"}"
echo.
echo.

REM ============================================
REM 6. FILIPINO LANGUAGE TEST
REM ============================================
echo [6/12] Testing Filipino Language Support...
curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"Ang Maynila ay kabisera ng Pilipinas\",\"content_type\":\"text\",\"language\":\"fil\"}"
echo.
echo.

REM ============================================
REM 7. URL FACT CHECK
REM ============================================
echo [7/12] Testing URL Fact Check...
curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"https://en.wikipedia.org/wiki/Manila\",\"content_type\":\"url\",\"language\":\"en\"}"
echo.
echo.

REM ============================================
REM 8. IMAGE FACT CHECK
REM ============================================
echo [8/12] Testing Image Fact Check...
echo NOTE: Using a sample image URL
curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"Duterte naka wheelchair at payat na payat! https://i.redd.it/vprae4r5zhcf1.jpeg\",\"content_type\":\"image\"}"
echo.
echo.

REM ============================================
REM 9. POST WITH CAPTION ONLY
REM ============================================
echo [9/12] Testing Post with Caption Only...
curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"Breaking news about Manila Bay cleanup project\",\"content_type\":\"post\",\"language\":\"en\"}"
echo.
echo.

REM ============================================
REM 10. VIEW METRICS
REM ============================================
echo [10/12] Testing Metrics Endpoint...
curl -X GET http://localhost:8000/api/v1/fact-check/metrics ^
  -H "Authorization: Bearer %TOKEN%"
echo.
echo.

REM ============================================
REM 11. VIEW HISTORY
REM ============================================
echo [11/12] Testing Fact Check History...
curl -X GET http://localhost:8000/api/v1/fact-check/history ^
  -H "Authorization: Bearer %TOKEN%"
echo.
echo.

REM ============================================
REM 12. TEST RATE LIMITING
REM ============================================
echo [12/12] Testing Rate Limiting (Making 11 requests quickly)...
for /L %%i in (1,1,11) do (
  echo Request %%i...
  curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
    -H "Authorization: Bearer %TOKEN%" ^
    -H "Content-Type: application/json" ^
    -d "{\"content\":\"Test request %%i\",\"content_type\":\"text\"}"
  echo.
)
echo.
echo NOTE: Request 11 should show rate limit error (429)
echo.

echo ============================================
echo All tests completed!
echo ============================================
echo.
echo Summary of what was tested:
echo [✓] Health check
echo [✓] User registration
echo [✓] User login
echo [✓] Simple text fact check
echo [✓] Cache functionality
echo [✓] Filipino language support
echo [✓] URL fact check
echo [✓] Image fact check
echo [✓] Post fact check
echo [✓] Metrics endpoint
echo [✓] History endpoint
echo [✓] Rate limiting
echo.
echo Check the responses above for any errors.
echo.
pause
