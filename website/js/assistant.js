// The Global Classroom - AI assistant controller
// Connects to the n8n + OpenRouter/Gemini webhook when N8N_WEBHOOK_URL is set,
// with a grounded local fallback using data/trips.json if offline.
(function () {
  "use strict";

  var N8N_WEBHOOK_URL = "https://n8n.aailab.cloud/webhook/global-classroom-chat";

  var VERIFY_NOTE = "\n\nNote: This is sample trip information and may be outdated. Please confirm important details with your lecturer or trip coordinator.";
  var MISSING_RESPONSE = "I do not have that information. Please contact your trip coordinator.";

  var log, form, input, tripSelect, clearBtn, tripLink;
  var trips = [];
  var history = [];
  var isSending = false;

  function findTripById(id) {
    for (var i = 0; i < trips.length; i++) {
      if (trips[i].id === id) return trips[i];
    }
    return null;
  }

  function detectTripInText(question) {
    var q = question.toLowerCase();
    for (var i = 0; i < trips.length; i++) {
      var t = trips[i];
      if (q.indexOf(t.id.toLowerCase()) !== -1 || q.indexOf(t.country.toLowerCase()) !== -1) {
        return t;
      }
    }
    return null;
  }

  function isEmergencyQuestion(question) {
  return /\b(emergency|stolen|hospital|ambulance|police|injured|sick|unwell|fever|danger|miss(ed|ing)?\s+(the\s+)?(group|flight))\b|(los[et]|missing)\s+(my\s+)?passport/i.test(question);
}
  // Grounded local fallback (used only if N8N_WEBHOOK_URL is empty or unreachable)
  function localFallbackReply(question, tripId) {
    var q = question.toLowerCase();
    var emergency = isEmergencyQuestion(q);

    if (q.indexOf("compare") !== -1 || q.indexOf("difference") !== -1 || q.indexOf("which trip") !== -1) {
      if (trips.length >= 2) {
        var compareLines = ["Here is a quick comparison from the approved trip data (Overview & Logistics):"];
        trips.forEach(function (t) {
          var visit = (t.companyVisits && t.companyVisits[0]) ? t.companyVisits[0].name : "To be confirmed";
          compareLines.push("• " + t.title + " (" + t.dates + "): Focus on " + t.focus + ". Visit: " + visit + ".");
        });
        return { reply: compareLines.join("\n") + VERIFY_NOTE, isEmergency: false };
      }
    }

    var targetTrip = tripId === "all" ? detectTripInText(q) : findTripById(tripId);

    if (!targetTrip) {
      var names = trips.map(function (t) { return t.title; }).join(", ");
      return {
        reply: "Which trip do you mean? Please select a trip from the Context dropdown above or mention it in your question (" + names + ").",
        isEmergency: false
      };
    }

    var lines = [];
    if (emergency || q.indexOf("contact") !== -1) {
      lines.push("Emergency contacts for " + targetTrip.destination + " (Source: Emergency contacts):");
      lines.push("• " + targetTrip.emergency.contact);
      lines.push("• " + targetTrip.emergency.lecturer);
      lines.push("• " + targetTrip.emergency.local);
      lines.push("• " + targetTrip.emergency.note);
      if (q.indexOf("passport") !== -1) {
        lines.push("• If you lose your passport, stay calm, contact your lecturer immediately, and they will guide you on contacting the nearest embassy/police.");
      }
      return { reply: lines.join("\n") + VERIFY_NOTE, isEmergency: true };
    }

    if (q.indexOf("pack") !== -1 || q.indexOf("bring") !== -1 || q.indexOf("clothes") !== -1 || q.indexOf("clothing") !== -1 || q.indexOf("wear") !== -1 || q.indexOf("laptop") !== -1 || q.indexOf("luggage") !== -1) {
      lines.push("Packing requirements for " + targetTrip.destination + " (Source: Packing list):");
      targetTrip.packing.forEach(function (item) { lines.push("• " + item); });
      return { reply: lines.join("\n") + VERIFY_NOTE, isEmergency: false };
    }

    if (q.indexOf("document") !== -1 || q.indexOf("visa") !== -1 || q.indexOf("passport") !== -1) {
      lines.push("Required documents for " + targetTrip.destination + " (Source: Required documents & FAQs):");
      (targetTrip.documents || []).forEach(function (d) { lines.push("• " + d); });
      return { reply: lines.join("\n") + VERIFY_NOTE, isEmergency: false };
    }

    if (q.indexOf("itinerary") !== -1 || q.indexOf("schedule") !== -1 || q.indexOf("day ") !== -1 || q.indexOf("activities") !== -1 || q.indexOf("free time") !== -1) {
      lines.push("Itinerary for " + targetTrip.destination + " (" + targetTrip.dates + ") (Source: Day-by-day itinerary):");
      targetTrip.itinerary.forEach(function (d) { lines.push("• " + d.day + ": " + d.title + " — " + d.details); });
      return { reply: lines.join("\n") + VERIFY_NOTE, isEmergency: false };
    }

    if (q.indexOf("flight") !== -1 || q.indexOf("plane") !== -1 || q.indexOf("airport") !== -1 || q.indexOf("depart") !== -1 || q.indexOf("baggage") !== -1) {
      lines.push("Flight details for " + targetTrip.destination + " (Source: Flight information):");
      lines.push("• Outbound: " + targetTrip.flight.departure);
      lines.push("• Return: " + targetTrip.flight.return);
      lines.push("• Airport reporting: " + targetTrip.flight.airportReporting);
      lines.push("• Baggage: " + targetTrip.flight.baggage);
      return { reply: lines.join("\n") + VERIFY_NOTE, isEmergency: false };
    }

    if (q.indexOf("company") !== -1 || q.indexOf("visit") !== -1 || q.indexOf("prepare") !== -1 || q.indexOf("preparation") !== -1 || q.indexOf("ready") !== -1) {
      lines.push("Company visit & preparation for " + targetTrip.destination + " (Source: Company visit briefing):");
      targetTrip.companyVisits.forEach(function (v) {
        lines.push("• " + v.name + " (" + v.schedule + ")");
        lines.push("  Dress code: " + v.dressCode);
        if (v.prepare && v.prepare.length) {
          lines.push("  How to prepare:");
          v.prepare.forEach(function (p) { lines.push("  - " + p); });
        }
      });
      return { reply: lines.join("\n") + VERIFY_NOTE, isEmergency: false };
    }

    if (q.indexOf("accommodation") !== -1 || q.indexOf("hotel") !== -1 || q.indexOf("transport") !== -1) {
      lines.push("Logistics for " + targetTrip.destination + " (Source: Dates & logistics):");
      lines.push("• Accommodation: " + (targetTrip.accommodation || "To be confirmed"));
      lines.push("• Local transport: " + (targetTrip.transport || "To be confirmed"));
      lines.push("Please check with your trip coordinator for confirmed arrangements.");
      return { reply: lines.join("\n") + VERIFY_NOTE, isEmergency: false };
    }

    if (q.indexOf("about") !== -1 || q.indexOf("overview") !== -1 || q.indexOf("destination") !== -1 || q.indexOf("where") !== -1) {
      return {
        reply: targetTrip.title + " (" + targetTrip.destination + ", " + targetTrip.dates + ") — " + targetTrip.overview + VERIFY_NOTE,
        isEmergency: false
      };
    }

    return { reply: MISSING_RESPONSE, isEmergency: false };
  }

  function addFeedbackControls(wrap) {
    var bar = document.createElement("div");
    bar.className = "msg-feedback";

    var label = document.createElement("span");
    label.textContent = "Helpful?";

    var up = document.createElement("button");
    up.type = "button";
    up.className = "fb-btn";
    up.textContent = "👍 Yes";

    var down = document.createElement("button");
    down.type = "button";
    down.className = "fb-btn";
    down.textContent = "👎 No";

    var note = document.createElement("span");

    up.addEventListener("click", function () {
      up.classList.add("active");
      down.classList.remove("active");
      note.textContent = "Thanks for your feedback!";
    });

    down.addEventListener("click", function () {
      down.classList.add("active");
      up.classList.remove("active");
      note.textContent = "Noted — verify with your lecturer if needed.";
    });

    bar.appendChild(label);
    bar.appendChild(up);
    bar.appendChild(down);
    bar.appendChild(note);
    wrap.appendChild(bar);
  }

  function addMessage(text, who, options) {
    options = options || {};
    var wrap = document.createElement("div");
    wrap.className = "msg-wrap " + who;

    var msg = document.createElement("div");
    msg.className = "msg " + who + (options.extra ? " " + options.extra : "");
    msg.textContent = text;
    wrap.appendChild(msg);

    if (who === "bot" && options.showFeedback) {
      addFeedbackControls(wrap);
    }

    log.appendChild(wrap);
    log.scrollTop = log.scrollHeight;
    return wrap;
  }

  function showWelcome() {
    log.textContent = "";
    history = [];
    addMessage(
      "Hi! I'm The Global Classroom AI assistant. Select a trip (or 'All Trips' to compare), then ask me about schedules, flights, packing, company visits, or emergency contacts.",
      "bot"
    );
  }

  function updateContextLink() {
    if (!tripLink) return;
    if (tripSelect.value === "all") {
      tripLink.href = "compare.html";
      tripLink.textContent = "Compare Trips";
    } else {
      tripLink.href = "trip-details.html?id=" + encodeURIComponent(tripSelect.value);
      tripLink.textContent = "View Trip Details";
    }
  }

  function callBackend(question, tripId) {
    if (!N8N_WEBHOOK_URL) {
      return Promise.resolve(localFallbackReply(question, tripId));
    }

    return fetch(N8N_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: question,
        tripId: tripId,
        history: history.slice(-6),
        trips: trips
      })
    })
      .then(function (res) {
        if (!res.ok) throw new Error("Webhook HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!data || !data.reply) throw new Error("Invalid webhook payload");
        return { reply: data.reply, isEmergency: Boolean(data.isEmergency) };
      })
      .catch(function (err) {
        console.warn("n8n unavailable, using local fallback:", err);
        return localFallbackReply(question, tripId);
      });
  }

  function handleQuestion(question) {
    question = question.trim();
    if (!question || isSending) return;

    isSending = true;
    addMessage(question, "user");
    var typingEl = addMessage("Thinking…", "bot", { extra: "typing" });

    var selectedTrip = tripSelect.value || "all";

    callBackend(question, selectedTrip).then(function (result) {
      if (typingEl && typingEl.parentNode) typingEl.parentNode.removeChild(typingEl);

      addMessage(result.reply, "bot", {
        extra: result.isEmergency ? "emergency" : "",
        showFeedback: true
      });

      history.push({ role: "user", text: question });
      history.push({ role: "assistant", text: result.reply });
      isSending = false;
    });
  }

  function init() {
    log = document.getElementById("chat-log");
    form = document.getElementById("chat-form");
    input = document.getElementById("chat-input");
    tripSelect = document.getElementById("chat-trip");
    clearBtn = document.getElementById("chat-clear");
    tripLink = document.getElementById("chat-trip-link");
    if (!log || !form || !input || !tripSelect) return;

    showWelcome();

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      handleQuestion(input.value);
      input.value = "";
    });

    document.getElementById("suggestions").addEventListener("click", function (e) {
      if (e.target.classList.contains("chip")) handleQuestion(e.target.textContent);
    });

    if (clearBtn) {
      clearBtn.addEventListener("click", showWelcome);
    }

    tripSelect.addEventListener("change", updateContextLink);

    window.GlobalClassroom.loadTrips().then(function (data) {
      trips = data;

      var allOpt = document.createElement("option");
      allOpt.value = "all";
      allOpt.textContent = "All Trips (Compare / General)";
      tripSelect.appendChild(allOpt);

      data.forEach(function (t) {
        var option = document.createElement("option");
        option.value = t.id;
        option.textContent = t.title;
        tripSelect.appendChild(option);
      });

      var params = new URLSearchParams(window.location.search);
      var id = params.get("id");
      var compare = params.get("compare");

      if (compare) {
        tripSelect.value = "all";
        updateContextLink();
        var pair = compare.split(",");
        var tA = findTripById(pair[0]);
        var tB = findTripById(pair[1]);
        if (tA && tB) {
          handleQuestion("Compare " + tA.title + " and " + tB.title);
        }
      } else if (id && findTripById(id)) {
        tripSelect.value = id;
      } else {
        tripSelect.selectedIndex = 1 < tripSelect.options.length ? 1 : 0;
      }
      updateContextLink();
    }).catch(function () {
      tripSelect.disabled = true;
      addMessage(window.GlobalClassroom.LOAD_ERROR, "bot");
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();