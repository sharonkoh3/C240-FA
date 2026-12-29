// The Global Classroom - shared site logic
(function () {
  "use strict";

  var DATA_URL = "data/trips.json";

  // ---------- Helpers ----------
  function el(tag, props, children) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (key) {
      if (key === "text") node.textContent = props[key];
      else if (key === "class") node.className = props[key];
      else node.setAttribute(key, props[key]);
    });
    (children || []).forEach(function (child) { node.appendChild(child); });
    return node;
  }

  function loadTrips() {
    return fetch(DATA_URL).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (data) { return data.trips || []; });
  }

  function showError(container, message) {
    container.textContent = "";
    container.appendChild(el("div", { "class": "notice error", text: message }));
  }

  var LOAD_ERROR = "Sorry, trip information could not be loaded. If you opened this file directly, " +
    "run a local server (for example VS Code Live Server) and try again.";

  // ---------- Navigation ----------
  function initNav() {
    var toggle = document.querySelector(".nav-toggle");
    var list = document.getElementById("nav-list");
    if (!toggle || !list) return;
    toggle.addEventListener("click", function () {
      var open = list.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    // Close the menu with Escape and return focus to the toggle.
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && list.classList.contains("open")) {
        list.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  // ---------- Trip cards ----------
  function visitExample(trip) {
    var v = (trip.companyVisits || [])[0];
    return v ? v.name : "To be confirmed";
  }

  function tripCard(trip) {
    var details = el("dl", { "class": "info-list" });
    [
      ["Destination", trip.destination],
      ["Duration", trip.duration],
      ["Learning focus", trip.focus || trip.summary],
      ["Company visit", visitExample(trip)]
    ].forEach(function (p) {
      details.appendChild(el("dt", { text: p[0] }));
      details.appendChild(el("dd", { text: p[1] }));
    });

    return el("article", { "class": "card trip-card" }, [
      el("span", { "class": "card-icon", "aria-hidden": "true", text: trip.icon || "🌏" }),
      el("h3", { text: trip.title }),
      details,
      el("a", {
        "class": "btn btn-primary",
        href: "trip-details.html?id=" + encodeURIComponent(trip.id),
        "aria-label": "View details: " + trip.title,
        text: "View Details"
      })
    ]);
  }

  function renderCards(container, trips) {
    container.textContent = "";
    if (!trips.length) {
      container.appendChild(el("p", { text: "No trips found." }));
      return;
    }
    trips.forEach(function (trip) { container.appendChild(tripCard(trip)); });
  }

  function initHome() {
    var container = document.getElementById("featured-trips");
    if (!container) return;
    loadTrips().then(function (trips) {
      renderCards(container, trips.slice(0, 3));
    }).catch(function () { showError(container, LOAD_ERROR); });
  }

  function initTripsPage() {
    var container = document.getElementById("trip-list");
    var search = document.getElementById("trip-search");
    var destination = document.getElementById("trip-destination");
    var status = document.getElementById("trip-status");
    if (!container) return;

    loadTrips().then(function (trips) {
      if (destination) {
        trips.forEach(function (t) {
          destination.appendChild(el("option", { value: t.country, text: t.country }));
        });
      }

      function update() {
        var q = search ? search.value.trim().toLowerCase() : "";
        var country = destination ? destination.value : "";
        var shown = trips.filter(function (t) {
          var text = [t.title, t.destination, t.country, t.focus, visitExample(t)].join(" ").toLowerCase();
          return text.indexOf(q) !== -1 && (!country || t.country === country);
        });
        renderCards(container, shown);
        if (status) status.textContent = "Showing " + shown.length + " of " + trips.length + " trips.";
      }

      if (search) search.addEventListener("input", update);
      if (destination) destination.addEventListener("change", update);
      update();
    }).catch(function () { showError(container, LOAD_ERROR); });
  }

  // ---------- Trip details ----------
  function panel(title, content, extraClass) {
    var node = el("section", { "class": "panel" + (extraClass ? " " + extraClass : "") }, [el("h2", { text: title })]);
    node.appendChild(document.createElement("br"));
    node.appendChild(content);
    return node;
  }

  function bulletList(items) {
    return el("ul", {}, items.map(function (i) { return el("li", { text: i }); }));
  }

  function infoList(pairs) {
    var dl = el("dl", { "class": "info-list" });
    pairs.forEach(function (p) {
      dl.appendChild(el("dt", { text: p[0] }));
      dl.appendChild(el("dd", { text: p[1] }));
    });
    return dl;
  }

  function visitBriefing(visits) {
    var wrap = el("div", { "class": "briefing" });
    visits.forEach(function (v) {
      var item = el("div", { "class": "briefing-item" }, [
        el("h3", { text: v.name }),
        el("p", { text: v.details }),
        infoList([["When", v.schedule], ["Dress code", v.dressCode]]),
        el("h4", { text: "How to prepare" }),
        bulletList(v.prepare || [])
      ]);
      wrap.appendChild(item);
    });
    return wrap;
  }

  function faqList(faqs) {
    var wrap = el("div", { "class": "faq-list" });
    faqs.forEach(function (f) {
      wrap.appendChild(el("details", { "class": "faq" }, [
        el("summary", { text: f.question }),
        el("p", { text: f.answer })
      ]));
    });
    return wrap;
  }

  function packingChecklist(trip) {
    var storageKey = "gc_packing_" + trip.id;
    var saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
    } catch (e) { saved = {}; }

    var wrap = el("div");
    var status = el("span", { "class": "checklist-status" });
    var resetBtn = el("button", { type: "button", "class": "checklist-reset", text: "Reset" });
    var header = el("div", { "class": "checklist-header" }, [status, resetBtn]);

    var fill = el("div", { "class": "progress-fill" });
    var track = el("div", { "class": "progress-track", "aria-hidden": "true" }, [fill]);
    var list = el("ul", { "class": "checklist" });

    var items = trip.packing || [];
    var checkboxes = [];

    function updateProgress() {
      var done = checkboxes.filter(function (cb) { return cb.checked; }).length;
      var total = items.length;
      var pct = total ? Math.round((done / total) * 100) : 0;
      status.textContent = done + " of " + total + " packed (" + pct + "%)";
      fill.style.width = pct + "%";
      try {
        localStorage.setItem(storageKey, JSON.stringify(saved));
      } catch (e) { /* ignore storage errors */ }
    }

    items.forEach(function (item, idx) {
      var cb = el("input", { type: "checkbox" });
      cb.checked = Boolean(saved[idx]);
      cb.addEventListener("change", function () {
        saved[idx] = cb.checked;
        updateProgress();
      });
      checkboxes.push(cb);

      var label = el("label", {}, [cb, el("span", { text: item })]);
      list.appendChild(el("li", {}, [label]));
    });

    resetBtn.addEventListener("click", function () {
      saved = {};
      checkboxes.forEach(function (cb) { cb.checked = false; });
      updateProgress();
    });

    updateProgress();
    wrap.appendChild(header);
    wrap.appendChild(track);
    wrap.appendChild(list);
    return wrap;
  }

  function renderDetails(trip, allTrips, container) {
    document.title = trip.destination + " | The Global Classroom";
    document.getElementById("trip-title").textContent = trip.title;
    document.getElementById("trip-subtitle").textContent = "Destination: " + trip.destination;

    var timeline = el("ul", { "class": "timeline" }, trip.itinerary.map(function (d) {
      var li = el("li");
      li.appendChild(el("strong", { text: d.day + ": " + d.title }));
      li.appendChild(document.createElement("br"));
      li.appendChild(document.createTextNode(d.details));
      return li;
    }));

    container.textContent = "";
    container.appendChild(el("div", {
      "class": "notice",
      text: "Placeholder content: the dates, flights, itinerary, contacts and answers below are sample information only. " +
        "Confirm the real details with your trip coordinator."
    }));

    // Trip switcher + quick-jump navigation bar
    var switcherSelect = el("select", { id: "detail-trip-select" });
    allTrips.forEach(function (t) {
      var opt = el("option", { value: t.id, text: t.title });
      if (t.id === trip.id) opt.selected = true;
      switcherSelect.appendChild(opt);
    });
    switcherSelect.addEventListener("change", function () {
      window.location.href = "trip-details.html?id=" + encodeURIComponent(switcherSelect.value);
    });

    var switcher = el("div", { "class": "detail-switcher" }, [
      el("label", { "for": "detail-trip-select", text: "Trip:" }),
      switcherSelect
    ]);

    var jumps = el("nav", { "class": "jump-links", "aria-label": "Jump to section" }, [
      el("a", { "class": "jump-link", href: "#sec-overview", text: "Overview" }),
      el("a", { "class": "jump-link", href: "#sec-itinerary", text: "Itinerary" }),
      el("a", { "class": "jump-link", href: "#sec-flights", text: "Flights" }),
      el("a", { "class": "jump-link", href: "#sec-packing", text: "Packing" }),
      el("a", { "class": "jump-link", href: "#sec-visits", text: "Company Visit" }),
      el("a", { "class": "jump-link emergency-link", href: "#sec-emergency", text: "Emergency" }),
      el("a", { "class": "jump-link", href: "#sec-faqs", text: "FAQs" })
    ]);

    container.appendChild(el("div", { "class": "detail-toolbar" }, [switcher, jumps]));

    var grid = el("div", { "class": "detail-grid" });

    var logisticsPanel = panel("Dates & logistics", infoList([
      ["Dates", trip.dates],
      ["Duration", trip.duration],
      ["Accommodation", trip.accommodation || "To be confirmed"],
      ["Local transport", trip.transport || "To be confirmed"]
    ]));
    logisticsPanel.id = "sec-overview";
    grid.appendChild(logisticsPanel);

    grid.appendChild(panel("Trip overview", el("p", { text: trip.overview })));

    var itineraryPanel = panel("Day-by-day itinerary", timeline, "wide");
    itineraryPanel.id = "sec-itinerary";
    grid.appendChild(itineraryPanel);

    var flightsPanel = panel("Flight information", infoList([
      ["Outbound", trip.flight.departure],
      ["Return", trip.flight.return],
      ["Airport reporting", trip.flight.airportReporting],
      ["Baggage", trip.flight.baggage],
      ["Notes", trip.flight.details]
    ]));
    flightsPanel.id = "sec-flights";
    grid.appendChild(flightsPanel);

    var packingPanel = panel("Interactive packing checklist", packingChecklist(trip));
    packingPanel.id = "sec-packing";
    grid.appendChild(packingPanel);

    grid.appendChild(panel("Required documents", bulletList(trip.documents || [])));

    var visitsPanel = panel("Company visit briefing", visitBriefing(trip.companyVisits), "wide");
    visitsPanel.id = "sec-visits";
    grid.appendChild(visitsPanel);

    var emergency = panel("Emergency contacts", infoList([
      ["Official contact", trip.emergency.contact],
      ["Lecturer", trip.emergency.lecturer],
      ["Local services", trip.emergency.local]
    ]), "emergency");
    emergency.id = "sec-emergency";
    emergency.appendChild(el("p", { text: trip.emergency.note }));
    grid.appendChild(emergency);

    var faqPanel = panel("Frequently asked questions", faqList(trip.faqs));
    faqPanel.id = "sec-faqs";
    grid.appendChild(faqPanel);

    container.appendChild(grid);

    var cta = el("p", { "class": "detail-cta" }, [
      el("a", { "class": "btn btn-primary btn-lg", href: "assistant.html?id=" + encodeURIComponent(trip.id), text: "Ask the AI Assistant about this trip" })
    ]);
    container.appendChild(cta);
  }

  function initDetailsPage() {
    var container = document.getElementById("trip-detail");
    if (!container) return;
    var id = new URLSearchParams(window.location.search).get("id");
    loadTrips().then(function (trips) {
      var trip = id ? trips.filter(function (t) { return t.id === id; })[0] : trips[0];
      if (!trip) {
        document.getElementById("trip-title").textContent = "Trip not found";
        showError(container, "We could not find that trip. Please choose one from the trips page.");
        return;
      }
      renderDetails(trip, trips, container);
    }).catch(function () { showError(container, LOAD_ERROR); });
  }

  // ---------- Compare trips ----------
  function initComparePage() {
    var selectA = document.getElementById("compare-a");
    var selectB = document.getElementById("compare-b");
    var output = document.getElementById("compare-output");
    if (!selectA || !selectB || !output) return;

    loadTrips().then(function (trips) {
      if (trips.length < 2) {
        showError(output, "At least two trips are needed for comparison.");
        return;
      }

      trips.forEach(function (t) {
        selectA.appendChild(el("option", { value: t.id, text: t.title }));
        selectB.appendChild(el("option", { value: t.id, text: t.title }));
      });
      selectA.selectedIndex = 0;
      selectB.selectedIndex = 1;

      function findTrip(id) {
        return trips.filter(function (t) { return t.id === id; })[0] || trips[0];
      }

      function renderComparison() {
        var tripA = findTrip(selectA.value);
        var tripB = findTrip(selectB.value);
        output.textContent = "";

        if (tripA.id === tripB.id) {
          output.appendChild(el("div", {
            "class": "notice",
            text: "You selected the same trip twice. Pick two different trips to compare them side by side."
          }));
        }

        var rows = [
          ["Destination", tripA.destination, tripB.destination],
          ["Dates & Duration", tripA.dates + " (" + tripA.duration + ")", tripB.dates + " (" + tripB.duration + ")"],
          ["Learning Focus", tripA.focus || tripA.summary, tripB.focus || tripB.summary],
          ["Company Visit", visitExample(tripA), visitExample(tripB)],
          ["Outbound Flight", tripA.flight.departure, tripB.flight.departure],
          ["Accommodation", tripA.accommodation || "To be confirmed", tripB.accommodation || "To be confirmed"],
          ["Required Documents", bulletList(tripA.documents || []), bulletList(tripB.documents || [])],
          ["Packing Highlights", bulletList((tripA.packing || []).slice(0, 4)), bulletList((tripB.packing || []).slice(0, 4))]
        ];

        var thead = el("thead", {}, [
          el("tr", {}, [
            el("th", { scope: "col", text: "Category" }),
            el("th", { scope: "col", text: tripA.icon + " " + tripA.title }),
            el("th", { scope: "col", text: tripB.icon + " " + tripB.title })
          ])
        ]);

        var tbody = el("tbody", {}, rows.map(function (r) {
          var tdA = el("td");
          var tdB = el("td");
          if (typeof r[1] === "string") tdA.textContent = r[1]; else tdA.appendChild(r[1]);
          if (typeof r[2] === "string") tdB.textContent = r[2]; else tdB.appendChild(r[2]);
          return el("tr", {}, [
            el("th", { scope: "row", text: r[0] }),
            tdA,
            tdB
          ]);
        }));

        var table = el("table", { "class": "compare-table" }, [thead, tbody]);
        output.appendChild(el("div", { "class": "table-wrap" }, [table]));

        output.appendChild(el("div", { "class": "compare-actions" }, [
          el("a", {
            "class": "btn btn-primary",
            href: "trip-details.html?id=" + encodeURIComponent(tripA.id),
            text: "View " + tripA.destination + " Details"
          }),
          el("a", {
            "class": "btn btn-primary",
            href: "trip-details.html?id=" + encodeURIComponent(tripB.id),
            text: "View " + tripB.destination + " Details"
          }),
          el("a", {
            "class": "btn btn-primary",
            href: "assistant.html?compare=" + encodeURIComponent(tripA.id + "," + tripB.id),
            text: "Ask AI to Compare These Trips"
          })
        ]));
      }

      selectA.addEventListener("change", renderComparison);
      selectB.addEventListener("change", renderComparison);
      renderComparison();
    }).catch(function () { showError(output, LOAD_ERROR); });
  }

  // Shared with assistant.js
  window.GlobalClassroom = { loadTrips: loadTrips, LOAD_ERROR: LOAD_ERROR };

  document.addEventListener("DOMContentLoaded", function () {
    initNav();
    initHome();
    initTripsPage();
    initDetailsPage();
    initComparePage();
  });
})();