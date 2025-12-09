/**
 * Pages Functions Worker (optional)
 * 
 * This file can be used if you want to add serverless functions
 * to your Pages deployment. For this project, the main Worker
 * handles all backend logic, so this file is optional.
 * 
 * If deploying Pages separately, you may want to proxy requests
 * to the Worker here.
 */

export default {
  async fetch(request, env, ctx) {
    // Optional: Proxy API requests to Worker
    // For now, frontend connects directly to Worker via WebSocket
    return new Response('Pages Functions', { status: 200 });
  },
};

