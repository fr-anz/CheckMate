@echo off
REM ============================================
REM CheckMate - One-Step Test
REM ============================================

echo Starting CheckMate One-Step Test...
echo.

REM Health Check
echo [1/3] Checking if server is running...
curl -s http://localhost:8000/health | findstr "healthy" >nul
if %errorlevel% neq 0 (
    echo [ERROR] Server is not running!
    echo Please start the server first:
    echo   cd C:\Users\Vash\Documents\GitHub\CheckMate\backend
    echo   venv\Scripts\activate
    echo   uvicorn src.main:app --reload
    pause
    exit /b 1
)
echo [OK] Server is running!
echo.

REM Login and get token
echo [2/3] Getting authentication token...
for /f "tokens=2 delims=:," %%a in ('curl -s -X POST http://localhost:8000/api/v1/auth/token -H "Content-Type: application/x-www-form-urlencoded" -d "username=test@example.com&password=TestPass123!" 2^>nul ^| findstr "access_token"') do (
    set TOKEN_RAW=%%a
)

REM Clean up token (remove quotes and spaces)
set TOKEN=%TOKEN_RAW:"=%
set TOKEN=%TOKEN: =%

if "%TOKEN%"=="" (
    echo [INFO] User doesn't exist. Creating account...
    curl -s -X POST http://localhost:8000/api/v1/auth/register ^
      -H "Content-Type: application/json" ^
      -d "{\"email\":\"test@example.com\",\"username\":\"testuser\",\"password\":\"TestPass123!\"}" >nul
    
    echo [INFO] Logging in...
    for /f "tokens=2 delims=:," %%a in ('curl -s -X POST http://localhost:8000/api/v1/auth/token -H "Content-Type: application/x-www-form-urlencoded" -d "username=test@example.com&password=TestPass123!" 2^>nul ^| findstr "access_token"') do (
        set TOKEN_RAW=%%a
    )
    set TOKEN=%TOKEN_RAW:"=%
    set TOKEN=%TOKEN: =%
)

if "%TOKEN%"=="" (
    echo [ERROR] Could not get authentication token!
    pause
    exit /b 1
)

echo [OK] Token obtained!
echo.

REM Run test
echo [3/3] Running fact-check test...
curl -s -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"Manila is the capital of the Philippines\",\"content_type\":\"text\"}" | findstr "credibility_score" >nul

if %errorlevel% neq 0 (
    echo [ERROR] Fact-check test failed!
    pause
    exit /b 1
)

echo [OK] Fact-check test passed!
echo.

echo ============================================
echo ALL TESTS PASSED!
echo ============================================
echo.
echo Your CheckMate API is working correctly!
echo.
echo Next steps:
echo 1. Run full tests: test_commands.cmd
echo 2. View metrics: curl http://localhost:8000/api/v1/fact-check/metrics -H "Authorization: Bearer %TOKEN%"
echo 3. See all commands: CURL_COMMANDS.md
echo.
pause
