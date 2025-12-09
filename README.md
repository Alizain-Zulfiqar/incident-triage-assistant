# Incident Triage Assistant

An AI-powered Incident Triage Assistant built with Cloudflare's AI stack, designed for DevOps/SRE engineers to quickly analyze error logs and receive structured incident assessments.

## Architecture Overview

This application demonstrates proficiency with Cloudflare's AI stack:

- **Workers AI (Llama 3.3)**: LLM integration for incident analysis
- **Durable Objects**: State management for session-based conversations and incident storage
- **Realtime**: Bidirectional WebSocket communication for chat interface
- **Pages**: Frontend hosting and deployment

### Component Responsibilities

- **Frontend (Pages)**: Chat UI with message display and incident summary panel
- **Worker Entry Point**: Routes Realtime messages to appropriate Durable Objects
- **Durable Objects**: Store conversation history and incident context per session
- **Workers AI**: Processes logs and generates structured incident assessments
- **Resilience Features**:
  - AI-offline fallback: pattern-based incident triage when Workers AI is unavailable
  - Typing indicator: shows assistant “typing…” while responses are generating
  - Always create a new incident when new logs are posted (even mid-session)

---

## Step 1: Project Setup & Prerequisites

### Prerequisites

1. **Cloudflare Account**
   - Sign up at [cloudflare.com](https://www.cloudflare.com)
   - Note your Account ID (found in dashboard URL or Workers overview)

2. **Wrangler CLI Installation**
   ```bash
   npm install -g wrangler
   ```

3. **Cloudflare Authentication**
   ```bash
   wrangler login
   ```
   This opens a browser to authenticate with Cloudflare.

### Project Initialization

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Configure Wrangler**
   
   Update `wrangler.toml` with your account ID:
   ```toml
   # Add this to wrangler.toml
   account_id = "your-account-id-here"
   ```

   Or set it via environment variable:
   ```bash
   export CLOUDFLARE_ACCOUNT_ID="your-account-id-here"
   ```

3. **Enable Required Services**
   
   - **Workers AI**: Available by default in paid plans
   - **Durable Objects**: Enable in Workers dashboard
   - **Realtime**: Available via WebSocket support in Workers

### Project Structure

```
incident-triage-assistant/
├── src/
│   ├── index.ts          # Worker entry point
│   └── durable-object.ts # Durable Object class
├── public/
│   ├── index.html        # Frontend HTML
│   ├── styles.css        # Frontend styles
│   └── app.js           # Frontend JavaScript
├── wrangler.toml        # Wrangler configuration
├── package.json         # Dependencies
├── tsconfig.json        # TypeScript config
└── README.md           # This file
```

**Assignment Requirement**: ✅ Project setup demonstrates understanding of Cloudflare development workflow

---

## Step 2: Frontend Development (Pages + Realtime)

### Overview

The frontend consists of:
- Chat interface (left panel) for message display
- Incident summary panel (right panel) for structured incident data
- Session management via localStorage
- WebSocket connection for real-time communication

### Key Features

1. **Session ID Management**
   - Generated on first load using `crypto.randomUUID()`
   - Stored in `localStorage` for persistence
   - Used as both Durable Object ID and WebSocket channel identifier

2. **Realtime Integration**
   - WebSocket connection to Worker endpoint (`/realtime`)
   - Bidirectional message passing
   - Automatic reconnection on disconnect

3. **UI Components**
   - Message display with role-based styling (user/assistant)
   - Incident cards with severity badges
   - Connection status indicator
   - New session button

### Implementation Details

**Session ID Generation** (`public/app.js`):
```javascript
getOrCreateSessionId() {
  let sessionId = localStorage.getItem('incidentTriageSessionId');
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    localStorage.setItem('incidentTriageSessionId', sessionId);
  }
  return sessionId;
}
```

**WebSocket Connection** (`public/app.js`):
```javascript
connect() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${host}/realtime?sessionId=${this.sessionId}`;
  this.ws = new WebSocket(wsUrl);
  // ... setup handlers
}
```

**Assignment Requirement**: ✅ User input handling via Realtime WebSocket integration

### Testing Frontend Locally

```bash
# Serve frontend with Wrangler Pages dev
npm run pages:dev
```

Visit `http://localhost:8788` to see the UI.

---

## Step 3: Durable Object Implementation

### Overview

Each session gets its own Durable Object instance that:
- Stores conversation history (`Message[]`)
- Maintains incident records (`Incident[]`)
- Handles LLM integration for triage
- Persists state across requests

### State Schema

```typescript
interface SessionState {
  conversation: Message[];  // Chat history
  incidents: Incident[];    // Structured incident records
  createdAt: number;        // Session creation timestamp
  lastAccessed: number;     // Last access timestamp
}
```

### Key Methods

1. **`handleMessage(message: string)`**
   - Routes to initial triage or follow-up handler
   - Detects if message contains logs
   - Updates conversation history

2. **`performInitialTriage(logs: string)`**
   - Calls Workers AI with triage prompt
   - Parses structured JSON response
   - Creates `Incident` record
   - Returns formatted response

3. **`handleFollowUp(question: string)`**
   - Uses stored incident context
   - Calls Workers AI for explanations/comparisons
   - Returns contextual response

### LLM Integration Points

The Durable Object integrates with Workers AI at two points:

1. **Initial Triage** (`performInitialTriage`):
   - Prompt template requests structured JSON
   - Fields: `severity`, `components`, `suspected_cause`, `suggested_steps`

2. **Interactive Explanation** (`handleFollowUp`):
   - Uses previous incidents as context
   - Answers questions and performs comparisons

**Assignment Requirement**: ✅ Memory/state management via Durable Objects

### Testing Durable Objects

Durable Objects are tested through the Worker endpoints. See Step 7 for testing instructions.

---

## Step 4: Worker Entry Point

### Overview

The Worker (`src/index.ts`) serves as:
- HTTP request handler
- WebSocket upgrade handler for Realtime
- Router to Durable Objects based on `sessionId`

### Routing Logic

1. **Session ID Extraction**
   ```typescript
   function getSessionId(request: Request): string {
     const url = new URL(request.url);
     return url.searchParams.get('sessionId') || 
            request.headers.get('X-Session-Id') ||
            crypto.randomUUID();
   }
   ```

2. **Durable Object Binding**
   ```typescript
   const id = env.SESSION.idFromName(sessionId);
   const stub = env.SESSION.get(id);
   ```

3. **WebSocket Handling**
   - Upgrades HTTP to WebSocket
   - Forwards messages to Durable Object
   - Sends responses back to client

### Endpoints

- `GET /health` - Health check
- `GET /session?sessionId=xxx` - Get session summary
- `POST /message` - Direct message endpoint (fallback)
- `WS /realtime?sessionId=xxx` - WebSocket connection

**Assignment Requirement**: ✅ Workflow coordination via Worker routing

### Configuration

Ensure `wrangler.toml` has correct bindings (including remote AI and static assets):

```toml
name = "incident-triage-assistant"
main = "src/index.ts"
compatibility_date = "2024-11-01"
compatibility_flags = ["nodejs_compat"]

[site]
bucket = "./public"

[[durable_objects.bindings]]
name = "SESSION"
class_name = "SessionDO"
script_name = "incident-triage-assistant"

[ai]
binding = "AI"
remote = true

[[services]]
binding = "REALTIME"
service = "realtime"
environment = "production"
```

Notes:
- AI requires remote mode. Run `wrangler dev` (no `--local`) and ensure you are logged in (`wrangler login`) with a workers.dev subdomain registered.
- Static assets are served from `public/` via the `[site]` bucket.

---

## Step 5: LLM Integration (Workers AI)

### Overview

Uses Cloudflare Workers AI with Llama 3.3 model (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`) for:
- Initial incident triage (structured JSON output)
- Follow-up explanations and comparisons

### Prompt Templates

#### 1. Initial Triage Prompt

Located in `src/durable-object.ts` → `performInitialTriage()`:

```typescript
const prompt = `You are an expert DevOps/SRE engineer performing incident triage. Analyze the following error logs and provide a structured assessment.

Error Logs:
${logs}

Provide your analysis in the following JSON format:
{
  "severity": "low" | "medium" | "high" | "critical",
  "components": ["component1", "component2", ...],
  "suspected_cause": "Brief explanation of what likely caused this issue",
  "suggested_steps": [
    "Step 1: Description of first debugging step",
    "Step 2: Description of second debugging step",
    ...
  ]
}`;
```

#### 2. Interactive Explanation Prompt

Located in `src/durable-object.ts` → `handleFollowUp()`:

```typescript
const prompt = `You are an expert DevOps/SRE engineer helping with incident analysis. The user has the following incident(s) in their session:

${incidentsContext}

User Question: ${question}

Provide a helpful, technical answer based on the incident context.`;
```

### API Call Pattern

```typescript
const aiResponse = await this.env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
  messages: [
    { role: 'system', content: '...' },
    { role: 'user', content: prompt },
  ],
  max_tokens: 2000,
  temperature: 0.3, // Lower for structured output
});
```

### Response Parsing

The code attempts to extract JSON from the LLM response:
1. Try to find JSON object in response
2. Parse structured data
3. Fallback to text parsing if JSON not found

**Assignment Requirement**: ✅ LLM integration with Workers AI

### Model Configuration

- **Model**: `@cf/meta/llama-3.3-70b-instruct-fp8-fast`
- **Temperature**: 0.3 (initial triage), 0.5 (follow-ups)
- **Max Tokens**: 2000 (triage), 1500 (follow-ups)

---

## Step 6: State Management & Session Handling

### Session Mapping

- **Session ID**: UUID generated on frontend, stored in localStorage
- **Durable Object ID**: Derived from session ID using `idFromName()`
- **WebSocket Channel**: Uses session ID as identifier

### State Persistence

Durable Objects automatically persist state:
```typescript
await this.state.storage.put('session', this.sessionData);
```

### Conversation History

Stored as array of `Message` objects:
```typescript
interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}
```

### Incident Storage

Structured `Incident` records:
```typescript
interface Incident {
  id: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  components: string[];
  suspected_cause: string;
  suggested_steps: string[];
  logs: string;
  timestamp: number;
}
```

### Incident Comparison

Follow-up messages use stored incidents for context:
- Last 3 incidents included in prompt
- LLM performs comparisons and explanations
- No additional comparison logic needed (handled by LLM)

**Assignment Requirement**: ✅ State management via Durable Objects with structured data storage

---

## Step 7: Testing & Deployment

### Local Testing

1. **Start Development Server**
   ```bash
   npm run dev
   ```
   - Runs Worker in remote dev so Workers AI is available (`remote = true` binding).
   - Make sure you’ve logged in (`wrangler login`) and have a workers.dev subdomain registered.
   - This starts both Worker and Pages dev servers.

2. **Test WebSocket Connection**
   - Open browser console
   - Check for "WebSocket connected" message
   - Verify connection status indicator shows "Connected"

3. **Test Initial Triage**
   - Paste sample error logs:
     ```
     ERROR: Database connection timeout
     Failed to connect to postgresql://db.example.com:5432
     Retry attempts: 3
     ```
   - Verify structured response appears
   - Check incident summary panel updates

4. **Test Follow-up Questions**
   - Ask: "What should I check first?"
   - Verify contextual response using stored incident

5. **Test Session Persistence**
   - Send messages
   - Refresh page
   - Verify conversation history persists

### Sample Test Logs

**Database Error:**
```
2024-11-15 10:23:45 ERROR: Connection pool exhausted
Database: postgresql
Active connections: 100/100
Waiting queries: 15
```

**API Error:**
```
HTTP 503 Service Unavailable
Endpoint: /api/v1/users
Response time: 5.2s (timeout: 3s)
Upstream: user-service.internal
```

**Worker Error:**
```
Uncaught exception in worker
TypeError: Cannot read property 'data' of undefined
Stack trace: at processRequest (worker.js:45)
```

### Deployment

1. **Deploy Worker**
   ```bash
   npm run deploy
   ```
   Note the Worker URL (e.g., `incident-triage-assistant.your-subdomain.workers.dev`)

2. **Deploy Pages**
   ```bash
   npm run pages:deploy
   ```
   Or connect via Git integration in Cloudflare dashboard.

3. **Update Frontend Configuration**
   
   If Worker and Pages are on different domains, update `public/app.js`:
   ```javascript
   // Update WebSocket URL to point to deployed Worker
   const wsUrl = `wss://incident-triage-assistant.your-subdomain.workers.dev/realtime?sessionId=${this.sessionId}`;
   ```

4. **Verify Deployment**
   - Visit Pages URL
   - Test WebSocket connection
   - Verify LLM responses work

### Troubleshooting

**WebSocket Connection Fails:**
- Check Worker logs: `wrangler tail`
- Verify CORS headers in Worker
- Check browser console for errors

**LLM Responses Not Working:**
- Verify Workers AI is enabled in account
- Check model name is correct: `@cf/meta/llama-3.3-70b-instruct-fp8-fast`
- Review Worker logs for AI errors

**Durable Object State Not Persisting:**
- Verify Durable Objects binding in `wrangler.toml`
- Check `script_name` matches Worker name
- Review Durable Object logs

**Assignment Requirement**: ✅ End-to-end testing validates all components

---

## Step 8: Enhancement Recommendations

### Optional Improvements

1. **Authentication**
   - Add Cloudflare Access integration
   - Implement API key authentication for Worker endpoints

2. **Rate Limiting**
   - Use Durable Objects to track request counts
   - Implement per-session rate limits

3. **Enhanced UI**
   - Add incident comparison visualization
   - Implement export functionality (JSON/PDF)
   - Add search/filter for incidents

4. **Advanced Features**
   - Incident deduplication
   - Alert integration (PagerDuty, Slack)
   - Historical incident analysis

5. **Performance**
   - Implement response caching
   - Add request batching
   - Optimize LLM prompt sizes

### Code Quality Improvements

- Add unit tests for Durable Object methods
- Implement error boundaries in frontend
- Add request validation middleware
- Enhance logging and monitoring

---

## Assignment Requirements Checklist

✅ **LLM Integration**: Workers AI with Llama 3.3 for triage and explanations  
✅ **Workflow Coordination**: Worker routes messages to Durable Objects  
✅ **User Input Handling**: Realtime WebSocket for bidirectional communication  
✅ **Memory/State Management**: Durable Objects store conversation and incidents  

---

## Configuration Reference

### Environment Variables

Set via `wrangler secret put`:
- Not required for basic functionality
- Optional: `CLOUDFLARE_API_TOKEN` for programmatic access

### Wrangler.toml Bindings

```toml
[[durable_objects.bindings]]
name = "SESSION"
class_name = "SessionDO"
script_name = "incident-triage-assistant"

[ai]
binding = "AI"
```

### Required Cloudflare Services

- Workers (paid plan recommended for Workers AI)
- Durable Objects
- Pages (for frontend hosting)

---

## Resources

- [Cloudflare Workers Docs](https://developers.cloudflare.com/workers/)
- [Workers AI Docs](https://developers.cloudflare.com/workers-ai/)
- [Durable Objects Docs](https://developers.cloudflare.com/durable-objects/)
- [Pages Docs](https://developers.cloudflare.com/pages/)
- [Wrangler CLI Docs](https://developers.cloudflare.com/workers/wrangler/)

---

## License

MIT

