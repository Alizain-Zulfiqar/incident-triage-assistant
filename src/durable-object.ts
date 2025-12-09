/**
 * Durable Object for managing session state and incident triage
 * 
 * This class handles:
 * - Conversation history storage
 * - Incident data persistence
 * - LLM integration for triage and explanations
 * - State management per session
 */

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface Incident {
  id: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  components: string[];
  suspected_cause: string;
  suggested_steps: string[];
  logs: string;
  description?: string;
  timestamp: number;
}

interface SessionState {
  conversation: Message[];
  incidents: Incident[];
  createdAt: number;
  lastAccessed: number;
}

export class SessionDO {
  private state: any; // DurableObjectState
  private env: Env;
  private sessionData: SessionState | null = null;

  constructor(state: any, env: Env) { // state: DurableObjectState
    this.state = state;
    this.env = env;
  }

  /**
   * Fetch handler for Durable Object
   * This enables RPC-style method calls
   */
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    // Handle different endpoints
    if (path === '/handleMessage' && request.method === 'POST') {
      const body = await request.json();
      const response = await this.handleMessage(body.message, body.userId);
      return new Response(JSON.stringify({ response }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (path === '/getIncidents' && request.method === 'GET') {
      const incidents = await this.getIncidents();
      return new Response(JSON.stringify({ incidents }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (path === '/getConversation' && request.method === 'GET') {
      const conversation = await this.getConversation();
      return new Response(JSON.stringify({ messages: conversation }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (path === '/getSummary' && request.method === 'GET') {
      const summary = await this.getSummary();
      return new Response(JSON.stringify(summary), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response('Not Found', { status: 404 });
  }

  /**
   * Initialize or load session state from storage
   */
  async initialize(): Promise<SessionState> {
    if (this.sessionData) {
      return this.sessionData;
    }

    const stored = await this.state.storage.get('session') as SessionState | undefined;
    if (stored) {
      this.sessionData = stored;
    } else {
      this.sessionData = {
        conversation: [],
        incidents: [],
        createdAt: Date.now(),
        lastAccessed: Date.now(),
      };
      await this.persist();
    }

    return this.sessionData!;
  }

  /**
   * Persist session state to durable storage
   */
  private async persist(): Promise<void> {
    if (this.sessionData) {
      this.sessionData.lastAccessed = Date.now();
      await this.state.storage.put('session', this.sessionData);
    }
  }

  /**
   * Handle incoming messages and route to appropriate handlers
   */
  async handleMessage(message: string, userId?: string): Promise<string> {
    await this.initialize();

    // Add user message to conversation
    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: message,
      timestamp: Date.now(),
    };
    this.sessionData!.conversation.push(userMessage);

    // Check if message contains logs (indicating a new incident to analyze)
    const hasLogs = this.containsLogs(message);
    const isQuestion = this.isQuestion(message);

    let response: string;

    if (hasLogs && !isQuestion) {
      // New logs detected: Create a new incident
      response = await this.performInitialTriage(message);
    } else if (this.sessionData!.incidents.length > 0) {
      // Follow-up question: Use stored context for comparisons and explanations
      response = await this.handleFollowUp(message);
    } else {
      // No incidents yet, ask for logs
      response = "Please paste your error logs or incident description to begin triage analysis.";
    }

    // Add assistant response to conversation
    const assistantMessage: Message = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: response,
      timestamp: Date.now(),
    };
    this.sessionData!.conversation.push(assistantMessage);

    await this.persist();
    return response;
  }

  /**
   * Check if message contains log-like content
   */
  private containsLogs(message: string): boolean {
    const logIndicators = [
      /error/i,
      /exception/i,
      /failed/i,
      /timeout/i,
      /\[.*\]/, // Log timestamps
      /ERROR|WARN|FATAL|CRITICAL/i,
      /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/, // ISO timestamp format
      /queue_depth|processing_rate|concurrency/i, // Common log metrics
    ];
    return logIndicators.some(pattern => pattern.test(message));
  }

  /**
   * Check if message is a question (not logs)
   */
  private isQuestion(message: string): boolean {
    const questionIndicators = [
      /^\s*(what|why|how|when|where|who|which|is|are|can|could|should|will|would|does|do|did)\s+/i,
      /\?[\s]*$/, // Ends with question mark
      /^[^]*\?[^]*$/, // Contains question mark (simple question)
    ];
    // If it's clearly a question without log patterns, treat as question
    const hasQuestionPattern = questionIndicators.some(pattern => pattern.test(message));
    const hasLogs = this.containsLogs(message);
    // It's a question if it has question patterns AND doesn't have log patterns
    return hasQuestionPattern && !hasLogs;
  }

  /**
   * Perform initial triage using Workers AI
   * Generates structured JSON with severity, components, suspected_cause, suggested_steps
   */
  private async performInitialTriage(logs: string): Promise<string> {
    // Check if AI is available before trying to use it
    if (!this.env.AI) {
      return this.createFallbackIncident(logs);
    }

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
}

Be specific and actionable. Focus on the most critical issues first.`;

    try {
      const aiResponse = await this.env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
        messages: [
          {
            role: 'system',
            content: 'You are an expert DevOps/SRE engineer specializing in incident triage and root cause analysis.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        max_tokens: 2000,
        temperature: 0.3, // Lower temperature for more consistent, structured output
      });

      const responseText = aiResponse.response || JSON.stringify(aiResponse);
      
      // Try to extract JSON from the response
      let incidentData: Partial<Incident>;
      try {
        // Look for JSON in the response
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          incidentData = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('No JSON found in response');
        }
      } catch (parseError) {
        // Fallback: create structured data from text response
        incidentData = {
          severity: this.extractSeverity(responseText),
          components: this.extractComponents(responseText),
          suspected_cause: responseText.substring(0, 500),
          suggested_steps: this.extractSteps(responseText),
        };
      }

      // Create incident record
      const incident: Incident = {
        id: crypto.randomUUID(),
        severity: (incidentData.severity as Incident['severity']) || 'medium',
        components: incidentData.components || [],
        suspected_cause: incidentData.suspected_cause || 'Unable to determine cause',
        suggested_steps: incidentData.suggested_steps || [],
        logs: logs.substring(0, 10000), // Limit log storage
        timestamp: Date.now(),
      };

      this.sessionData!.incidents.push(incident);
      await this.persist();

      // Format response for user
      return this.formatIncidentResponse(incident);
    } catch (error) {
      console.error('Triage error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      // If AI is not available, provide a smart fallback response
      if (errorMessage.includes('remote') || errorMessage.includes('AI') || errorMessage.includes('binding') || errorMessage.includes('needs to be run remotely')) {
        return this.createFallbackIncident(logs);
      }
      
      return `Error performing triage analysis: ${errorMessage}. Please try again.`;
    }
  }

  /**
   * Create a fallback incident using log analysis (no AI required)
   */
  private async createFallbackIncident(logs: string): Promise<string> {
    // Analyze logs with pattern matching
    const severity = this.extractSeverity(logs);
    const components = this.extractComponents(logs);
    const suspectedCause = this.analyzeLogsForCause(logs);
    const suggestedSteps = this.generateStepsFromLogs(logs);
    
    const incident: Incident = {
      id: crypto.randomUUID(),
      severity: severity,
      components: components.length > 0 ? components : ['Unknown'],
      suspected_cause: suspectedCause,
      suggested_steps: suggestedSteps,
      logs: logs.substring(0, 10000),
      timestamp: Date.now(),
    };
    
    this.sessionData!.incidents.push(incident);
    await this.persist();
    
    return `## Incident Triage Complete (Fallback Mode)

**Note:** Workers AI is not available. Analysis performed using pattern matching.

${this.formatIncidentResponse(incident)}

**To enable AI analysis:** Remove \`--local\` flag from package.json dev script or run \`wrangler dev\` without the local flag.`;
  }

  /**
   * Analyze logs to determine suspected cause
   */
  private analyzeLogsForCause(logs: string): string {
    const lower = logs.toLowerCase();
    
    if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('connection timeout')) {
      return 'Likely a connectivity or timeout issue. Check network connectivity, service availability, and timeout configurations.';
    }
    if (lower.includes('database') || lower.includes('sql') || lower.includes('query') || lower.includes('postgres') || lower.includes('mysql')) {
      return 'Database-related issue. Check query performance, connection pool status, database health, and resource usage.';
    }
    if (lower.includes('memory') || lower.includes('oom') || lower.includes('out of memory')) {
      return 'Memory/resource exhaustion. Check memory usage, resource limits, and consider scaling or optimizing resource consumption.';
    }
    if (lower.includes('permission') || lower.includes('access denied') || lower.includes('unauthorized') || lower.includes('forbidden')) {
      return 'Permission or authorization issue. Verify access controls, credentials, and IAM policies.';
    }
    if (lower.includes('404') || lower.includes('not found')) {
      return 'Resource not found. Check if the requested resource exists and verify routing/endpoint configurations.';
    }
    if (lower.includes('500') || lower.includes('internal server error')) {
      return 'Internal server error. Check application logs, server health, and recent code changes.';
    }
    if (lower.includes('503') || lower.includes('service unavailable')) {
      return 'Service unavailable. Check if dependent services are running and healthy.';
    }
    if (lower.includes('rate limit') || lower.includes('too many requests')) {
      return 'Rate limiting issue. Check rate limit configurations and consider adjusting limits or implementing backoff strategies.';
    }
    if (lower.includes('queue_depth') || lower.includes('queue depth') || lower.includes('queue backing up')) {
      if (lower.includes('exceeded') || lower.includes('threshold')) {
        return 'Queue depth has exceeded threshold limits, indicating messages are backing up faster than they can be processed. Check worker processing rate, message complexity, and downstream service health.';
      }
      if (lower.includes('processing_rate') && (lower.includes('decreasing') || lower.includes('decreased'))) {
        return 'Queue processing rate is declining while queue depth is increasing. This indicates a bottleneck in message processing. Check worker concurrency, processing time per message, and downstream dependencies.';
      }
      return 'Queue depth is increasing. Monitor processing rate and worker capacity. Consider scaling workers or investigating message processing bottlenecks.';
    }
    
    return 'Requires further investigation. Review the error logs for specific error patterns and check system metrics.';
  }

  /**
   * Generate debugging steps based on log analysis
   */
  private generateStepsFromLogs(logs: string): string[] {
    const steps: string[] = [];
    const lower = logs.toLowerCase();
    
    if (lower.includes('database') || lower.includes('sql')) {
      steps.push('Check database connection status and query performance metrics');
      steps.push('Review database logs for related errors and slow queries');
      steps.push('Verify database resource usage (CPU, memory, connection pool)');
      steps.push('Check for database locks or blocking queries');
    }
    if (lower.includes('timeout') || lower.includes('connection')) {
      steps.push('Check network connectivity between services');
      steps.push('Review timeout configurations and increase if necessary');
      steps.push('Monitor resource usage (CPU, memory) on affected services');
      steps.push('Verify DNS resolution and network routing');
    }
    if (lower.includes('memory') || lower.includes('oom')) {
      steps.push('Check current memory usage and limits');
      steps.push('Review recent changes that might increase memory consumption');
      steps.push('Consider scaling resources or optimizing memory usage');
      steps.push('Check for memory leaks in application code');
    }
    if (lower.includes('error') || lower.includes('exception') || lower.includes('failed')) {
      steps.push('Review the full error stack trace for root cause');
      steps.push('Check recent deployments or configuration changes');
      steps.push('Verify service dependencies are healthy and responding');
      steps.push('Review application logs for patterns or correlations');
    }
    if (lower.includes('404') || lower.includes('not found')) {
      steps.push('Verify the requested resource exists');
      steps.push('Check routing and endpoint configurations');
      steps.push('Review API documentation and request format');
    }
    if (lower.includes('500') || lower.includes('503')) {
      steps.push('Check application server logs for detailed errors');
      steps.push('Verify all service dependencies are operational');
      steps.push('Review recent code deployments or infrastructure changes');
      steps.push('Check system resource availability (CPU, memory, disk)');
    }
    if (lower.includes('queue_depth') || lower.includes('queue depth')) {
      steps.push('Check current queue depth and processing rate metrics');
      steps.push('Review worker concurrency settings and processing capacity');
      steps.push('Investigate message processing time - look for slow handlers or external API delays');
      steps.push('Verify downstream services are healthy and responding quickly');
      steps.push('Consider temporarily increasing worker instances to clear backlog');
      steps.push('Review message patterns - check for message size increases or complexity changes');
    }
    
    // Default steps if no specific patterns found
    if (steps.length === 0) {
      steps.push('Review error logs for specific error messages and patterns');
      steps.push('Check system metrics and resource usage (CPU, memory, network)');
      steps.push('Verify recent deployments or configuration changes');
      steps.push('Check service health and dependency status');
      steps.push('Review application logs for additional context');
    }
    
    return steps;
  }

  /**
   * Handle follow-up questions without AI (fallback mode)
   */
  private handleFollowUpFallback(question: string, incidents: Incident[]): string {
    const lowerQuestion = question.toLowerCase();
    
    if (incidents.length === 0) {
      return 'No incidents in your session yet. Please send error logs first to create an incident.';
    }
    
    const lastIncident = incidents[incidents.length - 1];
    
    // Answer common questions based on stored incident data
    if (lowerQuestion.includes('what') && (lowerQuestion.includes('first') || lowerQuestion.includes('start'))) {
      return `Based on your incident analysis, I recommend starting with:\n\n1. ${lastIncident.suggested_steps[0] || 'Review the error logs for specific patterns'}\n\nThis is typically the most critical step for a ${lastIncident.severity.toUpperCase()} severity incident affecting ${lastIncident.components.join(', ') || 'your system'}.`;
    }
    
    if (lowerQuestion.includes('severity') || lowerQuestion.includes('critical')) {
      const severityDesc = {
        low: 'Low severity incidents typically have minimal impact and can be addressed during normal operations.',
        medium: 'Medium severity incidents may affect some users or services but don\'t cause complete outages.',
        high: 'High severity incidents significantly impact service availability or performance.',
        critical: 'Critical severity incidents cause complete service outages and require immediate attention.'
      };
      return `Your incident is classified as **${lastIncident.severity.toUpperCase()}** severity.\n\n${severityDesc[lastIncident.severity] || 'Review the incident details for more information.'}`;
    }
    
    if (lowerQuestion.includes('cause') || lowerQuestion.includes('why')) {
      return `**Suspected Cause:**\n${lastIncident.suspected_cause}\n\n**Affected Components:** ${lastIncident.components.join(', ')}\n\nFor more details, review the incident logs and suggested debugging steps.`;
    }
    
    if (lowerQuestion.includes('step') || lowerQuestion.includes('debug') || lowerQuestion.includes('fix')) {
      return `**Recommended Debugging Steps:**\n\n${lastIncident.suggested_steps.map((step, idx) => `${idx + 1}. ${step}`).join('\n')}\n\nThese steps are prioritized for your ${lastIncident.severity.toUpperCase()} severity incident.`;
    }
    
    if (lowerQuestion.includes('compare') && incidents.length > 1) {
      const comparison = incidents.map((inc, idx) => 
        `**Incident ${idx + 1}:**\n- Severity: ${inc.severity}\n- Components: ${inc.components.join(', ')}\n- Cause: ${inc.suspected_cause.substring(0, 100)}...`
      ).join('\n\n');
      return `**Incident Comparison:**\n\n${comparison}\n\nAll incidents are stored in your session. Review the incident summary panel for full details.`;
    }
    
    // Default response
    return `Based on your ${incidents.length} incident(s), here's what I found:\n\n**Most Recent Incident:**\n- Severity: ${lastIncident.severity.toUpperCase()}\n- Components: ${lastIncident.components.join(', ')}\n- Suspected Cause: ${lastIncident.suspected_cause}\n\n**Suggested Next Steps:**\n${lastIncident.suggested_steps.slice(0, 3).map((step, idx) => `${idx + 1}. ${step}`).join('\n')}\n\n*Note: AI analysis is not available. For detailed analysis, enable Workers AI by removing the \`--local\` flag.*`;
  }

  /**
   * Handle follow-up questions using stored incident context
   */
  private async handleFollowUp(question: string): Promise<string> {
    const recentIncidents = this.sessionData!.incidents.slice(-3); // Use last 3 incidents for context
    
    const incidentsContext = recentIncidents.map((inc, idx) => 
      `Incident ${idx + 1}:
- Severity: ${inc.severity}
- Components: ${inc.components.join(', ')}
- Suspected Cause: ${inc.suspected_cause}
- Suggested Steps: ${inc.suggested_steps.join('; ')}
- Logs Preview: ${inc.logs.substring(0, 500)}...`
    ).join('\n\n');

    const prompt = `You are an expert DevOps/SRE engineer helping with incident analysis. The user has the following incident(s) in their session:

${incidentsContext}

User Question: ${question}

Provide a helpful, technical answer based on the incident context. If the question involves comparing incidents, highlight similarities and differences. Be specific and actionable.`;

    // Check if AI is available
    if (!this.env.AI) {
      return this.handleFollowUpFallback(question, recentIncidents);
    }

    try {
      const aiResponse = await this.env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
        messages: [
          {
            role: 'system',
            content: 'You are an expert DevOps/SRE engineer providing technical guidance on incident analysis and debugging.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        max_tokens: 1500,
        temperature: 0.5,
      });

      return aiResponse.response || JSON.stringify(aiResponse);
    } catch (error) {
      console.error('Follow-up error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      // If AI is not available, use fallback
      if (errorMessage.includes('remote') || errorMessage.includes('AI') || errorMessage.includes('binding') || errorMessage.includes('needs to be run remotely')) {
        return this.handleFollowUpFallback(question, recentIncidents);
      }
      
      return `Error processing your question: ${errorMessage}. Please try again.`;
    }
  }

  /**
   * Format incident response for display
   */
  private formatIncidentResponse(incident: Incident): string {
    return `## Incident Triage Complete

**Severity:** ${incident.severity.toUpperCase()}
**Affected Components:** ${incident.components.join(', ') || 'Unknown'}

**Suspected Cause:**
${incident.suspected_cause}

**Recommended Debugging Steps:**
${incident.suggested_steps.map((step, idx) => `${idx + 1}. ${step}`).join('\n')}

Incident ID: ${incident.id}
Time: ${new Date(incident.timestamp).toLocaleString()}`;
  }

  /**
   * Extract severity from text (fallback method)
   */
  private extractSeverity(text: string): Incident['severity'] {
    const lower = text.toLowerCase();
    
    // Check for critical indicators
    if (lower.includes('critical') || lower.includes('fatal') || lower.includes('outage')) return 'critical';
    
    // Check for high severity indicators
    if (lower.includes('high') || lower.includes('severe')) return 'high';
    
    // Queue depth issues - check for threshold exceeded, processing rate decline
    if (lower.includes('queue_depth') || lower.includes('queue depth')) {
      if (lower.includes('exceeded') || lower.includes('threshold') || lower.includes('alert')) {
        // Check if processing rate is declining
        if (lower.includes('processing_rate') || lower.includes('decreasing') || lower.includes('decreased')) {
          return 'high'; // Queue backing up + processing slowing = high severity
        }
        return 'medium'; // Queue depth issue but processing stable
      }
      return 'medium';
    }
    
    // Error patterns
    if (lower.includes('error') || lower.includes('exception')) {
      // If it's a WARN level, treat as medium; ERROR as high
      if (lower.includes('warn')) return 'medium';
      return 'high';
    }
    
    if (lower.includes('medium') || lower.includes('moderate')) return 'medium';
    
    return 'low';
  }

  /**
   * Extract components from text (fallback method)
   */
  private extractComponents(text: string): string[] {
    const components: string[] = [];
    const commonComponents = ['database', 'api', 'cache', 'queue', 'worker', 'frontend', 'backend', 'auth'];
    const lower = text.toLowerCase();
    commonComponents.forEach(comp => {
      if (lower.includes(comp)) components.push(comp);
    });
    return components.length > 0 ? components : ['Unknown'];
  }

  /**
   * Extract steps from text (fallback method)
   */
  private extractSteps(text: string): string[] {
    const steps: string[] = [];
    const lines = text.split('\n');
    for (const line of lines) {
      if (/^\d+\.|^[-*]/.test(line.trim())) {
        steps.push(line.trim().replace(/^\d+\.|^[-*]\s*/, ''));
      }
    }
    return steps.length > 0 ? steps : ['Review logs for additional context', 'Check system metrics', 'Verify recent deployments'];
  }

  /**
   * Get conversation history
   */
  async getConversation(): Promise<Message[]> {
    await this.initialize();
    return this.sessionData!.conversation;
  }

  /**
   * Get all incidents
   */
  async getIncidents(): Promise<Incident[]> {
    await this.initialize();
    return this.sessionData!.incidents;
  }

  /**
   * Get session summary
   */
  async getSummary(): Promise<{ conversationCount: number; incidentCount: number; lastIncident?: Incident }> {
    await this.initialize();
    return {
      conversationCount: this.sessionData!.conversation.length,
      incidentCount: this.sessionData!.incidents.length,
      lastIncident: this.sessionData!.incidents[this.sessionData!.incidents.length - 1],
    };
  }
}

