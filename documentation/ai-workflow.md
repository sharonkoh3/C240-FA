# AI Workflow

## Purpose

This document explains how The Global Classroom AI assistant receives student questions, grounds responses in approved trip data, and safely delivers answers through n8n and Gemini (via OpenRouter).

## End-to-End User & System Flow

1. The student opens `assistant.html` (or jumps directly from `trip-details.html` or `compare.html`).
2. The student selects a specific trip or **All Trips (Compare / General)** and submits a question.
3. `js/assistant.js` displays a typing indicator (`Thinking…`) and sends a `POST` request to the n8n Production Webhook containing `{ message, tripId, history, trips }`.
4. **Node 1 (Webhook):** Receives the request with CORS enabled.
5. **Node 2 (`Prepare Prompt & Context`):**
   - Validates that the message is non-empty.
   - Scans for emergency/safety keywords (e.g., lost passport, medical issue, missed group/flight) and sets `isEmergency: true/false`.
   - Selects either the chosen trip object or all trips (for comparison/general queries).
   - Attaches the last 6 conversation turns (`history`) and the 12-rule System Prompt.
6. **Node 3 (`HTTP Request` → OpenRouter / Gemini):** Sends the system prompt and grounded trip context to Gemini (`temperature: 0.2`, `max_tokens: 1500`) to prevent hallucination and ensure complete replies.
7. **Node 4 (`Format Output`):** Extracts the AI reply text and returns `{ reply, isEmergency, tripId }`.
8. **Node 5 (`Respond to Webhook`):** Sends the JSON response back to `js/assistant.js`.
9. `js/assistant.js` renders the reply (styled in red if `isEmergency` is `true`) along with **Helpful? 👍 Yes / 👎 No** feedback buttons.

## System Components

- **Website (`assistant.html`, `js/assistant.js`, `css/style.css`):** Responsive chat interface, context selector, typing indicator, emergency alert styling, and feedback controls.
- **n8n Workflow:** Orchestrates prompt assembly, emergency detection, conversation history, and API routing.
- **Gemini via OpenRouter:** Generates grounded, plain-text student responses using low temperature (`0.2`).
- **Project Data (`data/trips.json`):** Single source of truth containing approved trip details.
- **Lecturer / Trip Coordinator:** Escalation point for emergencies, unconfirmed details, and out-of-scope questions.

## Basic Flow

Student question + trip context  
→ Website (`js/assistant.js`)  
→ n8n Webhook (`global-classroom-chat`)  
→ Code Node (`Prepare Prompt & Context`: System Prompt + Trip JSON + History + Emergency Check)  
→ HTTP Request (OpenRouter / Gemini)  
→ Code Node (`Format Output`)  
→ Respond to Webhook  
→ Website (renders reply + feedback buttons)

## System Prompt Guardrails

1. Answer strictly using the provided `data/trips.json` context—never guess or invent facts.
2. Return `"I do not have that information. Please contact your trip coordinator."` when data is unavailable or unconfirmed.
3. Prioritise official emergency contacts, lecturer contact, and local emergency numbers for safety/urgent queries.
4. Ask the student which trip they mean if no destination is selected or specified (except when comparing trips).
5. Support cross-trip comparison when `tripId` is `"all"` or when comparing trips.
6. Respond in plain text without raw Markdown symbols so replies render cleanly in the chat UI.
7. Use recent conversation history to resolve follow-up questions.

## Fallback & Safety Behaviour

- **Missing Information:** The AI states it does not have the information and directs the student to their trip coordinator.
- **Emergencies:** Both n8n and the website detect emergency phrases, highlight the message box in red, and display official/lecturer/local emergency numbers first.
- **API / Network Outage:** If n8n is unreachable, `js/assistant.js` automatically falls back to a grounded local lookup (`localFallbackReply`) using `data/trips.json` so the student is never left with a broken page.

## Implemented Improvements (Completed)

- Side-by-side **Compare Trips** page (`compare.html`) plus AI trip comparison (`All Trips` mode).
- Interactive `localStorage` packing checklist and quick-jump emergency navigation on `trip-details.html`.
- Multi-turn conversation memory (`history`) and per-message **👍 Yes / 👎 No** feedback buttons.

## Future Improvements

- Add more destinations to `data/trips.json`.
- Add multilingual support for overseas locations.
- Add lecturer content management (CMS) for updating trip data without editing JSON.
- Log 👍/👎 feedback responses to Google Sheets or a database for analytics.