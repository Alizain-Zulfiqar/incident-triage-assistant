/**
 * Frontend Application
 * 
 * Handles:
 * - Session ID generation and localStorage persistence
 * - WebSocket connection to Worker
 * - Message sending and receiving
 * - UI updates for chat and incident summary
 */

class IncidentTriageApp {
  constructor() {
    this.sessionId = null;
    this.ws = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000;
    
    this.init();
  }

  /**
   * Initialize the application
   */
  async init() {
    // Load or generate session ID
    this.sessionId = this.getOrCreateSessionId();
    document.getElementById('sessionId').textContent = this.sessionId;

    // Set up event listeners
    this.setupEventListeners();

    // Connect to WebSocket
    this.connect();

    // Load initial incidents if any
    this.loadIncidents();
  }

  /**
   * Get session ID from localStorage or generate new one
   */
  getOrCreateSessionId() {
    let sessionId = localStorage.getItem('incidentTriageSessionId');
    if (!sessionId) {
      sessionId = crypto.randomUUID();
      localStorage.setItem('incidentTriageSessionId', sessionId);
    }
    return sessionId;
  }

  /**
   * Create a new session
   */
  createNewSession() {
    const newSessionId = crypto.randomUUID();
    localStorage.setItem('incidentTriageSessionId', newSessionId);
    this.sessionId = newSessionId;
    document.getElementById('sessionId').textContent = this.sessionId;
    
    // Clear UI
    this.clearMessages();
    this.clearIncidents();
    
    // Reconnect with new session
    if (this.ws) {
      this.ws.close();
    }
    this.connect();
  }

  /**
   * Set up event listeners
   */
  setupEventListeners() {
    // Send button
    const sendBtn = document.getElementById('sendBtn');
    const messageInput = document.getElementById('messageInput');

    sendBtn.addEventListener('click', () => this.sendMessage());
    
    messageInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.sendMessage();
      }
    });

    // New session button
    document.getElementById('newSessionBtn').addEventListener('click', () => {
      if (confirm('Create a new session? This will clear your current conversation.')) {
        this.createNewSession();
      }
    });

    // Refresh summary button
    document.getElementById('refreshSummaryBtn').addEventListener('click', () => {
      this.loadIncidents();
    });
  }

  /**
   * Connect to WebSocket
   */
  connect() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    
    // In development, connect to local worker
    // In production, connect to deployed worker
    const wsUrl = `${protocol}//${host}/realtime?sessionId=${this.sessionId}`;
    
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

  /**
   * Set up WebSocket event handlers
   */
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
      this.updateConnectionStatus('disconnected');
      this.scheduleReconnect();
    };
  }

  /**
   * Handle incoming WebSocket messages
   */
  handleWebSocketMessage(data) {
    switch (data.type) {
      case 'connected':
        console.log('Session connected:', data.sessionId);
        // Request current incidents
        this.requestIncidents();
        break;

      case 'response':
        this.addMessage('assistant', data.content, data.timestamp);
        break;

      case 'incidents':
        this.updateIncidents(data.incidents);
        break;

      case 'conversation':
        this.updateConversation(data.messages);
        break;

      case 'error':
        console.error('Server error:', data.message);
        this.addMessage('assistant', `Error: ${data.message}`, Date.now());
        break;

      default:
        console.warn('Unknown message type:', data.type);
    }
  }

  /**
   * Update connection status UI
   */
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

  /**
   * Schedule reconnection attempt
   */
  scheduleReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
      console.log(`Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
      
      setTimeout(() => {
        this.connect();
      }, delay);
    } else {
      console.error('Max reconnection attempts reached');
      this.updateConnectionStatus('disconnected');
    }
  }

  /**
   * Send message to server
   */
  sendMessage() {
    const input = document.getElementById('messageInput');
    const message = input.value.trim();

    if (!message) return;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      alert('Not connected. Please wait for connection...');
      return;
    }

    // Add user message to UI immediately
    this.addMessage('user', message, Date.now());

    // Clear input
    input.value = '';

    // Send to server
    try {
      this.ws.send(JSON.stringify({
        type: 'message',
        content: message,
        timestamp: Date.now(),
      }));
    } catch (error) {
      console.error('Failed to send message:', error);
      this.addMessage('assistant', 'Failed to send message. Please try again.', Date.now());
    }
  }

  /**
   * Request incidents from server
   */
  requestIncidents() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'get_incidents' }));
    }
  }

  /**
   * Load incidents via HTTP fallback
   */
  async loadIncidents() {
    try {
      const response = await fetch(`/session?sessionId=${this.sessionId}`);
      if (response.ok) {
        const data = await response.json();
        // Note: HTTP endpoint returns summary, not full incidents
        // Use WebSocket for full incident data
        this.requestIncidents();
      }
    } catch (error) {
      console.error('Failed to load incidents:', error);
    }
  }

  /**
   * Add message to chat UI
   */
  addMessage(role, content, timestamp) {
    const messagesContainer = document.getElementById('messages');
    
    // Remove welcome message if present
    const welcomeMsg = messagesContainer.querySelector('.welcome-message');
    if (welcomeMsg) {
      welcomeMsg.remove();
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    
    // Parse markdown-like formatting for assistant messages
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

    // Scroll to bottom
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  /**
   * Format message content (basic markdown support)
   */
  formatMessage(content) {
    // Escape HTML first
    let formatted = content
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Convert markdown-style headers
    formatted = formatted.replace(/^## (.*$)/gm, '<h3>$1</h3>');
    formatted = formatted.replace(/^### (.*$)/gm, '<h4>$1</h4>');
    formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');
    
    // Convert numbered lists
    formatted = formatted.replace(/^(\d+)\.\s+(.*)$/gm, '<li>$2</li>');
    
    // Wrap consecutive list items in ul tags
    formatted = formatted.replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>');
    
    // Convert line breaks
    formatted = formatted.replace(/\n/g, '<br>');

    return formatted;
  }

  /**
   * Update incidents in summary panel
   */
  updateIncidents(incidents) {
    const summaryContainer = document.getElementById('incidentSummary');
    
    if (!incidents || incidents.length === 0) {
      summaryContainer.innerHTML = `
        <div class="empty-state">
          <p>No incidents analyzed yet.</p>
          <p class="hint">Send logs to begin triage.</p>
        </div>
      `;
      return;
    }

    summaryContainer.innerHTML = incidents.map(incident => this.renderIncident(incident)).join('');
  }

  /**
   * Render incident card
   */
  renderIncident(incident) {
    const time = new Date(incident.timestamp).toLocaleString();
    
    return `
      <div class="incident-card">
        <div class="incident-header">
          <span class="severity-badge severity-${incident.severity}">${incident.severity}</span>
          <span class="incident-time">${time}</span>
        </div>
        
        ${incident.components && incident.components.length > 0 ? `
          <div class="incident-section">
            <h4>Components</h4>
            <div class="components-list">
              ${incident.components.map(comp => `<span class="component-tag">${comp}</span>`).join('')}
            </div>
          </div>
        ` : ''}
        
        ${incident.suspected_cause ? `
          <div class="incident-section">
            <h4>Suspected Cause</h4>
            <p>${incident.suspected_cause}</p>
          </div>
        ` : ''}
        
        ${incident.suggested_steps && incident.suggested_steps.length > 0 ? `
          <div class="incident-section">
            <h4>Suggested Steps</h4>
            <ul>
              ${incident.suggested_steps.map(step => `<li>${step}</li>`).join('')}
            </ul>
          </div>
        ` : ''}
      </div>
    `;
  }

  /**
   * Update conversation history
   */
  updateConversation(messages) {
    const messagesContainer = document.getElementById('messages');
    messagesContainer.innerHTML = '';
    
    messages.forEach(msg => {
      this.addMessage(msg.role, msg.content, msg.timestamp);
    });
  }

  /**
   * Clear messages
   */
  clearMessages() {
    const messagesContainer = document.getElementById('messages');
    messagesContainer.innerHTML = `
      <div class="welcome-message">
        <h3>Welcome to Incident Triage Assistant</h3>
        <p>Paste your error logs or incident description to begin triage analysis.</p>
      </div>
    `;
  }

  /**
   * Clear incidents
   */
  clearIncidents() {
    const summaryContainer = document.getElementById('incidentSummary');
    summaryContainer.innerHTML = `
      <div class="empty-state">
        <p>No incidents analyzed yet.</p>
        <p class="hint">Send logs to begin triage.</p>
      </div>
    `;
  }
}

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new IncidentTriageApp();
  });
} else {
  new IncidentTriageApp();
}

