// The Global Classroom - assistant chat
// Simulated assistant: replies from the sample trip data in data/trips.json using keywords only.
(function () {
  "use strict";

  var VERIFY_NOTE = "\n\nThis is sample information. Please confirm it with your lecturer or trip coordinator.";

  var DEFAULT_RESPONSE = "Sorry, I do not understand that question. Try asking about packing, the itinerary, emergency contacts, flights or company visits." + VERIFY_NOTE;
  var N8N_WEBHOOK_URL = "https://n8n.aailab.cloud/webhook/global-classroom-chat";

  // Keywords for each topic. The first topic with a matching keyword wins.
  var KEYWORDS = [
    { topic: "packing", words: ["pack", "bring", "luggage"] },
    { topic: "itinerary", words: ["itinerary", "schedule"] },
    { topic: "emergency", words: ["emergency", "contact"] },
    { topic: "flights", words: ["flight", "plane", "airport"] },
    { topic: "company", words: ["company", "visit"] }
  ];

  var log, form, input, tripSelect;
  var trips = [];

  function currentTrip() {
    for (var i = 0; i < trips.length; i++) {
      if (trips[i].id === tripSelect.value) return trips[i];
    }
    return trips[0];
  }

  // Build the sample response for a topic from the selected trip's data.
  function buildResponse(topic, trip) {
    var lines = [];
    if (topic === "packing") {
      lines.push("Sample packing list for " + trip.destination + ":");
      trip.packing.forEach(function (item) { lines.push("• " + item); });
    } else if (topic === "itinerary") {
      lines.push("Sample itinerary for " + trip.destination + " (" + trip.dates + "):");
      trip.itinerary.forEach(function (d) { lines.push(d.day + ": " + d.title); });
    } else if (topic === "emergency") {
      lines.push("Sample emergency contacts for " + trip.destination + ":");
      lines.push(trip.emergency.contact);
      lines.push(trip.emergency.lecturer);
      lines.push(trip.emergency.local);
      lines.push(trip.emergency.note);
    } else if (topic === "flights") {
      lines.push("Sample flight details for " + trip.destination + ":");
      lines.push("Outbound: " + trip.flight.departure);
      lines.push("Return: " + trip.flight.return);
      lines.push("Airport reporting: " + trip.flight.airportReporting);
    } else {
      lines.push("Sample company visit for " + trip.destination + ":");
      trip.companyVisits.forEach(function (v) {
        lines.push(v.name);
        lines.push("When: " + v.schedule);
        lines.push("Dress code: " + v.dressCode);
      });
    }
    return lines.join("\n") + VERIFY_NOTE;
  }

  // Show a message in the chat area. "who" is "user" or "bot"; "extra" is an optional extra class.
  function addMessage(text, who, extra) {
    var msg = document.createElement("div");
    msg.className = "msg " + who + (extra ? " " + extra : "");
    msg.textContent = text;
    log.appendChild(msg);
    log.scrollTop = log.scrollHeight;
  }

  // Choose a topic based on keywords, or null if nothing matches.
  function getTopic(question) {
    var q = question.toLowerCase();
    for (var i = 0; i < KEYWORDS.length; i++) {
      var matched = KEYWORDS[i].words.some(function (w) { return q.indexOf(w) !== -1; });
      if (matched) return KEYWORDS[i].topic;
    }
    return null;
  }

  // Read the user's message, show it, then show the reply.
  function handleQuestion(question) {
    question = question.trim();
    if (!question) return;
    addMessage(question, "user");

    // ------------------------------------------------------------------
    // FUTURE INTEGRATION POINT: n8n webhook or Gemini API
    // Replace the getTopic()/buildResponse() calls below with a request to your backend, e.g.
    //
    //   fetch("https://YOUR-N8N-HOST/webhook/YOUR-WEBHOOK-PATH", {   // n8n webhook
    //     method: "POST",
    //     headers: { "Content-Type": "application/json" },
    //     body: JSON.stringify({ message: question, tripId: tripSelect.value })
    //   })
    //     .then(function (res) { return res.json(); })
    //     .then(function (data) { addMessage(data.reply, "bot"); })
    //     .catch(function () { addMessage(DEFAULT_RESPONSE, "bot"); });
    //
    // The n8n workflow can call the Gemini API itself, or this page can call
    // Gemini directly. Do not put a Gemini API key in front-end code.
    // ------------------------------------------------------------------
    var topic = getTopic(question);
    if (!topic || !trips.length) {
      addMessage(DEFAULT_RESPONSE, "bot");
    } else {
      addMessage(buildResponse(topic, currentTrip()), "bot", topic === "emergency" ? "emergency" : "");
    }
  }

  function init() {
    log = document.getElementById("chat-log");
    form = document.getElementById("chat-form");
    input = document.getElementById("chat-input");
    tripSelect = document.getElementById("chat-trip");
    if (!log || !form || !input || !tripSelect) return;

    addMessage("Hi! I'm the Global Classroom assistant. Choose a trip, then ask me about packing, the itinerary, emergency contacts, flights or company visits. My answers are based on sample information.", "bot");

    // Pressing Enter in the text box submits the form, as does the Send button.
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      handleQuestion(input.value);
      input.value = "";
    });

    // Suggested question buttons send their text as the user's message.
    document.getElementById("suggestions").addEventListener("click", function (e) {
      if (e.target.classList.contains("chip")) handleQuestion(e.target.textContent);
    });

    window.GlobalClassroom.loadTrips().then(function (data) {
      trips = data;
      var id = new URLSearchParams(window.location.search).get("id");
      data.forEach(function (t) {
        var option = document.createElement("option");
        option.value = t.id;
        option.textContent = t.title;
        tripSelect.appendChild(option);
      });
      if (id) tripSelect.value = id;
      if (tripSelect.selectedIndex < 0) tripSelect.selectedIndex = 0;
    }).catch(function () {
      tripSelect.disabled = true;
      addMessage(window.GlobalClassroom.LOAD_ERROR, "bot");
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
