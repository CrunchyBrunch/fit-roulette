(function (root, factory) {
  const api = factory(root?.FitRouletteInsights || require("./insights.js"), root?.FitRouletteGarments || require("./garments.js"));
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.FitRouletteHistory = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (Insights, Garments) {
  "use strict";

  // UTC is only a ruler for calendar arithmetic. A civil day has no offset.
  const civil = (key) => new Date(key + "T00:00:00Z");
  const keyOf = (date) => date.toISOString().slice(0, 10);
  const monthOf = (day) => day.slice(0, 7);
  const dateLabel = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" });
  const monthLabel = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", year: "numeric" });
  const label = (day) => dateLabel.format(civil(day));
  const monthName = (month) => monthLabel.format(civil(month + "-01"));
  const zoneHere = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
  const outfits = (n) => n + (n === 1 ? " outfit" : " outfits");

  function shift(day, days, months = 0) {
    const date = civil(day);
    if (months) {
      const original = date.getUTCDate();
      date.setUTCMonth(date.getUTCMonth() + months + 1, 0);
      date.setUTCDate(Math.min(date.getUTCDate(), original));
    }
    date.setUTCDate(date.getUTCDate() + days);
    return date.getUTCFullYear() < 1 || date.getUTCFullYear() > 9999 ? day : keyOf(date);
  }

  function dates(timeZone) {
    const format = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", era: "short" });
    function instant(date) {
      const parts = Object.fromEntries(format.formatToParts(date).map(({ type, value }) => [type, value]));
      if (parts.era !== "AD" || parts.year.length > 4) return "";
      return [parts.year.padStart(4, "0"), parts.month, parts.day].join("-");
    }
    function saved(value) {
      const text = String(value ?? "").trim();
      const match = text.match(/^(\d{4}-\d{2}-\d{2})(?:[Tt ](?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?([Zz]|[+-]\d\d:?\d\d)?)?$/);
      if (!match || match[1].startsWith("0000-")) return "";
      const day = civil(match[1]);
      if (!Number.isFinite(+day) || keyOf(day) !== match[1]) return "";
      if (!match[2]) return match[1];
      const stamp = new Date(text.replace(/[ t]/, "T").replace(/z$/, "Z"));
      return Number.isFinite(+stamp) ? instant(stamp) : "";
    }
    return { instant, saved };
  }

  const fold = (value) => String(value).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[-_]+/g, " ").trim();
  function index(state, timeZone, now) {
    const calendar = dates(timeZone);
    const today = calendar.instant(now);
    const live = new Map(state.wardrobe.map((item) => [item.id, item]));
    const seen = new Set();
    const duplicate = new Set();
    for (const { id } of state.history) {
      if (seen.has(id)) duplicate.add(id);
      seen.add(id);
    }
    const rows = state.history.map((record) => {
      const day = calendar.saved(record.date);
      const pieces = Insights.uniqueItemIds(record).map((id) => {
        const { source, item } = Insights.resolveHistoricalItem(record, id, live);
        const name = String(item?.name || (item ? "Unnamed garment" : "Missing garment reference"));
        const current = live.get(id)?.name;
        const alias = current && current !== name ? current : "";
        const search = fold([item?.name, alias, item?.category, item?.subtype, item?.primaryColor, item?.secondaryColor, item?.pattern].join(" "));
        return { id, name, alias, source, item, search };
      });
      return { record, day, pieces, flagged: !day || day > today, duplicate: duplicate.has(record.id) };
    });
    rows.sort((a, b) => Number(a.flagged) - Number(b.flagged) || b.day.localeCompare(a.day));
    return { rows, today };
  }

  function filter(rows, query, pins) {
    const words = fold(query).split(/\s+/).filter(Boolean);
    const matches = rows.filter(({ pieces }) =>
      pins.every((id) => pieces.some((piece) => piece.id === id)) &&
      words.every((word) => pieces.some((piece) => piece.search.includes(word))));
    const days = new Map();
    const flagged = [];
    const future = new Map();
    for (const row of matches) {
      if (row.flagged) flagged.push(row);
      if (!row.day) continue;
      const group = row.flagged ? future : days;
      if (!group.has(row.day)) group.set(row.day, []);
      group.get(row.day).push(row);
    }
    return { days, future, matches, flagged };
  }

  // Use the exact palette only. Unknown and mixed colors have no single swatch.
  function preview(pieces) {
    const colors = [];
    for (const category of ["top", "bottom", "shoes"]) {
      const candidates = pieces.filter(({ item }) => item?.category === category);
      const item = candidates[0]?.item;
      const color = String(item?.primaryColor || "").toLowerCase();
      if (candidates.length !== 1 || !Object.hasOwn(Garments.COLOR_HEX, color) || color === "multicolor"
        || item.secondaryColor || item.pattern !== "solid" || (category === "top" && !Garments.roles(item).base)) return null;
      colors.push(color);
    }
    return colors;
  }

  function create({ card, escapeHtml: escape, getState }) {
    const $ = (id) => document.getElementById(id);
    const search = $("historySearch");
    const zone = $("historyZone");
    const jump = $("historyMonth");
    const calendar = $("historyCalendar");
    const list = $("historyList");
    const pins = new Map();
    const pageSize = 30;
    let data, result, deviceZone;
    let cursor = "";
    let scope = "";
    let shown = pageSize;

    function reset() {
      pins.clear();
      search.value = zone.value = scope = cursor = "";
      shown = pageSize;
    }

    function refresh() {
      deviceZone = zoneHere();
      data = index(getState(), zone.value || deviceZone, new Date());
      if (zone.options.length) zone.options[0].textContent = "Device · " + deviceZone;
      update();
    }

    function resume() {
      const here = zoneHere();
      if ((!zone.value && deviceZone !== here) || data.today !== dates(zone.value || here).instant(new Date())) {
        scope = cursor = "";
        refresh();
      } else if (deviceZone !== here) {
        // The travel view is pinned. Moving the device only changes the
        // default option, even if the editor is still open.
        deviceZone = here;
        zone.options[0].textContent = "Device · " + here;
      }
    }

    function refilter() {
      scope = cursor = "";
      shown = pageSize;
      update();
    }

    function update() {
      result = filter(data.rows, search.value, [...pins.keys()]);
      if (!cursor) cursor = result.days.keys().next().value || data.today;
      if (scope === "flagged" && !result.flagged.length) scope = "";
      const selected = [...pins];
      $("historyPins").innerHTML = selected.map(([, name]) =>
        `<button type="button" aria-label="Remove ${escape(name)} filter">${escape(name)} <span aria-hidden="true">×</span></button>`).join("");
      $("historyPins").querySelectorAll("button").forEach((button, i) => { button.dataset.remove = selected[i][0]; });
      const zoneLabel = zone.value ? zone.value.split("/").pop().replaceAll("_", " ") : "Local dates";
      $("historyDates").textContent = zoneLabel;
      $("historyDates").setAttribute("aria-label", zoneLabel + " and travel time zone");
      $("historyLayout").textContent = calendar.hidden ? "Calendar" : "List view";
      if (!calendar.hidden) drawMonth();
      drawResults();
    }

    function cell(day, rows) {
      const count = rows?.length || 0;
      const colors = count === 1 && !rows[0].flagged ? preview(rows[0].pieces) : null;
      const today = day === data.today;
      let description = label(day) + (today ? ", today" : "") + ", " + outfits(count);
      if (rows?.[0].flagged) description += ", future date";
      if (colors && rows[0].pieces.some((piece) => piece.source === "current")) description += ", includes current details";
      let mark = "";
      if (colors) {
        description += ", top " + colors[0] + ", bottoms " + colors[1] + ", shoes " + colors[2];
        mark = `<span class="history-strip">${colors.map((color) => `<i style="background:${Garments.COLOR_HEX[color]}"></i>`).join("")}</span>`;
      } else if (count) {
        mark = `<span class="history-tally">${rows[0].flagged ? "!" : count > 99 ? "99+" : count}</span>`;
      }
      return `<td aria-selected="${scope === day}"><button type="button" data-day="${day}" tabindex="${day === cursor ? 0 : -1}"
        aria-label="${escape(description)}" ${today ? 'aria-current="date"' : ""} ${count ? 'class="has-log"' : ""}>
        ${Number(day.slice(-2))}${mark}</button></td>`;
    }

    function drawMonth() {
      const month = monthOf(cursor);
      const first = month + "-01";
      const months = new Set([month, monthOf(data.today)]);
      for (const day of result.days.keys()) months.add(monthOf(day));
      jump.innerHTML = [...months].sort().reverse().map((key) =>
        `<option value="${key}">${monthName(key)}${key === monthOf(data.today) ? " (this month)" : ""}</option>`).join("");
      jump.value = month;
      const title = monthName(month);
      $("historyMonthTitle").innerHTML = `<span class="full">${title}</span><span class="abbreviated">${title.slice(0, 3)} ${title.split(" ")[1]}</span>`;
      $("historyPrev").disabled = month === "0001-01";
      $("historyNext").disabled = month === "9999-12";
      const cells = Array(civil(first).getUTCDay()).fill("<td></td>");
      const last = civil(first);
      last.setUTCMonth(last.getUTCMonth() + 1, 0);
      for (let i = 1; i <= last.getUTCDate(); i++) {
        const day = month + "-" + String(i).padStart(2, "0");
        cells.push(cell(day, result.days.get(day) || result.future.get(day)));
      }
      while (cells.length % 7) cells.push("<td></td>");
      let html = "";
      for (let i = 0; i < cells.length; i += 7) html += "<tr>" + cells.slice(i, i + 7).join("") + "</tr>";
      $("historyDays").innerHTML = html;
      $("historyLegend").hidden = !$("historyDays").querySelector(".history-strip");
    }

    function drawResults() {
      const checking = scope === "flagged";
      const searching = Boolean(search.value.trim() || pins.size);
      const singleDay = scope.length === 10;
      const rows = checking ? result.flagged : !scope ? result.matches :
        result.matches.filter((row) => row.day.startsWith(scope));
      const valid = rows.filter((row) => !row.flagged);
      const days = new Set(valid.map((row) => row.day)).size;
      const heading = checking ? "Check dates" : scope.length === 10 ? label(scope) :
        scope ? monthName(scope) : searching ? "Matching outfits" : "All outfits";
      $("historyHeading").textContent = heading;
      const count = outfits(valid.length) + (singleDay ? "" : " on " + days + (days === 1 ? " day" : " days"));
      const flagged = rows.length - valid.length;
      $("historyCount").textContent = checking ? outfits(rows.length) + " with future or invalid dates" :
        flagged ? count + " · " + flagged + " to check" : count;
      const total = singleDay && searching ? data.rows.filter((row) => row.day === scope).length : 0;
      $("historyWholeDay").hidden = total <= rows.length;
      $("historyWholeDay").textContent = "Show " + (total === 1 ? "the outfit" : "all " + outfits(total)) + " on this day";
      $("historyAll").hidden = !scope;
      $("historyFilters").hidden = !searching;
      $("historyMatches").textContent = result.matches.length ? outfits(result.matches.length) + " across all dates" : "No matching outfits";
      $("historyFlagged").hidden = checking || !result.flagged.length;
      $("historyFlagged").textContent = "Check dates (" + result.flagged.length + ")";
      if (!rows.length) {
        const message = searching ? "No matches. Try a different garment or clear the search." :
          !scope ? "No outfits logged yet. Use Log Outfit to add one." :
          scope.length === 10 ? "No outfits logged on this day." : "No outfits logged this month.";
        list.innerHTML = `<p class="history-empty">${message}</p>`;
        return;
      }
      const older = rows.length - shown;
      const visible = rows.slice(0, shown);
      list.innerHTML = visible.map((row) => card(row, pins)).join("") +
        (older > 0 ? `<button class="secondary-button" type="button" data-action="show-older">Show older (${older})</button>` : "");
      // Assign the actual strings after HTML parsing. Distinct imported IDs
      // can otherwise collapse (CR and LF, or NUL and the replacement char).
      list.querySelectorAll(".history-card").forEach((article, i) => {
        const row = visible[i];
        article.dataset.logId = row.record.id;
        const pieces = row.pieces.filter((piece) => piece.source !== "unresolved");
        article.querySelectorAll('[data-action="pin"]').forEach((button, j) => {
          button.dataset.piece = pieces[j].id;
          button.dataset.name = pieces[j].name;
        });
      });
    }

    function focusResults() {
      const heading = $("historyHeading");
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: "nearest" });
      if (heading.getBoundingClientRect().bottom > window.innerHeight - 280) heading.scrollIntoView({ block: "start" });
    }

    function select(next, day = cursor) {
      scope = next;
      cursor = day;
      shown = pageSize;
      update();
    }

    function move(day, focus) {
      if (monthOf(day) !== monthOf(cursor)) select(monthOf(day), day);
      else {
        cursor = day;
        $("historyDays").querySelector('[tabindex="0"]').tabIndex = -1;
        $("historyDays").querySelector('[data-day="' + day + '"]').tabIndex = 0;
      }
      if (focus) $("historyDays").querySelector('[tabindex="0"]').focus();
    }

    $("historyDays").addEventListener("keydown", (event) => {
      const day = event.target.dataset.day;
      if (!day || event.ctrlKey || event.altKey || event.metaKey) return;
      const weekday = civil(day).getUTCDay();
      const offsets = { ArrowUp: -7, ArrowDown: 7, ArrowLeft: -1, ArrowRight: 1, Home: -weekday, End: 6 - weekday };
      const months = { PageUp: -1, PageDown: 1 };
      if (!Object.hasOwn(offsets, event.key) && !Object.hasOwn(months, event.key)) return;
      event.preventDefault();
      move(shift(day, offsets[event.key] || 0, (months[event.key] || 0) * (event.shiftKey ? 12 : 1)), true);
    });
    $("historyDays").addEventListener("click", (event) => {
      const day = event.target.closest("[data-day]")?.dataset.day;
      if (!day) return;
      select(day, day);
      focusResults();
    });
    $("historyPrev").onclick = () => move(shift(cursor, 0, -1));
    $("historyNext").onclick = () => move(shift(cursor, 0, 1));
    jump.onchange = () => select(jump.value, jump.value + "-01");
    $("historyLayout").onclick = () => {
      calendar.hidden = !calendar.hidden;
      select("");
    };
    $("historyDates").onclick = () => {
      const travel = $("historyTravel");
      travel.hidden = !travel.hidden;
      $("historyDates").setAttribute("aria-expanded", String(!travel.hidden));
      if (!zone.options.length) {
        zone.add(new Option("Device · " + deviceZone, ""));
        for (const name of ["UTC", ...Intl.supportedValuesOf?.("timeZone") || []]) {
          zone.add(new Option(name.replaceAll("_", " "), name));
        }
      }
    };
    zone.onchange = () => {
      scope = cursor = "";
      shown = pageSize;
      refresh();
    };
    search.oninput = refilter;
    $("historyAll").onclick = () => { select(""); focusResults(); };
    $("historyFlagged").onclick = () => { select("flagged"); focusResults(); };
    $("historyWholeDay").onclick = () => {
      search.value = "";
      pins.clear();
      select(scope);
      focusResults();
    };
    $("historyClear").onclick = () => {
      search.value = "";
      pins.clear();
      refilter();
      $("historyLayout").focus();
    };
    $("historyPins").onclick = (event) => {
      const button = event.target.closest("[data-remove]");
      if (!button) return;
      pins.delete(button.dataset.remove);
      refilter();
      $("historyLayout").focus();
    };
    list.addEventListener("click", (event) => {
      const button = event.target.closest("[data-action]");
      if (button?.dataset.action === "show-older") {
        const next = shown;
        shown += pageSize * 2;
        drawResults();
        list.querySelectorAll(".history-card")[next]?.querySelector("button")?.focus();
      } else if (button?.dataset.action === "pin") {
        const id = button.dataset.piece;
        if (pins.has(id)) pins.delete(id);
        else pins.set(id, button.dataset.name);
        refilter();
        $("historyLayout").focus({ preventScroll: true });
        search.scrollIntoView({ block: "start" });
      }
    });

    return { reset, refresh, resume, focusResults,
      selectedDay: () => scope.length === 10 ? scope : "",
      viewDay: (record) => dates(zone.value || zoneHere()).saved(record.date),
      localDay: (record) => dates(zoneHere()).saved(record.date),
      reveal(record) {
        const view = dates(zone.value || zoneHere());
        cursor = view.saved(record.date);
        const editing = data.rows.find((row) => row.record.id === record.id);
        const changedPieces = !editing || editing.record.itemIds.length !== record.itemIds.length ||
          editing.record.itemIds.some((id, i) => record.itemIds[i] !== id);
        if (changedPieces) {
          pins.clear();
          search.value = "";
        }
        if (scope || !editing || (data.rows.length > shown && (changedPieces || editing.day !== cursor))) {
          scope = cursor || "flagged";
          shown = pageSize;
        }
      }
    };
  }

  return { dates, shift, index, filter, preview, label, create };
});
