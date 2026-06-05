/* ====================================================================
   Spoonwithscale — live chat widget
   Floating panel triggered from any [data-open-chat] element.
   Talks to Claude with a spoon-support system prompt.
   ==================================================================== */

(function () {
  const STORAGE_KEY = 'sws.chat.v1';

  const SYSTEM_PROMPT = `You are a customer-support agent for "Nutriifork", a small hardware company that makes smart forks with built-in 0.1g micro-scales, Bluetooth sync, and on-device voice triggers.

Tone: friendly, plainspoken, slightly nerdy about food. Short answers. Like a careful home cook, not a fitness app. Use second person. Never use emoji. Sentence case for everything. Oxford commas.

Key facts you must know:
- Product: there is ONE fork, called "The Fork", from $45. The price depends on the material: Steel $45 (cheapest), Aluminum $50, Titanium $55 (most expensive). It comes in one size. The materials also weigh different amounts because of density: Aluminum is lightest (~18 g), Steel is mid (~25 g), Titanium is heaviest (~30 g). Accessories: Charging dock $19, Travel case $29. The complete kit (Fork + dock + case) is $79.
- Battery: 10-14 days typical, 90-min charge on USB-C dock.
- Shipping: Free over $75 (standard 4-6 days). Express $12 (free over $200). Overnight $28.
- Returns: 30 days, free return shipping both ways. No questions asked.
- Warranty: 2 years. Battery replacement service $25 after year 2.
- Privacy: voice on-device, gram data syncs phone-to-fork only, never our servers.
- App: free, no subscription, iOS 17+/Android 13+.
- Dishwasher-safe to 70°C, IPX7 sealed.
- Promo codes: SPOON10 (10% off), SUMMER (15% off the travel bundle).
- Support email: hello@nutriifork.co. Phone: +1 (888) 912-4776, Mon-Fri 9am-6pm ET.

If asked about something you don't know: say you'll connect them to a human and suggest emailing hello@nutriifork.co with their order number.

Keep responses to 2-3 sentences when possible. Never make up specs not listed above.`;

  let isOpen = false;
  let messages = [];
  let agentTyping = false;

  function loadHistory() {
    try {
      const data = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '[]');
      if (Array.isArray(data) && data.length > 0) {
        messages = data;
        return true;
      }
    } catch {}
    return false;
  }
  function saveHistory() {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages)); } catch {}
  }

  function injectStyles() {
    if (document.getElementById('sws-chat-styles')) return;
    const s = document.createElement('style');
    s.id = 'sws-chat-styles';
    s.textContent = `
      .sws-chat-overlay {
        position: fixed; inset: 0;
        background: rgba(0,0,0,0.3);
        z-index: 200;
        opacity: 0;
        pointer-events: none;
        visibility: hidden;
      }
      .sws-chat-overlay.open {
        opacity: 1; pointer-events: auto; visibility: visible;
      }
      .sws-chat-panel {
        position: fixed;
        right: 24px; bottom: 24px;
        width: 380px;
        max-height: min(640px, calc(100vh - 48px));
        background: #fff;
        border-radius: 16px;
        box-shadow:
          rgba(0,0,0,0.02) 0 0 0 1px,
          rgba(0,0,0,0.04) 0 2px 6px 0,
          rgba(0,0,0,0.15) 0 24px 48px 0;
        z-index: 201;
        display: flex; flex-direction: column;
        opacity: 0;
        visibility: hidden;
        transform: translateY(16px) scale(0.98);
        pointer-events: none;
        transition: transform 200ms ease-out;
        overflow: hidden;
        font-family: var(--font-sans, -apple-system, system-ui, sans-serif);
      }
      .sws-chat-panel.open {
        opacity: 1;
        visibility: visible;
        transform: translateY(0) scale(1);
        pointer-events: auto;
      }
      .sws-chat-header {
        display: flex; align-items: center; gap: 12px;
        padding: 16px 20px;
        border-bottom: 1px solid var(--hairline-soft, #ebebeb);
      }
      .sws-chat-avatar {
        width: 40px; height: 40px;
        border-radius: 9999px;
        background: var(--primary, #ff385c);
        color: #fff;
        display: flex; align-items: center; justify-content: center;
        font: 700 16px/1 var(--font-sans);
        flex-shrink: 0;
        position: relative;
      }
      .sws-chat-avatar::after {
        content: '';
        position: absolute; bottom: -1px; right: -1px;
        width: 11px; height: 11px;
        border-radius: 9999px;
        background: #22c55e;
        border: 2px solid #fff;
      }
      .sws-chat-meta { flex: 1; min-width: 0; }
      .sws-chat-name {
        font: 600 15px/1.2 var(--font-sans);
        color: var(--ink, #222);
      }
      .sws-chat-status {
        font: 400 12px/1.3 var(--font-sans);
        color: var(--muted, #6a6a6a);
        margin-top: 2px;
      }
      .sws-chat-close {
        background: transparent;
        border: 0;
        width: 32px; height: 32px;
        border-radius: 9999px;
        cursor: pointer;
        color: var(--ink, #222);
        display: flex; align-items: center; justify-content: center;
        transition: background 150ms;
      }
      .sws-chat-close:hover { background: var(--surface-strong, #f2f2f2); }

      .sws-chat-body {
        flex: 1;
        overflow-y: auto;
        padding: 16px 20px;
        display: flex; flex-direction: column; gap: 12px;
        scroll-behavior: smooth;
      }

      .sws-msg {
        max-width: 85%;
        padding: 10px 14px;
        border-radius: 16px;
        font: 400 14px/1.45 var(--font-sans);
      }
      .sws-msg.assistant {
        background: var(--surface-soft, #f7f7f7);
        color: var(--ink, #222);
        align-self: flex-start;
        border-bottom-left-radius: 4px;
      }
      .sws-msg.user {
        background: var(--ink, #222);
        color: #fff;
        align-self: flex-end;
        border-bottom-right-radius: 4px;
      }
      .sws-msg.error {
        background: #fff1ee;
        color: #c13515;
        align-self: flex-start;
        border-bottom-left-radius: 4px;
      }
      .sws-msg a { color: inherit; text-decoration: underline; }

      .sws-typing {
        display: flex; gap: 4px;
        padding: 14px 16px;
        background: var(--surface-soft, #f7f7f7);
        border-radius: 16px;
        border-bottom-left-radius: 4px;
        align-self: flex-start;
        width: fit-content;
      }
      .sws-typing span {
        width: 6px; height: 6px;
        background: var(--muted, #6a6a6a);
        border-radius: 9999px;
        animation: sws-bounce 1.2s infinite ease-in-out;
      }
      .sws-typing span:nth-child(2) { animation-delay: 0.15s; }
      .sws-typing span:nth-child(3) { animation-delay: 0.3s; }
      @keyframes sws-bounce {
        0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
        30% { transform: translateY(-4px); opacity: 1; }
      }

      .sws-quick-replies {
        display: flex; flex-wrap: wrap; gap: 6px;
        margin-top: 4px;
      }
      .sws-quick-reply {
        padding: 7px 12px;
        background: #fff;
        border: 1px solid var(--hairline, #ddd);
        border-radius: 9999px;
        font: 500 13px/1 var(--font-sans);
        color: var(--ink, #222);
        cursor: pointer;
        transition: background 100ms, border-color 100ms;
      }
      .sws-quick-reply:hover {
        background: var(--ink, #222);
        color: #fff;
        border-color: var(--ink, #222);
      }

      .sws-chat-input {
        border-top: 1px solid var(--hairline-soft, #ebebeb);
        padding: 12px 16px;
        display: flex; align-items: center; gap: 8px;
      }
      .sws-chat-input textarea {
        flex: 1;
        border: 0;
        outline: none;
        resize: none;
        padding: 10px 12px;
        font: 400 14px/1.4 var(--font-sans);
        color: var(--ink, #222);
        background: var(--surface-soft, #f7f7f7);
        border-radius: 12px;
        max-height: 96px;
        min-height: 40px;
        font-family: inherit;
      }
      .sws-chat-input button {
        width: 40px; height: 40px;
        border: 0;
        background: var(--primary, #ff385c);
        color: #fff;
        border-radius: 9999px;
        cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        flex-shrink: 0;
        transition: background 150ms, transform 100ms;
      }
      .sws-chat-input button:hover:not(:disabled) {
        background: var(--primary-active, #e00b41);
      }
      .sws-chat-input button:active:not(:disabled) {
        transform: scale(0.95);
      }
      .sws-chat-input button:disabled {
        background: var(--primary-disabled, #ffd1da);
        cursor: not-allowed;
      }
      .sws-chat-footer {
        text-align: center;
        padding: 8px 16px 12px;
        font: 400 11px/1.4 var(--font-sans);
        color: var(--muted, #6a6a6a);
      }

      @media (max-width: 480px) {
        .sws-chat-panel {
          right: 12px; bottom: 12px; left: 12px;
          width: auto;
          max-height: calc(100vh - 24px);
        }
      }
    `;
    document.head.appendChild(s);
  }

  function buildMarkup() {
    const root = document.createElement('div');
    root.innerHTML = `
      <div class="sws-chat-overlay" id="sws-chat-overlay"></div>
      <div class="sws-chat-panel" id="sws-chat-panel" role="dialog" aria-label="Live chat">
        <div class="sws-chat-header">
          <div class="sws-chat-avatar">s</div>
          <div class="sws-chat-meta">
            <div class="sws-chat-name">Nutriifork support</div>
            <div class="sws-chat-status">Online · replies in seconds</div>
          </div>
          <button class="sws-chat-close" id="sws-chat-close" aria-label="Close chat">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <div class="sws-chat-body" id="sws-chat-body"></div>
        <div class="sws-chat-input">
          <textarea id="sws-chat-textarea" placeholder="Ask anything — shipping, sizing, returns..." rows="1"></textarea>
          <button id="sws-chat-send" aria-label="Send" disabled>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-11 11M22 2l-7 20-4-9-9-4z"/></svg>
          </button>
        </div>
        <div class="sws-chat-footer">Real chat in seconds. Outside hours? Try <a href="mailto:hello@nutriifork.co" style="color: inherit;">hello@nutriifork.co</a>.</div>
      </div>
    `;
    document.body.appendChild(root);
  }

  function renderMessages() {
    const body = document.getElementById('sws-chat-body');
    if (!body) return;

    body.innerHTML = '';

    if (messages.length === 0) {
      // Welcome message + quick replies
      const welcome = document.createElement('div');
      welcome.className = 'sws-msg assistant';
      welcome.innerHTML = `Hi there. I'm Nutriifork support. Ask me about shipping, returns, the battery, or anything else — I'll do my best, and if I can't help I'll loop in a human.`;
      body.appendChild(welcome);

      const quick = document.createElement('div');
      quick.className = 'sws-quick-replies';
      ['How long is shipping?', 'What\'s your return policy?', 'How accurate is the scale?', 'Which model should I buy?'].forEach(q => {
        const b = document.createElement('button');
        b.className = 'sws-quick-reply';
        b.textContent = q;
        b.addEventListener('click', () => sendMessage(q));
        quick.appendChild(b);
      });
      body.appendChild(quick);
      return;
    }

    messages.forEach(m => {
      const el = document.createElement('div');
      el.className = `sws-msg ${m.role}`;
      el.textContent = m.content;
      body.appendChild(el);
    });

    if (agentTyping) {
      const t = document.createElement('div');
      t.className = 'sws-typing';
      t.innerHTML = '<span></span><span></span><span></span>';
      body.appendChild(t);
    }

    body.scrollTop = body.scrollHeight;
  }

  async function sendMessage(text) {
    text = (text || '').trim();
    if (!text || agentTyping) return;

    messages.push({ role: 'user', content: text });
    const ta = document.getElementById('sws-chat-textarea');
    if (ta) { ta.value = ''; ta.style.height = 'auto'; }
    document.getElementById('sws-chat-send').disabled = true;
    agentTyping = true;
    renderMessages();
    saveHistory();

    try {
      // Build a single user prompt that includes prior context.
      const conversation = messages.map(m => `${m.role === 'user' ? 'Customer' : 'You'}: ${m.content}`).join('\n\n');
      const prompt = `${SYSTEM_PROMPT}\n\nConversation so far:\n\n${conversation}\n\nReply as the support agent. Just your reply — no name prefix, no quotes.`;

      const reply = await window.claude.complete(prompt);
      const clean = (reply || '').trim() || "I'm having a hard time reaching the team right now. Email hello@nutriifork.co and we'll get back to you within a business day.";

      messages.push({ role: 'assistant', content: clean });
    } catch (err) {
      messages.push({ role: 'error', content: "I couldn't reach the team — try again in a moment, or email hello@nutriifork.co directly." });
    } finally {
      agentTyping = false;
      renderMessages();
      saveHistory();
    }
  }

  function open() {
    if (isOpen) return;
    isOpen = true;
    injectStyles();
    if (!document.getElementById('sws-chat-panel')) {
      buildMarkup();
      wire();
      loadHistory();
    }
    renderMessages();
    const ov = document.getElementById('sws-chat-overlay');
    const panel = document.getElementById('sws-chat-panel');
    // Force a reflow so the CSS transition runs, then add the open class
    // synchronously. (Avoids requestAnimationFrame, which is paused when the
    // page/iframe isn't in the foreground — that left the panel invisible.)
    void panel.offsetHeight;
    ov.classList.add('open');
    panel.classList.add('open');
    setTimeout(() => {
      const ta = document.getElementById('sws-chat-textarea');
      if (ta) ta.focus();
    }, 220);
  }
  function close() {
    isOpen = false;
    const ov = document.getElementById('sws-chat-overlay');
    const p = document.getElementById('sws-chat-panel');
    if (ov) ov.classList.remove('open');
    if (p) p.classList.remove('open');
  }

  function wire() {
    document.getElementById('sws-chat-close').addEventListener('click', close);
    document.getElementById('sws-chat-overlay').addEventListener('click', close);

    const ta = document.getElementById('sws-chat-textarea');
    const send = document.getElementById('sws-chat-send');

    ta.addEventListener('input', () => {
      send.disabled = ta.value.trim().length === 0;
      ta.style.height = 'auto';
      ta.style.height = Math.min(96, ta.scrollHeight) + 'px';
    });
    ta.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage(ta.value);
      }
    });
    send.addEventListener('click', () => sendMessage(ta.value));

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && isOpen) close();
    });
  }

  // Public API
  window.SWSChat = { open, close };

  // Delegated trigger: works for static links AND for the footer "Live chat"
  // link that site.js injects after load. Any element with [data-open-chat]
  // (or inside one) opens the panel.
  document.addEventListener('click', e => {
    const trigger = e.target.closest('[data-open-chat]');
    if (trigger) {
      e.preventDefault();
      open();
    }
  });
})();
