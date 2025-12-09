# Quick Start Guide

Get the Incident Triage Assistant running in 5 minutes.

## Prerequisites Check

- [ ] Cloudflare account created
- [ ] Node.js 18+ installed
- [ ] Wrangler CLI installed (`npm install -g wrangler`)

## Setup Steps

### 1. Install Dependencies
```bash
npm install
```

### 2. Authenticate with Cloudflare
```bash
wrangler login
```

### 3. Configure Account ID

Edit `wrangler.toml` and add your account ID:
```toml
account_id = "your-account-id-here"
```

Or set environment variable:
```bash
export CLOUDFLARE_ACCOUNT_ID="your-account-id-here"
```

### 4. Start Development Server
```bash
npm run dev
```

### 5. Open Browser
Visit `http://localhost:8788` (or the URL shown in terminal)

### 6. Test the Application

1. **Check Connection**: Status indicator should show "Connected" (green dot)

2. **Send Test Logs**:
   ```
   ERROR: Database connection timeout
   Failed to connect to postgresql://db.example.com:5432
   Retry attempts: 3
   ```

3. **Verify Response**: 
   - Chat shows AI response with severity, components, cause, and steps
   - Right panel shows incident summary card

4. **Test Follow-up**:
   - Ask: "What should I check first?"
   - Verify contextual response

## Deployment

### Deploy Worker
```bash
npm run deploy
```

### Deploy Pages
```bash
npm run pages:deploy
```

## Troubleshooting

**"Account ID not found"**
- Add `account_id` to `wrangler.toml` or set `CLOUDFLARE_ACCOUNT_ID` env var

**"WebSocket connection failed"**
- Check Worker is running: `wrangler tail`
- Verify CORS headers in Worker code

**"AI model not found"**
- Ensure Workers AI is enabled in your Cloudflare account
- Check model name: `@cf/meta/llama-3.3-70b-instruct`

**"Durable Object binding error"**
- Verify `script_name` in `wrangler.toml` matches Worker name
- Check Durable Objects are enabled in account

## Next Steps

- Read full [README.md](README.md) for detailed architecture
- Review code comments for implementation details
- Check Cloudflare docs for advanced configuration

