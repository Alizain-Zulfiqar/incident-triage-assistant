/**
 * Worker Entry Point
 * 
 * Handles:
 * - Realtime message routing to Durable Objects
 * - Session management
 * - HTTP endpoints for health checks and session info
 */

import { SessionDO } from './durable-object';

// Export Durable Object for wrangler
export { SessionDO };

/**
 * Generate or retrieve session ID from request
 */
function getSessionId(request: Request): string {
  const url = new URL(request.url);
  const sessionId = url.searchParams.get('sessionId') || 
                    request.headers.get('X-Session-Id') ||
                    crypto.randomUUID();
  return sessionId;
}

/**
 * Main fetch handler
 */
export default {
  async fetch(request: Request, env: Env & { ASSETS?: any }, ctx: any): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    // CORS headers
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Session-Id',
    };

    // Handle OPTIONS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    // Serve static files for root path and assets
    if (path === '/' || path === '/index.html') {
      return await serveHTML(corsHeaders);
    }
    if (path === '/styles.css') {
      return await serveCSS(corsHeaders);
    }
    if (path === '/app.js') {
      return await serveJS(corsHeaders);
    }

    // Health check endpoint
    if (path === '/health') {
      return new Response(JSON.stringify({ status: 'ok', timestamp: Date.now() }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get session info endpoint
    if (path === '/session' && request.method === 'GET') {
      const sessionId = getSessionId(request);
      const id = env.SESSION.idFromName(sessionId);
      const stub = env.SESSION.get(id);
      
      try {
        const summaryRequest = new Request(`http://do.internal/getSummary`, {
          method: 'GET',
        });
        const summaryResponse = await stub.fetch(summaryRequest);
        const summary = await summaryResponse.json();
        return new Response(JSON.stringify({ sessionId, ...summary }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      } catch (error) {
        return new Response(JSON.stringify({ error: 'Failed to get session' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    // Handle Realtime WebSocket upgrade
    if (path === '/realtime' && request.headers.get('Upgrade') === 'websocket') {
      return handleRealtimeConnection(request, env);
    }

    // Handle direct message endpoint (for testing or non-WebSocket clients)
    if (path === '/message' && request.method === 'POST') {
      const sessionId = getSessionId(request);
      const body = await request.json().catch(() => ({}));
      const message = body.message || '';

      if (!message) {
        return new Response(JSON.stringify({ error: 'Message required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const id = env.SESSION.idFromName(sessionId);
      const stub = env.SESSION.get(id);
      
      try {
        const doRequest = new Request(`http://do.internal/handleMessage`, {
          method: 'POST',
          body: JSON.stringify({ message }),
          headers: { 'Content-Type': 'application/json' },
        });
        const doResponse = await stub.fetch(doRequest);
        const doData = await doResponse.json();
        return new Response(JSON.stringify({ response: doData.response }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      } catch (error) {
        return new Response(JSON.stringify({ error: 'Failed to process message' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    return new Response('Not Found', { status: 404, headers: corsHeaders });
  },
};

/**
 * Handle Realtime WebSocket connection
 * This integrates with Cloudflare Realtime for bidirectional communication
 */
async function handleRealtimeConnection(request: Request, env: Env): Promise<Response> {
  // Extract session ID from query params or headers
  const url = new URL(request.url);
  const sessionId = url.searchParams.get('sessionId') || getSessionId(request);

  // Get the Durable Object for this session
  const id = env.SESSION.idFromName(sessionId);
  const stub = env.SESSION.get(id);

  // Upgrade to WebSocket and handle messages
  const upgradeHeader = request.headers.get('Upgrade');
  if (upgradeHeader !== 'websocket') {
    return new Response('Expected WebSocket', { status: 426 });
  }

  // Create WebSocket pair
  // @ts-ignore - WebSocketPair is available in Cloudflare Workers runtime
  const pair = new WebSocketPair();
  const client = pair[0];
  const server = pair[1];

  // Accept the WebSocket connection
  server.accept();

  // Handle incoming messages
  server.addEventListener('message', async (event: MessageEvent) => {
    try {
      const data = JSON.parse(event.data as string);
      
      if (data.type === 'message' && data.content) {
        // Forward message to Durable Object via fetch
        const doRequest = new Request(`http://do.internal/handleMessage`, {
          method: 'POST',
          body: JSON.stringify({ message: data.content, userId: data.userId }),
          headers: { 'Content-Type': 'application/json' },
        });
        const doResponse = await stub.fetch(doRequest);
        const doData = await doResponse.json();
        
        // Send response back to client
        server.send(JSON.stringify({
          type: 'response',
          content: doData.response,
          timestamp: Date.now(),
        }));

        // Also send updated incidents list
        const incidentsRequest = new Request(`http://do.internal/getIncidents`, {
          method: 'GET',
        });
        const incidentsResponse = await stub.fetch(incidentsRequest);
        const incidentsData = await incidentsResponse.json();
        server.send(JSON.stringify({
          type: 'incidents',
          incidents: incidentsData.incidents,
        }));
      } else if (data.type === 'get_incidents') {
        // Send current incidents
        const incidentsRequest = new Request(`http://do.internal/getIncidents`, {
          method: 'GET',
        });
        const incidentsResponse = await stub.fetch(incidentsRequest);
        const incidentsData = await incidentsResponse.json();
        server.send(JSON.stringify({
          type: 'incidents',
          incidents: incidentsData.incidents,
        }));
      } else if (data.type === 'get_conversation') {
        // Send conversation history
        const convRequest = new Request(`http://do.internal/getConversation`, {
          method: 'GET',
        });
        const convResponse = await stub.fetch(convRequest);
        const convData = await convResponse.json();
        server.send(JSON.stringify({
          type: 'conversation',
          messages: convData.messages,
        }));
      }
    } catch (error) {
      console.error('WebSocket error:', error);
      server.send(JSON.stringify({
        type: 'error',
        message: error instanceof Error ? error.message : 'Unknown error',
      }));
    }
  });

  // Handle connection close
  server.addEventListener('close', () => {
    console.log(`Session ${sessionId} disconnected`);
  });

  // Send initial connection confirmation
  server.send(JSON.stringify({
    type: 'connected',
    sessionId: sessionId,
    timestamp: Date.now(),
  }));

  // Return WebSocket response
  return new Response(null, {
    status: 101,
    // @ts-ignore - webSocket is a valid ResponseInit property in Cloudflare Workers
    webSocket: client,
  });
}

/**
 * Serve HTML file
 */
async function serveHTML(corsHeaders: Record<string, string>): Promise<Response> {
  const { HTML_CONTENT } = await import('./static-assets');
  return new Response(HTML_CONTENT, {
    headers: {
      'Content-Type': 'text/html',
      ...corsHeaders,
    },
  });
}

/**
 * Serve CSS file - load from static assets
 */
async function serveCSS(corsHeaders: Record<string, string>): Promise<Response> {
  const { CSS_CONTENT } = await import('./static-assets');
  return new Response(CSS_CONTENT, {
    headers: {
      'Content-Type': 'text/css',
      ...corsHeaders,
    },
  });
}

/**
 * Serve JS file - load from static assets
 */
async function serveJS(corsHeaders: Record<string, string>): Promise<Response> {
  const { JS_CONTENT } = await import('./static-assets');
  return new Response(JS_CONTENT, {
    headers: {
      'Content-Type': 'application/javascript',
      ...corsHeaders,
    },
  });
}


