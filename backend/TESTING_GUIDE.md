# CheckMate Testing Guide

## 📋 Test Files Overview

### 1. **one_step_test.cmd** - Quickest Verification ⚡
**Use this first to verify everything works!**

```cmd
one_step_test.cmd
```

**What it does:**
- ✅ Checks if server is running
- ✅ Creates/logs in user automatically
- ✅ Runs a simple fact-check test
- ✅ Confirms everything is working

**Time:** ~5 seconds  
**Perfect for:** Quick sanity check before demos

---

### 2. **quick_test.cmd** - Essential Features ⭐
**Use this for a quick demo of main features**

```cmd
quick_test.cmd
```

**What it tests:**
- Health check
- User registration/login
- Basic fact-check
- Metrics endpoint

**Time:** ~30 seconds  
**Perfect for:** Quick demos, pre-presentation check

---

### 3. **test_commands.cmd** - Complete Test Suite 🔍
**Use this for comprehensive testing of all features**

```cmd
test_commands.cmd
```

**What it tests:**
1. Health check
2. User registration
3. User login
4. Simple text fact-check
5. Cache functionality
6. Filipino language support
7. URL fact-check
8. Image fact-check
9. Post fact-check
10. Metrics endpoint
11. History endpoint
12. Rate limiting (11 requests)

**Time:** ~2-3 minutes (depending on AI processing)  
**Perfect for:** Full system validation, finding bugs

---

### 4. **CURL_COMMANDS.md** - Reference Guide 📖
**Individual curl commands for manual testing**

Open this file to get:
- Individual commands for each test
- Expected responses
- Troubleshooting tips
- Quick copy-paste sequences

**Perfect for:** Custom testing, debugging specific features

---

## 🚀 Getting Started

### Step 1: Start the Server

```cmd
cd C:\Users\Vash\Documents\GitHub\CheckMate\backend
venv\Scripts\activate
uvicorn src.main:app --reload
```

### Step 2: Run Tests (in another terminal)

**Option A - Quick Check (5 seconds):**
```cmd
cd C:\Users\Vash\Documents\GitHub\CheckMate\backend
one_step_test.cmd
```

**Option B - Essential Tests (30 seconds):**
```cmd
quick_test.cmd
```

**Option C - Full Test Suite (2-3 minutes):**
```cmd
test_commands.cmd
```

---

## 📊 What Success Looks Like

### After running one_step_test.cmd:
```
[OK] Server is running!
[OK] Token obtained!
[OK] Fact-check test passed!
ALL TESTS PASSED!
```

### After running test_commands.cmd:
You should see:
- ✅ All 12 tests complete without errors
- ✅ First fact-check has `"from_cache":false`
- ✅ Second fact-check has `"from_cache":true`
- ✅ Request 11 shows rate limit error (429)
- ✅ Metrics show statistics

---

## 🔧 Troubleshooting

### Error: "Server is not running"
**Solution:**
```cmd
cd C:\Users\Vash\Documents\GitHub\CheckMate\backend
venv\Scripts\activate
uvicorn src.main:app --reload
```

### Error: "curl: command not found"
**Solution:**
- Windows 10/11 has curl built-in
- If missing, download from: https://curl.se/windows/
- Or use PowerShell version (see test_examples.md)

### Error: "Could not get authentication token"
**Solution:**
- Check server is running: `curl http://localhost:8000/health`
- Check credentials in the test file
- Try registering manually first

### Error: "401 Unauthorized"
**Solution:**
- Token may have expired
- Run login command again to get new token
- Make sure TOKEN environment variable is set correctly

### Error: Slow responses
**Solution:**
- First requests take 3-5 seconds (AI processing)
- Cached requests should be <1 second
- Check internet connection (needed for Google Search)

---

## 📈 Testing Specific Features

### Test Caching:
```cmd
REM Run this twice - second time should be instant
curl -X POST http://localhost:8000/api/v1/fact-check/verify ^
  -H "Authorization: Bearer %TOKEN%" ^
  -H "Content-Type: application/json" ^
  -d "{\"content\":\"Test claim\",\"content_type\":\"text\"}"
```

### Test Rate Limiting:
```cmd
REM Run this 11 times - 11th should fail
for /L %i in (1,1,11) do curl -X POST http://localhost:8000/api/v1/fact-check/verify -H "Authorization: Bearer %TOKEN%" -H "Content-Type: application/json" -d "{\"content\":\"Test %i\",\"content_type\":\"text\"}"
```

### View Metrics:
```cmd
curl http://localhost:8000/api/v1/fact-check/metrics -H "Authorization: Bearer %TOKEN%"
```

---

## 🎯 Pre-Demo Checklist

Before your hackathon demo:

1. [ ] Run `one_step_test.cmd` - verify system works
2. [ ] Run `quick_test.cmd` - verify all features
3. [ ] Check metrics endpoint shows data
4. [ ] Practice showing cache in action (same request twice)
5. [ ] Know your token (save it to environment variable)
6. [ ] Have backup examples ready (from CURL_COMMANDS.md)

---

## 💡 Tips

1. **Set TOKEN permanently** (for testing session):
   ```cmd
   set TOKEN=your_token_here
   ```

2. **Pretty print JSON** (if you have jq):
   ```cmd
   curl ... | jq
   ```

3. **Save responses** for later:
   ```cmd
   curl ... > response.json
   ```

4. **Time your requests**:
   ```cmd
   echo %time%
   curl ...
   echo %time%
   ```

5. **Check server logs** for detailed errors

---

## 📁 Test File Summary

| File | Purpose | Time | Use Case |
|------|---------|------|----------|
| `one_step_test.cmd` | Quick verification | 5s | "Is it working?" |
| `quick_test.cmd` | Essential features | 30s | Quick demo prep |
| `test_commands.cmd` | Full test suite | 2-3m | Comprehensive testing |
| `CURL_COMMANDS.md` | Individual commands | - | Reference/debugging |

---

## 🎓 Learning the API

**New to the API?** Start here:

1. Read `CURL_COMMANDS.md` - See all endpoints
2. Run `quick_test.cmd` - See it in action
3. Check `test_examples.md` - PowerShell examples
4. Read `DEMO_GUIDE.md` - Presentation tips

---

## 📞 Support

If tests fail:
1. Check server is running on port 8000
2. Check `checkmate.db` exists (created on first run)
3. Check Azure API keys in `.env` file
4. Check server logs for errors
5. Try manual curl commands from CURL_COMMANDS.md

---

**Ready to test? Run `one_step_test.cmd` now! 🚀**
