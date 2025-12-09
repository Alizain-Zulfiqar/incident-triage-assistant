/**
 * Static assets for serving frontend files
 * These are embedded as strings to be served by the Worker
 */

export const HTML_CONTENT = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Incident Triage Assistant</title>
    <link rel="stylesheet" href="/styles.css">
</head>
<body>
    <div class="container">
        <header>
            <h1>🔍 Incident Triage Assistant</h1>
            <div class="session-info">
                <span id="sessionId">Loading...</span>
                <button id="newSessionBtn" class="btn-secondary">New Session</button>
            </div>
        </header>

        <div class="main-content">
            <div class="chat-panel">
                <div class="chat-header">
                    <h2>Chat</h2>
                    <div class="status-indicator">
                        <span id="connectionStatus" class="status-dot"></span>
                        <span id="statusText">Connecting...</span>
                    </div>
                </div>
                
                <div id="messages" class="messages-container">
                    <div class="welcome-message">
                        <h3>Welcome to Incident Triage Assistant</h3>
                        <p>Paste your error logs or incident description to begin triage analysis.</p>
                        <p class="hint">The AI will analyze your logs and provide:</p>
                        <ul>
                            <li>Severity classification</li>
                            <li>Affected components</li>
                            <li>Suspected root cause</li>
                            <li>Recommended debugging steps</li>
                        </ul>
                    </div>
                </div>

                <div class="input-container">
                    <textarea 
                        id="messageInput" 
                        placeholder="Paste error logs or ask a question..."
                        rows="4"
                    ></textarea>
                    <button id="sendBtn" class="btn-primary">Send</button>
                </div>
            </div>

            <div class="summary-panel">
                <div class="summary-header">
                    <h2>Incident Summary</h2>
                    <button id="refreshSummaryBtn" class="btn-icon" title="Refresh">🔄</button>
                </div>
                
                <div id="incidentSummary" class="incident-summary">
                    <div class="empty-state">
                        <p>No incidents analyzed yet.</p>
                        <p class="hint">Send logs to begin triage.</p>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <script type="module" src="/app.js"></script>
</body>
</html>`;

// CSS content - embedded from public/styles.css
export const CSS_CONTENT = `/* Reset and Base Styles */
* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

:root {
    --primary-color: #f38020;
    --primary-dark: #d66f1a;
    --secondary-color: #4a5568;
    --background: #f7fafc;
    --surface: #ffffff;
    --border: #e2e8f0;
    --text-primary: #1a202c;
    --text-secondary: #718096;
    --success: #48bb78;
    --warning: #ed8936;
    --error: #f56565;
    --critical: #c53030;
    --shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    --shadow-lg: 0 4px 6px rgba(0, 0, 0, 0.1);
}

body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
    background-color: var(--background);
    color: var(--text-primary);
    line-height: 1.6;
    height: 100vh;
    overflow: hidden;
}

.container {
    display: flex;
    flex-direction: column;
    height: 100vh;
}

header {
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    padding: 1rem 2rem;
    display: flex;
    justify-content: space-between;
    align-items: center;
    box-shadow: var(--shadow);
}

header h1 {
    font-size: 1.5rem;
    color: var(--primary-color);
}

.session-info {
    display: flex;
    align-items: center;
    gap: 1rem;
}

#sessionId {
    font-family: 'Courier New', monospace;
    font-size: 0.875rem;
    color: var(--text-secondary);
    background: var(--background);
    padding: 0.5rem 1rem;
    border-radius: 4px;
}

.btn-primary, .btn-secondary, .btn-icon {
    padding: 0.5rem 1rem;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 0.875rem;
    font-weight: 500;
    transition: all 0.2s;
}

.btn-primary {
    background: var(--primary-color);
    color: white;
}

.btn-primary:hover:not(:disabled) {
    background: var(--primary-dark);
}

.btn-primary:disabled {
    opacity: 0.6;
    cursor: not-allowed;
}

.btn-secondary {
    background: var(--secondary-color);
    color: white;
}

.btn-secondary:hover {
    background: #2d3748;
}

.btn-icon {
    background: transparent;
    padding: 0.25rem 0.5rem;
    font-size: 1rem;
}

.btn-icon:hover {
    background: var(--background);
}

.main-content {
    display: flex;
    flex: 1;
    overflow: hidden;
    gap: 1rem;
    padding: 1rem;
}

.chat-panel {
    flex: 1;
    display: flex;
    flex-direction: column;
    background: var(--surface);
    border-radius: 8px;
    box-shadow: var(--shadow-lg);
    overflow: hidden;
}

.chat-header {
    padding: 1rem;
    border-bottom: 1px solid var(--border);
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.chat-header h2 {
    font-size: 1.25rem;
}

.status-indicator {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.875rem;
    color: var(--text-secondary);
}

.status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--text-secondary);
    animation: pulse 2s infinite;
}

.status-dot.connected {
    background: var(--success);
    animation: none;
}

.status-dot.disconnected {
    background: var(--error);
}

@keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
}

.messages-container {
    flex: 1;
    overflow-y: auto;
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
}

.welcome-message {
    padding: 2rem;
    text-align: center;
    color: var(--text-secondary);
}

.welcome-message h3 {
    color: var(--text-primary);
    margin-bottom: 1rem;
}

.welcome-message ul {
    list-style: none;
    margin-top: 1rem;
    text-align: left;
    max-width: 400px;
    margin-left: auto;
    margin-right: auto;
}

.welcome-message li {
    padding: 0.5rem 0;
    padding-left: 1.5rem;
    position: relative;
}

.welcome-message li::before {
    content: '✓';
    position: absolute;
    left: 0;
    color: var(--success);
}

.message {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    max-width: 80%;
}

.message.user {
    align-self: flex-end;
}

.message.assistant {
    align-self: flex-start;
}

.message-content {
    padding: 0.75rem 1rem;
    border-radius: 8px;
    word-wrap: break-word;
    white-space: pre-wrap;
}

.message.user .message-content {
    background: var(--primary-color);
    color: white;
}

.message.assistant .message-content {
    background: var(--background);
    border: 1px solid var(--border);
}

.message-time {
    font-size: 0.75rem;
    color: var(--text-secondary);
    padding: 0 0.5rem;
}

.message.assistant .message-content h3 {
    margin-bottom: 0.5rem;
    color: var(--text-primary);
}

.message.assistant .message-content ul {
    margin: 0.5rem 0;
    padding-left: 1.5rem;
}

.message.assistant .message-content code {
    background: rgba(0, 0, 0, 0.05);
    padding: 0.125rem 0.25rem;
    border-radius: 3px;
    font-family: 'Courier New', monospace;
    font-size: 0.875em;
}

.typing-indicator {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
}

.typing-indicator span {
    height: 8px;
    width: 8px;
    border-radius: 50%;
    background-color: var(--text-secondary);
    display: inline-block;
    animation: typing 1.4s infinite ease-in-out;
}

.typing-indicator span:nth-child(1) {
    animation-delay: -0.32s;
}

.typing-indicator span:nth-child(2) {
    animation-delay: -0.16s;
}

.typing-indicator span:nth-child(3) {
    animation-delay: 0;
}

@keyframes typing {
    0%, 80%, 100% {
        transform: scale(0.8);
        opacity: 0.5;
    }
    40% {
        transform: scale(1);
        opacity: 1;
    }
}

.input-container {
    padding: 1rem;
    border-top: 1px solid var(--border);
    display: flex;
    gap: 0.5rem;
}

#messageInput {
    flex: 1;
    padding: 0.75rem;
    border: 1px solid var(--border);
    border-radius: 4px;
    font-family: inherit;
    font-size: 0.875rem;
    resize: none;
}

#messageInput:focus {
    outline: none;
    border-color: var(--primary-color);
}

.summary-panel {
    width: 400px;
    display: flex;
    flex-direction: column;
    background: var(--surface);
    border-radius: 8px;
    box-shadow: var(--shadow-lg);
    overflow: hidden;
}

.summary-header {
    padding: 1rem;
    border-bottom: 1px solid var(--border);
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.summary-header h2 {
    font-size: 1.25rem;
}

.incident-summary {
    flex: 1;
    overflow-y: auto;
    padding: 1rem;
}

.empty-state {
    text-align: center;
    padding: 2rem;
    color: var(--text-secondary);
}

.hint {
    font-size: 0.875rem;
    color: var(--text-secondary);
    font-style: italic;
}

.incident-card {
    background: var(--background);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 1rem;
    margin-bottom: 1rem;
}

.incident-card:last-child {
    margin-bottom: 0;
}

.incident-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.75rem;
}

.severity-badge {
    padding: 0.25rem 0.75rem;
    border-radius: 12px;
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
}

.severity-low {
    background: #c6f6d5;
    color: #22543d;
}

.severity-medium {
    background: #feebc8;
    color: #7c2d12;
}

.severity-high {
    background: #fed7d7;
    color: #742a2a;
}

.severity-critical {
    background: #fc8181;
    color: #742a2a;
}

.incident-time {
    font-size: 0.75rem;
    color: var(--text-secondary);
}

.incident-section {
    margin-top: 0.75rem;
}

.incident-section h4 {
    font-size: 0.875rem;
    color: var(--text-primary);
    margin-bottom: 0.5rem;
}

.incident-section p,
.incident-section ul {
    font-size: 0.875rem;
    color: var(--text-secondary);
    line-height: 1.5;
}

.incident-section ul {
    list-style: none;
    padding-left: 0;
}

.incident-section li {
    padding: 0.25rem 0;
    padding-left: 1.25rem;
    position: relative;
}

.incident-section li::before {
    content: '→';
    position: absolute;
    left: 0;
    color: var(--primary-color);
}

.components-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
}

.component-tag {
    background: var(--surface);
    border: 1px solid var(--border);
    padding: 0.25rem 0.5rem;
    border-radius: 4px;
    font-size: 0.75rem;
}

.messages-container::-webkit-scrollbar,
.incident-summary::-webkit-scrollbar {
    width: 8px;
}

.messages-container::-webkit-scrollbar-track,
.incident-summary::-webkit-scrollbar-track {
    background: var(--background);
}

.messages-container::-webkit-scrollbar-thumb,
.incident-summary::-webkit-scrollbar-thumb {
    background: var(--border);
    border-radius: 4px;
}

.messages-container::-webkit-scrollbar-thumb:hover,
.incident-summary::-webkit-scrollbar-thumb:hover {
    background: var(--text-secondary);
}

@media (max-width: 768px) {
    .main-content {
        flex-direction: column;
    }

    .summary-panel {
        width: 100%;
        max-height: 300px;
    }

    .message {
        max-width: 95%;
    }
}`;

// JS content - embedded from public/app.js
// Note: This is a large file, so we'll import it dynamically or embed key parts
export const JS_CONTENT = `class IncidentTriageApp {
  constructor() {
    this.sessionId = null;
    this.ws = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000;
    this.init();
  }

  async init() {
    this.sessionId = this.getOrCreateSessionId();
    document.getElementById('sessionId').textContent = this.sessionId;
    this.setupEventListeners();
    this.connect();
    this.loadIncidents();
  }

  getOrCreateSessionId() {
    let sessionId = localStorage.getItem('incidentTriageSessionId');
    if (!sessionId) {
      sessionId = crypto.randomUUID();
      localStorage.setItem('incidentTriageSessionId', sessionId);
    }
    return sessionId;
  }

  createNewSession() {
    const newSessionId = crypto.randomUUID();
    localStorage.setItem('incidentTriageSessionId', newSessionId);
    this.sessionId = newSessionId;
    document.getElementById('sessionId').textContent = this.sessionId;
    this.clearMessages();
    this.clearIncidents();
    if (this.ws) {
      this.ws.close();
    }
    this.connect();
  }

  setupEventListeners() {
    const sendBtn = document.getElementById('sendBtn');
    const messageInput = document.getElementById('messageInput');
    sendBtn.addEventListener('click', () => this.sendMessage());
    messageInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.sendMessage();
      }
    });
    document.getElementById('newSessionBtn').addEventListener('click', () => {
      if (confirm('Create a new session? This will clear your current conversation.')) {
        this.createNewSession();
      }
    });
    document.getElementById('refreshSummaryBtn').addEventListener('click', () => {
      this.loadIncidents();
    });
  }

  connect() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const wsUrl = \`\${protocol}//\${host}/realtime?sessionId=\${this.sessionId}\`;
    try {
      this.ws = new WebSocket(wsUrl);
      this.setupWebSocketHandlers();
      this.updateConnectionStatus('connecting');
    } catch (error) {
      console.error('Failed to create WebSocket:', error);
      this.updateConnectionStatus('disconnected');
      this.scheduleReconnect();
    }
  }

  setupWebSocketHandlers() {
    this.ws.onopen = () => {
      console.log('WebSocket connected');
      this.updateConnectionStatus('connected');
      this.reconnectAttempts = 0;
    };
    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        this.handleWebSocketMessage(data);
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };
    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      this.updateConnectionStatus('error');
    };
    this.ws.onclose = () => {
      console.log('WebSocket closed');
      this.hideTypingIndicator();
      this.updateConnectionStatus('disconnected');
      this.scheduleReconnect();
    };
  }

  handleWebSocketMessage(data) {
    switch (data.type) {
      case 'connected':
        console.log('Session connected:', data.sessionId);
        this.requestIncidents();
        break;
      case 'response':
        // Hide typing indicator before showing response
        this.hideTypingIndicator();
        this.addMessage('assistant', data.content, data.timestamp);
        // Request updated incidents after receiving a response
        // (Backend should send them automatically, but this ensures we get them)
        setTimeout(() => this.requestIncidents(), 100);
        break;
      case 'incidents':
        this.updateIncidents(data.incidents);
        break;
      case 'conversation':
        this.updateConversation(data.messages);
        break;
      case 'error':
        // Hide typing indicator on error
        this.hideTypingIndicator();
        console.error('Server error:', data.message);
        this.addMessage('assistant', \`Error: \${data.message}\`, Date.now());
        break;
      default:
        console.warn('Unknown message type:', data.type);
    }
  }

  updateConnectionStatus(status) {
    const statusDot = document.getElementById('connectionStatus');
    const statusText = document.getElementById('statusText');
    statusDot.className = 'status-dot';
    switch (status) {
      case 'connected':
        statusDot.classList.add('connected');
        statusText.textContent = 'Connected';
        break;
      case 'connecting':
        statusText.textContent = 'Connecting...';
        break;
      case 'disconnected':
        statusDot.classList.add('disconnected');
        statusText.textContent = 'Disconnected';
        break;
      case 'error':
        statusDot.classList.add('disconnected');
        statusText.textContent = 'Error';
        break;
    }
  }

  scheduleReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
      console.log(\`Reconnecting in \${delay}ms (attempt \${this.reconnectAttempts}/\${this.maxReconnectAttempts})\`);
      setTimeout(() => {
        this.connect();
      }, delay);
    } else {
      console.error('Max reconnection attempts reached');
      this.updateConnectionStatus('disconnected');
    }
  }

  sendMessage() {
    const input = document.getElementById('messageInput');
    const message = input.value.trim();
    if (!message) return;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      alert('Not connected. Please wait for connection...');
      return;
    }
    this.addMessage('user', message, Date.now());
    input.value = '';
    
    // Show typing indicator
    this.showTypingIndicator();
    
    try {
      this.ws.send(JSON.stringify({
        type: 'message',
        content: message,
        timestamp: Date.now(),
      }));
    } catch (error) {
      console.error('Failed to send message:', error);
      this.hideTypingIndicator();
      this.addMessage('assistant', 'Failed to send message. Please try again.', Date.now());
    }
  }

  requestIncidents() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'get_incidents' }));
    }
  }

  async loadIncidents() {
    try {
      const response = await fetch(\`/session?sessionId=\${this.sessionId}\`);
      if (response.ok) {
        const data = await response.json();
        this.requestIncidents();
      }
    } catch (error) {
      console.error('Failed to load incidents:', error);
    }
  }

  addMessage(role, content, timestamp) {
    const messagesContainer = document.getElementById('messages');
    const welcomeMsg = messagesContainer.querySelector('.welcome-message');
    if (welcomeMsg) {
      welcomeMsg.remove();
    }
    const messageDiv = document.createElement('div');
    messageDiv.className = \`message \${role}\`;
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    if (role === 'assistant') {
      contentDiv.innerHTML = this.formatMessage(content);
    } else {
      contentDiv.textContent = content;
    }
    const timeDiv = document.createElement('div');
    timeDiv.className = 'message-time';
    timeDiv.textContent = new Date(timestamp).toLocaleTimeString();
    messageDiv.appendChild(contentDiv);
    messageDiv.appendChild(timeDiv);
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  formatMessage(content) {
    let formatted = content
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    formatted = formatted.replace(/^## (.*$)/gm, '<h3>$1</h3>');
    formatted = formatted.replace(/^### (.*$)/gm, '<h4>$1</h4>');
    formatted = formatted.replace(/\\*\\*(.*?)\\*\\*/g, '<strong>$1</strong>');
    formatted = formatted.replace(/\\*(.*?)\\*/g, '<em>$1</em>');
    formatted = formatted.replace(/^(\\d+)\\.\\s+(.*)$/gm, '<li>$2</li>');
    formatted = formatted.replace(/(<li>.*<\\/li>\\n?)+/g, '<ul>$&</ul>');
    formatted = formatted.replace(/\\n/g, '<br>');
    return formatted;
  }

  updateIncidents(incidents) {
    const summaryContainer = document.getElementById('incidentSummary');
    if (!incidents || incidents.length === 0) {
      summaryContainer.innerHTML = \`
        <div class="empty-state">
          <p>No incidents analyzed yet.</p>
          <p class="hint">Send logs to begin triage.</p>
        </div>
      \`;
      return;
    }
    // Sort incidents by timestamp (newest first)
    const sortedIncidents = [...incidents].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    // Show only the most recent incident in the summary panel
    const mostRecent = sortedIncidents[0];
    summaryContainer.innerHTML = this.renderIncident(mostRecent);
  }

  renderIncident(incident) {
    const time = new Date(incident.timestamp).toLocaleString();
    const severity = (incident.severity || 'medium').toUpperCase();
    return \`
      <div class="incident-card">
        <div class="incident-header">
          <span class="severity-badge severity-\${incident.severity}">\${severity}</span>
          <span class="incident-time">\${time}</span>
        </div>
        \${incident.components && incident.components.length > 0 ? \`
          <div class="incident-section">
            <h4>Components</h4>
            <div class="components-list">
              \${incident.components.map(comp => \`<span class="component-tag">\${comp}</span>\`).join('')}
            </div>
          </div>
        \` : ''}
        \${incident.suspected_cause ? \`
          <div class="incident-section">
            <h4>Suspected Cause</h4>
            <p>\${incident.suspected_cause}</p>
          </div>
        \` : ''}
        \${incident.suggested_steps && incident.suggested_steps.length > 0 ? \`
          <div class="incident-section">
            <h4>Suggested Steps</h4>
            <ul>
              \${incident.suggested_steps.map(step => \`<li>\${step}</li>\`).join('')}
            </ul>
          </div>
        \` : ''}
      </div>
    \`;
  }

  updateConversation(messages) {
    const messagesContainer = document.getElementById('messages');
    messagesContainer.innerHTML = '';
    messages.forEach(msg => {
      this.addMessage(msg.role, msg.content, msg.timestamp);
    });
  }

  clearMessages() {
    const messagesContainer = document.getElementById('messages');
    messagesContainer.innerHTML = \`
      <div class="welcome-message">
        <h3>Welcome to Incident Triage Assistant</h3>
        <p>Paste your error logs or incident description to begin triage analysis.</p>
      </div>
    \`;
  }

  clearIncidents() {
    const summaryContainer = document.getElementById('incidentSummary');
    summaryContainer.innerHTML = \`
      <div class="empty-state">
        <p>No incidents analyzed yet.</p>
        <p class="hint">Send logs to begin triage.</p>
      </div>
    \`;
  }

  showTypingIndicator() {
    // Remove any existing typing indicator first
    this.hideTypingIndicator();
    
    const messagesContainer = document.getElementById('messages');
    const welcomeMsg = messagesContainer.querySelector('.welcome-message');
    if (welcomeMsg) {
      welcomeMsg.remove();
    }
    
    const typingDiv = document.createElement('div');
    typingDiv.id = 'typing-indicator';
    typingDiv.className = 'message assistant';
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    contentDiv.innerHTML = \`
      <div class="typing-indicator">
        <span></span>
        <span></span>
        <span></span>
      </div>
    \`;
    
    typingDiv.appendChild(contentDiv);
    messagesContainer.appendChild(typingDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  hideTypingIndicator() {
    const typingIndicator = document.getElementById('typing-indicator');
    if (typingIndicator) {
      typingIndicator.remove();
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new IncidentTriageApp();
  });
} else {
  new IncidentTriageApp();
}`;
