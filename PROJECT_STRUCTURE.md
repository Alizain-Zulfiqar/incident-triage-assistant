# Project Structure

## Directory Layout

```
incident-triage-assistant/
├── src/                          # Backend source code
│   ├── index.ts                 # Worker entry point (HTTP + WebSocket handler)
│   ├── durable-object.ts        # Durable Object class (session state + LLM)
│   └── types.d.ts               # TypeScript type declarations
│
├── public/                       # Frontend (Pages)
│   ├── index.html               # Main HTML page
│   ├── styles.css               # CSS styles
│   ├── app.js                   # Frontend JavaScript (Realtime client)
│   └── _worker.js               # Optional Pages Functions worker
│
├── wrangler.toml                # Wrangler configuration
├── package.json                 # Node.js dependencies
├── tsconfig.json                # TypeScript configuration
├── .gitignore                   # Git ignore rules
│
├── README.md                    # Comprehensive documentation
├── QUICKSTART.md                # Quick start guide
└── PROJECT_STRUCTURE.md         # This file
```

## File Descriptions

### Backend (`src/`)

**`src/index.ts`**
- Worker entry point
- Handles HTTP requests and WebSocket upgrades
- Routes messages to Durable Objects based on sessionId
- Endpoints: `/health`, `/session`, `/message`, `/realtime`

**`src/durable-object.ts`**
- `SessionDO` class: Durable Object for session management
- Stores conversation history and incidents
- Integrates with Workers AI for triage analysis
- Methods: `handleMessage()`, `performInitialTriage()`, `handleFollowUp()`

**`src/types.d.ts`**
- TypeScript type declarations for Cloudflare Workers globals
- Defines `Env` interface for bindings

### Frontend (`public/`)

**`public/index.html`**
- Main UI structure
- Chat panel (left) and incident summary panel (right)
- Session info display

**`public/styles.css`**
- Complete styling for the application
- Responsive design
- Severity badge colors
- Message styling

**`public/app.js`**
- `IncidentTriageApp` class
- WebSocket connection management
- Session ID generation and localStorage persistence
- UI update handlers

**`public/_worker.js`**
- Optional Pages Functions worker
- Currently minimal (can proxy to main Worker if needed)

### Configuration

**`wrangler.toml`**
- Worker name and compatibility settings
- Durable Objects binding configuration
- Workers AI binding
- Service bindings (Realtime)

**`package.json`**
- Dependencies: `@cloudflare/workers-types`, `wrangler`
- Scripts: `dev`, `deploy`, `pages:dev`, `pages:deploy`

**`tsconfig.json`**
- TypeScript compiler options
- Includes WebWorker lib for Workers environment types

## Data Flow

1. **User sends message** → Frontend (`app.js`)
2. **WebSocket** → Worker (`index.ts`)
3. **Route to Durable Object** → `SessionDO` (`durable-object.ts`)
4. **Process message** → LLM integration (`durable-object.ts`)
5. **Store state** → Durable Object storage
6. **Response** → WebSocket → Frontend
7. **Update UI** → Chat and incident summary panels

## Key Concepts

### Session Management
- Session ID: UUID stored in localStorage
- Durable Object ID: Derived from session ID
- One Durable Object per session

### State Storage
- Conversation: Array of messages
- Incidents: Array of structured incident records
- Persisted in Durable Object storage

### LLM Integration
- Initial triage: Logs → Structured JSON (severity, components, cause, steps)
- Follow-up: Previous incidents + question → Contextual answer

### Realtime Communication
- WebSocket connection per session
- Bidirectional message passing
- Automatic reconnection on disconnect

## Assignment Requirements Mapping

| Requirement | Implementation |
|------------|----------------|
| LLM Integration | Workers AI (Llama 3.3) in `durable-object.ts` |
| Workflow Coordination | Worker routing in `index.ts` |
| User Input Handling | Realtime WebSocket in `app.js` |
| Memory/State Management | Durable Objects in `durable-object.ts` |

