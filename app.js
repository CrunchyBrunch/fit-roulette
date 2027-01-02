(() => {
  "use strict";

  const STORAGE_KEY = "fitRoulette.v1";
  const APP_VERSION = "2.3.2";
  const ContextEngine = window.FitRouletteContextEngine;
  if (!ContextEngine) throw new Error("Context Engine module failed to load.");
  const SmartCloset = window.FitRouletteSmartCloset;
  if (!SmartCloset) throw new Error("Smart Closet module failed to load.");
  const Insights = window.FitRouletteInsights || null;
  const Replay = window.FitRouletteReplay || null;
  const Garments = window.FitRouletteGarments;
  const Stylist = window.FitRouletteStylist;
  const Signals = window.FitRouletteSignals;
  const Art = window.FitRouletteArt;
  if (!Garments || !Stylist || !Signals || !Art) throw new Error("Picker modules failed to load.");
  const SCHEMA_VERSION = SmartCloset.SCHEMA_VERSION;
  const RECOVERY_KEY = SmartCloset.RECOVERY_KEY;
  const LEGACY_RECOVERY_KEY = SmartCloset.LEGACY_RECOVERY_KEY;
  const RECOVERY_PREFIX = SmartCloset.RECOVERY_PREFIX;

  const CATEGORIES = SmartCloset.CATEGORIES;

  const CATEGORY_ORDER = SmartCloset.CATEGORY_ORDER;
  const BUILD_AROUND_GROUPS = [
    { id: "tops", label: "Tops", categories: ["top"] },
    { id: "bottoms", label: "Bottoms", categories: ["bottom"] },
    { id: "shoes", label: "Shoes", categories: ["shoes"] },
    { id: "layers", label: "Layers", categories: ["layer"] },
    { id: "accessories", label: "Accessories", categories: ["accessory", "socks"] },
    { id: "belts", label: "Belts", categories: ["belt"] }
  ];

  const OCCASIONS = {
    work: {
      id: "work",
      label: "Work / Office",
      targetFormality: 4,
      formalityGap: 3,
      slots: [
        { key: "top", label: "Top", categories: ["top"] },
        { key: "bottom", label: "Bottom", categories: ["bottom"] },
        { key: "shoes", label: "Shoes", categories: ["shoes"] },
        { key: "belt", label: "Belt", categories: ["belt"] }
      ]
    },
    friday: {
      id: "friday",
      label: "Friday Jeans",
      targetFormality: 3,
      formalityGap: 4,
      slots: [
        { key: "top", label: "Top", categories: ["top"] },
        { key: "bottom", label: "Jeans/Bottom", categories: ["bottom"] },
        { key: "shoes", label: "Shoes", categories: ["shoes"] },
        { key: "belt", label: "Belt", categories: ["belt"] }
      ]
    },
    casual: {
      id: "casual",
      label: "Casual",
      targetFormality: 2,
      formalityGap: 5,
      slots: [
        { key: "top", label: "Top", categories: ["top"] },
        { key: "bottom", label: "Bottom", categories: ["bottom"] },
        { key: "shoes", label: "Shoes", categories: ["shoes"] }
      ]
    },
    date: {
      id: "date",
      label: "Date",
      targetFormality: 3,
      formalityGap: 4,
      slots: [
        { key: "top", label: "Top", categories: ["top"] },
        { key: "bottom", label: "Bottom", categories: ["bottom"] },
        { key: "shoes", label: "Shoes", categories: ["shoes"] }
      ],
      optionalSlots: [
        { key: "extra", label: "Extra", categories: ["accessory", "belt"], chance: 0.7 }
      ]
    },
    gym: {
      id: "gym",
      label: "Legacy Gym / Errands",
      targetFormality: 1,
      formalityGap: 6,
      slots: [
        { key: "top", label: "Top", categories: ["top"] },
        { key: "bottom", label: "Bottom/Shorts", categories: ["bottom"] },
        { key: "shoes", label: "Shoes", categories: ["shoes"] }
      ]
    },
    athletic: {
      id: "athletic",
      label: "Athletic",
      targetFormality: 1,
      formalityGap: 6,
      slots: [
        { key: "top", label: "Top", categories: ["top"] },
        { key: "bottom", label: "Bottom/Shorts", categories: ["bottom"] },
        { key: "shoes", label: "Shoes", categories: ["shoes"] }
      ]
    }
  };

  const OCCASION_ORDER = ["work", "friday", "casual", "date", "athletic"];
  const THEME_VALUES = ["system", "light", "dark"];
  const AFTER_LOGGING_VALUES = ["confirm_keep", "keep", "clear"];
  const BELT_MODES = ["required", "optional", "none"];
  const COLOR_OPTIONS = SmartCloset.COLOR_PALETTE;
  const COLOR_SWATCH_TOKENS = Object.freeze({
    black: "black", white: "white", "off-white": "off-white", cream: "cream", gray: "gray",
    charcoal: "charcoal", "dark gray": "dark-gray", navy: "navy", blue: "blue", "light blue": "light-blue",
    brown: "brown", tan: "tan", khaki: "khaki", olive: "olive", green: "green", red: "red",
    burgundy: "burgundy", pink: "pink", purple: "purple", orange: "orange", yellow: "yellow",
    multicolor: "multicolor"
  });
  const PIECE_ICONS = Object.freeze({
    lock: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="11" width="14" height="9" rx="2.500"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`,
    wash: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="4" y="3" width="16" height="18" rx="3"/><circle cx="12" cy="13.500" r="4.500"/><path d="M8 7h.01M11 7h.01"/></svg>`,
    remove: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.500"/><path d="M8.500 12h7"/></svg>`,
    edit: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m5 19 .8-3.800L16 5l3 3L8.800 18.200Z"/></svg>`
  });
  const CUSTOM_COLOR_VALUE = "__custom__";
  const OCCASION_PRESETS = {
    office: ["work", "friday", "date"],
    casual: ["friday", "casual", "athletic"],
    all: OCCASION_ORDER,
    clear: []
  };
  const FEEDBACK_REASONS = [
    ["colors", "These colors do not work together"],
    ["top_pants", "Top and pants do not work together"],
    ["shoes", "Shoes do not work with the outfit"],
    ["belt_shoes", "Belt and shoes do not match"],
    ["too_formal", "Too formal"],
    ["too_casual", "Too casual"],
    ["weather", "Wrong for the weather"],
    ["exact", "I only dislike this exact outfit"],
    ["other", "Other"]
  ];

  let storageWriteLocked = false;
  let loadIssue = null;
  let migrationInfo = { migrated: false, recoveryCreated: false };
  let primaryBytes = null;
  let appState = loadState();
  let currentOutfit = null;
  let resultState = "empty";
  let pendingBanFeedback = null;
  let swapTargetItemId = null;
  let logInProgress = false;
  let editingItemId = null;
  let addSimilarSourceId = null;
  let itemSaveInProgress = false;
  let itemEditorBaseline = "";
  let itemEditorOriginalColors = { primary: "", secondary: "" };
  let activePresetId = "";
  let activePresetBaseline = null;
  let itemValidationAttempted = false;
  let pendingEditorExit = null;
  let pendingDuplicateDecision = null;
  let duplicateWarningBypassSignature = "";
  let unloadGuardActive = false;
  let lastInputWasKeyboard = false;
  let relationshipRendered = { prefer: false, never: false };
  let rerollSession = createRerollSession();
  let contextSession = createContextSession();
  let weatherBusy = false;
  let weatherRefreshPromise = null;
  let weatherRevision = 0;
  let weatherMessage = "";
  let weatherSessionFetchedAt = "";
  let locationPermission = "unknown";
  let generationPromise = null;
  let generationIndexes = null;
  let signals = Signals.load(localStorage);
  // Outfits shown since the app opened, so a swipe back can return to one.
  let trail = [];
  let trailAt = -1;
  let washMode = false;
  // Safari does not focus a clicked button, so a closed dialog has nowhere to
  // return focus unless the opener is remembered.
  let itemDialogInvoker = null;
  let swipeMoved = false;
  let justLogged = false;
  let loggedAt = -Infinity;
  let manualSelectedItemIds = new Set();
  let manualItemSearch = "";
  let historyView = null;
  let historyEditorDay = "";
  let editingHistoryId = null;
  let historyEditorBaseline = "";
  let historyEditorOriginalRecord = null;
  let historyEditorInvoker = null;
  let pendingHistoryExit = null;
  let historySaveInProgress = false;
  let manualRetainedItemIds = new Set();
  let manualCategoryOpenState = new Map();
  let swapInvoker = null;
  let itemNameSuggestionState = null;
  let insightsRange = "all";
  let replayResult = null;
  let replayIndex = 0;
  let insightsCompositionScope = "all";
  let insightsCoverageResult = null;
  let insightsEvaluationResult = null;
  let insightsCoverageRunToken = 0;
  let insightsSourceFingerprint = "";
  let insightsAnalysisDate = "";
  const weatherNow = typeof window.__FIT_ROULETTE_NOW__ === "function" ? window.__FIT_ROULETTE_NOW__ : () => Date.now();
  const weatherClient = ContextEngine.createWeatherClient({
    fetchImpl: typeof window.fetch === "function" ? window.fetch.bind(window) : null,
    geolocation: navigator.geolocation,
    now: weatherNow
  });
  let closetFilters = {
    search: "",
    category: "all",
    subtype: "all",
    color: "all",
    pattern: "all",
    formality: "all",
    occasion: "all",
    status: "available"
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  document.addEventListener("DOMContentLoaded", init);

  function init() {
    applyTheme(appState.settings.theme);
    renderStaticOptions();
    initializeGenerateOccasion();
    bindEvents();
    bindSwipe();
    setActiveScreen("generate");
    renderAll();
    registerServiceWorker();
    Promise.resolve(ensureAutomaticWeather("startup")).catch(() => {});
    if (signals.events.length && !signals.taste) scheduleLearning();
  }

  function bindEvents() {
    document.addEventListener("pointerdown", () => { lastInputWasKeyboard = false; }, true);
    document.addEventListener("keydown", (event) => {
      if (["Tab", "Enter", " "].includes(event.key)) lastInputWasKeyboard = true;
    }, true);
    $$(".tab-button").forEach((button) => {
      button.addEventListener("click", () => setActiveScreen(button.dataset.screen));
    });

    $$("[data-segment]").forEach((button) => {
      button.addEventListener("click", () => setActiveScreen(button.dataset.segment));
    });

    $("#quickAddBtn").addEventListener("click", (event) => {
      setActiveScreen("closet");
      openItemDialog();
      itemDialogInvoker = event.currentTarget;
    });

    $("#closetDensityBtn").addEventListener("click", () => {
      const detailed = $("#closetDensityBtn").getAttribute("aria-pressed") !== "true";
      $("#closetDensityBtn").setAttribute("aria-pressed", String(detailed));
      $("#closetDensityBtn").textContent = detailed ? "Hide details" : "Show details";
      $("#closetList").classList.toggle("is-detailed", detailed);
    });
    $("#generateBtn").addEventListener("click", () => generateAndRender({ mode: "generate" }));
    $("#rerollBtn").addEventListener("click", () => generateAndRender({ mode: "reroll" }));
    $("#previousOutfitBtn").addEventListener("click", showPrevious);
    $("#logBtn").addEventListener("click", logCurrentOutfit);
    // These take the place of "Wear it", so the second half of a double tap
    // lands on them. Ignore taps until the change has been seen.
    const settled = () => performance.now() - loggedAt > 600;
    $("#undoLogBtn").addEventListener("click", () => { if (settled()) undoLog(); });
    $("#anotherOutfitBtn").addEventListener("click", () => {
      if (!settled()) return;
      Object.assign(todayState(), { status: "ready", logId: "" });
      generateAndRender({ mode: "generate" });
    });
    $("#reasons").addEventListener("click", handleReason);
    $("#outfitResult").addEventListener("click", (event) => { handleResultAction(event); handleFigureTap(event); });
    $("#weatherPill").addEventListener("click", () => {
      renderWeatherControls();
      openDialog($("#adjustDialog"));
      $("#adjustTitle").focus?.({ preventScroll: true });
    });
    $("#layerPlanBtn").addEventListener("click", () => {
      const plan = planForToday();
      if (!plan.length) return;
      renderLayerPlan(currentOutfit, plan);
      openDialog($("#layerDialog"));
      $(".item-form", $("#layerDialog")).scrollTop = 0;
      $("#layerTitle").focus({ preventScroll: true });
    });
    $("#closeLayerBtn").addEventListener("click", () => closeDialog($("#layerDialog")));
    $("#layerDialog").addEventListener("click", (event) => {
      if (event.target === $("#layerDialog")) closeDialog($("#layerDialog"));
    });
    $("#layerDialog").addEventListener("close", () => {
      $("#layerFigure").replaceChildren();
      $("#layerTimes").onclick = null;
      if (!$("#layerPlanBtn").hidden) $("#layerPlanBtn").focus({ preventScroll: true });
    });
    $("#closeAdjustBtn").addEventListener("click", closeAdjust);
    $("#adjustDialog").addEventListener("cancel", (event) => { event.preventDefault(); closeAdjust(); });
    $("#adjustDialog").addEventListener("click", (event) => { if (event.target === $("#adjustDialog")) closeAdjust(); });
    $("#backupReminder").addEventListener("click", handleBackupReminder);
    $("#pieceActions").addEventListener("click", handlePieceAction);
    $("#washShelf").addEventListener("click", (event) => {
      const button = event.target.closest("[data-clean]");
      if (!button) return;
      const ids = button.dataset.clean ? [button.dataset.clean] : laundry().map((item) => item.id);
      if (markClean(ids)) showToast(ids.length === 1 ? `${findItem(ids[0])?.name || "It"} is back.` : "All clean.");
    });
    $("#categoryChips").addEventListener("click", (event) => {
      const button = event.target.closest("[data-category-chip]");
      if (!button) return;
      closetFilters.category = button.dataset.categoryChip;
      $("#closetCategory").value = closetFilters.category;
      renderCloset();
    });
    $("#clearSignalsBtn").addEventListener("click", clearSignals);
    $("#todayLoggedNotice").addEventListener("click", (event) => {
      if (event.target.closest("[data-today-log-id]")) {
        historyView?.reset();
        setActiveScreen("history");
      }
    });
    $("#manualLogGenerateBtn").addEventListener("click", (event) => openManualLogDialog({ invoker: event.currentTarget }));
    $("#manualLogHistoryBtn").addEventListener("click", (event) => openManualLogDialog({ invoker: event.currentTarget, day: historyView?.selectedDay() }));
    $("#manualLogForm").addEventListener("submit", saveManualLog);
    $("#closeManualLogBtn").addEventListener("click", (event) => {
      // Safari does not focus a clicked button; "Continue Editing" returns here.
      event.currentTarget?.focus?.({ preventScroll: true });
      requestHistoryEditorExit("close");
    });
    $("#manualLogDialog").addEventListener("cancel", (event) => {
      event.preventDefault();
      requestHistoryEditorExit("escape");
    });
    $("#manualLogDialog").addEventListener("click", (event) => {
      if (event.target === $("#manualLogDialog")) requestHistoryEditorExit("backdrop");
    });
    $("#manualLogForm").addEventListener("input", handleHistoryEditorMutation);
    $("#manualLogForm").addEventListener("change", handleHistoryEditorMutation);
    $("#manualLogDate").addEventListener("change", renderManualContextNotice);
    $("#manualIncludeUnavailable").addEventListener("change", handleManualAvailabilityChange);
    $("#manualItemSearch").addEventListener("input", (event) => {
      manualItemSearch = event.target.value;
      renderManualItemPicker();
    });
    $("#manualItemPicker").addEventListener("change", handleManualItemSelection);
    $("#manualSelectedSummary").addEventListener("click", handleManualSelectedSummaryClick);
    $("#swapChoices").addEventListener("click", handleSwapChoice);
    $("#closeSwapDialogBtn").addEventListener("click", () => closeSwapDialog({ restoreFocus: true }));
    $("#swapDialog").addEventListener("cancel", (event) => {
      event.preventDefault();
      closeSwapDialog({ restoreFocus: true });
    });
    $("#swapDialog").addEventListener("click", (event) => {
      if (event.target === $("#swapDialog")) closeSwapDialog({ restoreFocus: true });
    });
    $("#feedbackForm").addEventListener("submit", saveBanFeedback);
    $("#feedbackForm").addEventListener("change", updateFeedbackOtherVisibility);
    $("#dismissFeedbackBtn").addEventListener("click", finishBanFeedback);
    $("#skipFeedbackBtn").addEventListener("click", finishBanFeedback);
    $("#useCurrentLocationBtn").addEventListener("click", () => ensureAutomaticWeather("use-current-location", { force: true, userInitiated: true }));
    $("#enableForecastBtn").addEventListener("click", async () => {
      const enabled = await ensureAutomaticWeather("use-current-location", { force: true, userInitiated: true });
      if (enabled && $("#adjustDialog").open) $("#adjustTitle").focus({ preventScroll: true });
    });
    $("#refreshWeatherBtn").addEventListener("click", () => ensureAutomaticWeather("explicit-refresh", { force: true, userInitiated: true }));
    $("#disableWeatherBtn").addEventListener("click", disableAutomaticWeather);
    $("#manageWeatherBtn").addEventListener("click", () => {
      closeDialog($("#adjustDialog"));
      setActiveScreen("settings");
      $("#weatherSettingsTitle")?.focus?.({ preventScroll: false });
    });
    $("#contextMode").addEventListener("change", handleContextControlChange);
    $("#acceptStaleWeather").addEventListener("change", handleContextControlChange);
    $("#manualTemperature").addEventListener("input", handleContextControlChange);
    $("#manualCondition").addEventListener("change", handleContextControlChange);
    $("#temperatureUnit").addEventListener("change", changeTemperatureUnit);
    $("#feelsAdjustment").addEventListener("change", handleContextControlChange);
    $("#contextExposure").addEventListener("change", handleContextControlChange);
    $("#expectRain").addEventListener("change", handleContextControlChange);
    $("#ignoreWeather").addEventListener("change", handleContextControlChange);
    $("#occasionSelect").addEventListener("change", () => {
      handleGenerationContextChange();
      clearLockUnlessAllowed();
      if (resultState === "logged") Object.assign(todayState(), { status: "ready", logId: "" });
      todayState().touched = true;
      performGenerationAndRender({ mode: "generate" });
    });
    $("#buildAroundCategorySelect").addEventListener("change", handleBuildAroundCategoryChange);
    $("#buildAroundSelect").addEventListener("change", () => { handleGenerationContextChange(); repickQuietly(); });

    $("#closetSearch").addEventListener("input", (event) => {
      closetFilters.search = event.target.value;
      renderCloset();
    });

    ["category", "subtype", "color", "pattern", "formality", "occasion", "status"].forEach((key) => {
      $(`#closet${capitalize(key)}`).addEventListener("change", (event) => {
        closetFilters[key] = event.target.value;
        renderCloset();
      });
    });
    $("#clearClosetFiltersBtn").addEventListener("click", clearClosetFilters);

    $("#closetList").addEventListener("click", handleClosetAction);
    $("#freshSetup").addEventListener("click", handleFreshSetupAction);
    $("#reviewQueue").addEventListener("click", handleReviewQueueAction);
    $("#historyList").addEventListener("click", handleHistoryAction);

    $("#exportBtn").addEventListener("click", exportBackup);
    $("#recoveryDownloads").addEventListener("click", handleRecoveryDownload);
    $("#importBtn").addEventListener("click", () => $("#importFile").click());
    $("#importFile").addEventListener("change", importBackup);
    $("#resetDemoBtn").addEventListener("click", resetDemoData);
    $("#clearBansBtn").addEventListener("click", clearBannedCombos);
    $("#themeSelect").addEventListener("change", (event) => updateTheme(event.target.value));
    $("#afterLoggingSelect").addEventListener("change", (event) => updateAfterLogging(event.target.value));
    $("#defaultOccasionSelect").addEventListener("change", (event) => updateDefaultOccasion(event.target.value));

    $("#insightsRangeSelect")?.addEventListener("change", (event) => {
      insightsRange = Insights?.RANGE_VALUES?.includes(event.target.value) ? event.target.value : "all";
      insightsEvaluationResult = null;
      renderInsights();
    });
    $("#insightsCompositionScope")?.addEventListener("change", (event) => {
      insightsCompositionScope = event.target.value === "available" ? "available" : "all";
      renderInsights();
    });
    ["#insightsCoverageOccasion", "#insightsCoverageContext", "#insightsCoverageBuildAround"].forEach((selector) => {
      $(selector)?.addEventListener("change", () => {
        if (selector === "#insightsCoverageOccasion") renderInsightsBuildAroundOptions();
        invalidateInsightsCoverage();
      });
    });
    $("#runCoverageBtn")?.addEventListener("click", runInsightsCoverage);
    $("#closetReplay")?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-replay-step]");
      if (!button || !replayResult?.examples.length) return;
      replayIndex = (replayIndex + Number(button.dataset.replayStep) + replayResult.examples.length) % replayResult.examples.length;
      renderReplayExample();
    });
    $("#runEvaluationBtn")?.addEventListener("click", runClosetEvaluation);

    $("#itemForm").addEventListener("submit", saveItemFromForm);
    $("#itemForm").addEventListener("click", handleItemFormClick);
    $("#itemForm").addEventListener("input", handleItemFormMutation);
    $("#itemForm").addEventListener("change", handleItemFormMutation);
    $("#itemCategory").addEventListener("change", () => {
      renderSubtypeOptions();
      clearActivePreset();
      applyTemplate($("#itemSubtype").value, { presetInteraction: false });
    });
    $("#itemSubtype").addEventListener("change", () => {
      clearActivePreset();
      applyTemplate($("#itemSubtype").value, { presetInteraction: false });
    });
    $("#itemPattern").addEventListener("change", updateSecondaryColorAvailability);
    $("#itemPrimaryColor").addEventListener("change", () => updateColorControl("primary", true));
    $("#itemSecondaryColor").addEventListener("change", () => updateColorControl("secondary", true));
    $("#preferItemsGroup").addEventListener("change", () => renderRelationshipChoiceGroup("prefer"));
    $("#neverItemsGroup").addEventListener("change", () => renderRelationshipChoiceGroup("never"));
    $("#preferDetails").addEventListener("toggle", () => handleRelationshipDisclosureToggle("prefer"));
    $("#neverDetails").addEventListener("toggle", () => handleRelationshipDisclosureToggle("never"));
    $("#preferItemsChoices").addEventListener("change", handleRelationshipChoice);
    $("#neverItemsChoices").addEventListener("change", handleRelationshipChoice);
    $("#preferItemsLegacy").addEventListener("change", handleRelationshipChoice);
    $("#neverItemsLegacy").addEventListener("change", handleRelationshipChoice);
    $("#saveGenerateBtn").addEventListener("click", () => saveItemFromEditor({ generateAfter: true }));
    $("#saveAddSimilarBtn").addEventListener("click", () => saveItemFromEditor({ addSimilarAfter: true }));
    $("#closeItemDialogBtn").addEventListener("click", () => requestEditorExit("close"));
    $("#addSimilarBtn").addEventListener("click", addSimilarFromDialog);
    $("#permanentDeleteBtn").addEventListener("click", permanentlyDeleteFromDialog);
    $("#itemName").addEventListener("input", handleItemNameInput);
    $("#itemDialog").addEventListener("cancel", handleItemDialogCancel);
    $("#itemDialog").addEventListener("click", handleItemDialogBackdrop);
    $("#saveItemExitBtn").addEventListener("click", savePendingEditorExit);
    $("#discardItemExitBtn").addEventListener("click", discardPendingEditorExit);
    $("#continueItemExitBtn").addEventListener("click", continuePendingEditorExit);
    $("#itemExitDialog").addEventListener("cancel", (event) => {
      event.preventDefault();
      continuePendingEditorExit();
    });
    $("#saveHistoryExitBtn").addEventListener("click", savePendingHistoryExit);
    $("#discardHistoryExitBtn").addEventListener("click", discardPendingHistoryExit);
    $("#continueHistoryExitBtn").addEventListener("click", continuePendingHistoryExit);
    $("#historyExitDialog").addEventListener("cancel", (event) => {
      event.preventDefault();
      continuePendingHistoryExit();
    });
    $("#reviewDuplicateBtn").addEventListener("click", reviewDuplicateCandidate);
    $("#saveDuplicateAnywayBtn").addEventListener("click", saveDuplicateAnyway);
    $("#continueDuplicateEditingBtn").addEventListener("click", continueDuplicateEditing);
    $("#duplicateDialog").addEventListener("cancel", (event) => {
      event.preventDefault();
      continueDuplicateEditing();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        if (document.documentElement.dataset?.view === "history") historyView?.resume();
        ensureAutomaticWeather("visible-resume");
        renderInsights();
      } else cancelWeather();
    });
    window.addEventListener("pagehide", cancelWeather);
    window.addEventListener("storage", (event) => {
      if (event.key !== STORAGE_KEY && event.key !== null) return;
      if (!weatherStorageCurrent()) {
        cancelWeather();
        renderWeatherControls();
        adoptOtherTab();
      }
    });
    window.addEventListener("pageshow", () => {
      adoptOtherTab();
      if (document.documentElement.dataset?.view === "history") historyView?.resume();
      ensureAutomaticWeather("pageshow");
    });
    window.addEventListener("online", () => ensureAutomaticWeather("online"));
    window.addEventListener("popstate", handleEditorNavigation);
  }

  function renderStaticOptions() {
    renderGenerateOccasionOptions();

    const categoryOptions = CATEGORY_ORDER.map((id) => {
      return `<option value="${id}">${escapeHtml(CATEGORIES[id])}</option>`;
    }).join("");

    $("#itemCategory").innerHTML = categoryOptions;
    $("#closetCategory").innerHTML = `<option value="all">All categories</option>${categoryOptions}`;
    $("#closetPattern").innerHTML = `<option value="all">All patterns</option>${SmartCloset.PATTERNS.map((value) => `<option value="${escapeAttribute(value)}">${escapeHtml(SmartCloset.titleCase(value))}</option>`).join("")}`;
    $("#closetStatus").innerHTML = [
      ["available", "Currently Available"],
      ["unavailable", "Unavailable"],
      ["archived", "Archived"],
      ["all", "All statuses"]
    ].map(([value, label]) => `<option value="${value}">${label}</option>`).join("");
    renderSubtypeOptions();

    renderItemOccasionOptions(false);

    const quickTemplates = ["polo", "t-shirt", "button-down", "sweater", "jeans", "dress pants", "chinos", "cargos", "athletic shorts", "sneakers", "athletic/running shoes", "dress shoes", "boots", "jacket", "hoodie"];
    $("#templateChips").innerHTML = quickTemplates.map((id) => {
      return `<button class="mini-button selection-button" type="button" data-template-id="${escapeAttribute(id)}" aria-pressed="false"><span class="selection-indicator" aria-hidden="true">&#10003;</span>${escapeHtml(SmartCloset.titleCase(id))}</button>`;
    }).join("");

    renderColorChoiceButtons("primary");
    renderColorChoiceButtons("secondary");

    renderColorOptions();
    $("#itemPattern").innerHTML = SmartCloset.PATTERNS.map((value) => `<option value="${value}">${escapeHtml(SmartCloset.titleCase(value))}</option>`).join("");
    $("#itemFormality").innerHTML = Object.entries(SmartCloset.FORMALITY_LABELS).map(([value, label]) => `<option value="${value}">${value}. ${escapeHtml(label)}</option>`).join("");
    $("#itemSleeveLength").innerHTML = SmartCloset.SLEEVE_LENGTHS.map((value) => `<option value="${value}">${escapeHtml(SmartCloset.titleCase(value))}</option>`).join("");
    $("#itemBottomLength").innerHTML = SmartCloset.BOTTOM_LENGTHS.map((value) => `<option value="${value}">${escapeHtml(SmartCloset.titleCase(value))}</option>`).join("");
    $("#itemWarmth").innerHTML = SmartCloset.WARMTH_LEVELS.map((value) => `<option value="${value}">${escapeHtml(SmartCloset.titleCase(value))}</option>`).join("");
    $("#itemRainPolicy").innerHTML = SmartCloset.RAIN_POLICIES.map((value) => `<option value="${value}">${escapeHtml(value === "avoid" ? "Avoid rain / snow" : SmartCloset.titleCase(value))}</option>`).join("");
    const protectionOptions = SmartCloset.PROTECTION_LEVELS.map((value) => `<option value="${value}">${escapeHtml(value === "protected" ? "Protective" : SmartCloset.titleCase(value))}</option>`).join("");
    $("#itemRainProtection").innerHTML = protectionOptions;
    $("#itemWindProtection").innerHTML = protectionOptions;

    renderManualLogOccasionOptions(false);

    renderDefaultOccasionOptions();
    renderInsightsOptions();

    $("#feedbackChoices").innerHTML = FEEDBACK_REASONS.map(([value, label]) => {
      return `
        <label class="feedback-choice">
          <input type="radio" name="feedbackReason" value="${value}">
          <span>${escapeHtml(label)}</span>
        </label>
      `;
    }).join("");
  }

  function renderAll() {
    renderGenerateOccasionOptions();
    renderBuildAroundOptions();
    renderLabelSuggestions();
    renderDataSafetyNotice();
    renderFreshSetup();
    renderReviewQueue();
    renderCloset();
    if (document.documentElement.dataset?.view === "history") historyView?.refresh();
    renderSettings();
    renderWeatherControls();
    renderResult();
    prepareToday();
    renderTodayLoggedNotice();
    renderInsights();
  }

  function renderSubtypeOptions(selectedValue = "") {
    const category = $("#itemCategory")?.value || "top";
    const values = SmartCloset.SUBTYPES[category] || ["other"];
    $("#itemSubtype").innerHTML = values.map((value) => `<option value="${escapeAttribute(value)}">${escapeHtml(SmartCloset.titleCase(value))}</option>`).join("");
    $("#itemSubtype").value = values.includes(selectedValue) ? selectedValue : values[0];
    $("#sleeveLengthField").hidden = !["top", "layer"].includes(category);
    $("#bottomLengthField").hidden = category !== "bottom";
    renderLayerControls();
  }

  function renderItemOccasionOptions(includeLegacy) {
    const ids = includeLegacy ? [...OCCASION_ORDER, "gym"] : OCCASION_ORDER;
    $("#itemOccasions").innerHTML = ids.map((id) => {
      const occasion = OCCASIONS[id];
      return `
        <label class="check-pill ${id === "gym" ? "legacy-occasion" : ""}">
          <input type="checkbox" name="itemOccasion" value="${occasion.id}">
          <span>${escapeHtml(occasion.label)}${id === "gym" ? " (stored; choose Athletic or Casual when known)" : ""}</span>
        </label>
      `;
    }).join("");
  }

  function renderDefaultOccasionOptions() {
    const includeLegacy = appState.settings.defaultOccasion === "gym";
    const ids = includeLegacy ? [...OCCASION_ORDER, "gym"] : OCCASION_ORDER;
    $("#defaultOccasionSelect").innerHTML = ids.map((id) => `<option value="${id}">${escapeHtml(OCCASIONS[id].label)}</option>`).join("");
  }

  function renderGenerateOccasionOptions() {
    const select = $("#occasionSelect");
    const previous = select.value;
    const includeLegacy = appState.wardrobe.some((item) => item.occasions.includes("gym"))
      || appState.history.some((record) => record.occasion === "gym")
      || appState.settings.defaultOccasion === "gym";
    const ids = includeLegacy ? [...OCCASION_ORDER, "gym"] : OCCASION_ORDER;
    select.innerHTML = ids.map((id) => {
      const occasion = OCCASIONS[id];
      const suffix = id === "gym" ? " (legacy closet only)" : "";
      return `<option value="${occasion.id}">${escapeHtml(occasion.label + suffix)}</option>`;
    }).join("");
    select.value = ids.includes(previous) ? previous : (ids.includes(appState.settings.defaultOccasion) ? appState.settings.defaultOccasion : "work");
  }

  function initializeGenerateOccasion() {
    const saved = validOccasion(appState.settings.defaultOccasion);
    $("#occasionSelect").value = OCCASION_ORDER.includes(saved) || (saved === "gym" && $("#occasionSelect").innerHTML.includes('value="gym"')) ? saved : "work";
  }

  const SCREEN_TITLES = { generate: "Today", closet: "Closet", history: "History", insights: "Insights", settings: "Settings" };
  function setActiveScreen(screenName) {
    $("#toast").hidden = true;
    $("#screenTitle").textContent = SCREEN_TITLES[screenName] || "Fit Roulette";
    $("#screenEyebrow").textContent = screenName === "generate" ? todayLabel() : "";
    const root = document.documentElement;
    const previousView = root.dataset?.view;
    if (root.dataset) root.dataset.view = screenName;
    if (screenName === "history") {
      historyView ||= window.FitRouletteHistory.create({ getState: () => appState, escapeHtml, card: historyCard });
      historyView.refresh();
    }
    if (screenName === "insights") {
      cancelWeather();
      showReplay();
    }
    if (screenName === "generate" && previousView && previousView !== "generate") ensureAutomaticWeather("today");
    $$("[data-segment]").forEach((button) => {
      if (button.dataset.segment === screenName) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    window.scrollTo?.(0, 0);
    $$(".screen").forEach((screen) => {
      screen.classList.toggle("is-active", screen.id === `screen-${screenName}`);
    });

    $$(".tab-button").forEach((button) => {
      // Insights lives under History, so its tab stays lit there.
      const active = button.dataset.screen === screenName || (screenName === "insights" && button.dataset.screen === "history" && Boolean(button.closest?.(".tabbar")));
      button.classList.toggle("is-active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
  }

  function todayLabel() {
    return new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date());
  }

  function closeAdjust() {
    closeDialog($("#adjustDialog"));
    $("#weatherPill").focus?.({ preventScroll: true });
  }

  // A new occasion can rule out the piece you asked to keep.
  function clearLockUnlessAllowed() {
    const item = findItem($("#buildAroundSelect").value);
    if (item && !matchesOccasion(item, $("#occasionSelect").value)) {
      $("#buildAroundCategorySelect").value = "";
      renderBuildAroundOptions({ selectedItemId: "", categoryId: "" });
    }
  }

  // Weather or starting-piece changes in the sheet update the outfit behind it.
  function repickQuietly() {
    if (!["outfit", "error"].includes(resultState)) return;
    todayState().touched = true;
    performGenerationAndRender({ mode: "generate", keepShifts: true });
  }

  // Remember the exact bytes we read or successfully wrote, so an old tab
  // cannot save a forecast, an edit or a log over a newer log.
  function writePrimary(bytes) {
    if (changedElsewhere()) {
      // The caller undoes its change first. Then a second try can work.
      setTimeout(() => {
        adoptOtherTab();
        showToast("Your closet changed in another tab. Try again.");
      });
      throw new Error("The closet changed in another tab.");
    }
    localStorage.setItem(STORAGE_KEY, bytes);
    primaryBytes = bytes;
  }

  function changedElsewhere() {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved !== null && saved !== primaryBytes;
  }

  // Another tab saved. Start again from its closet, as a reload would.
  function adoptOtherTab() {
    if (!changedElsewhere()) return;
    closeSwapDialog();
    storageWriteLocked = false;
    loadIssue = null;
    appState = loadState();
    signals = Signals.load(localStorage);
    applyTheme(appState.settings.theme);
    invalidateGenerationState();
    renderAll();
  }

  function weatherStorageCurrent() {
    try { return primaryBytes !== null && primaryBytes === localStorage.getItem(STORAGE_KEY); }
    catch { return false; }
  }

  function loadState() {
    const saved = localStorage.getItem(STORAGE_KEY);
    primaryBytes = saved;
    if (!saved) {
      const fresh = createDefaultState();
      writePrimary(JSON.stringify(fresh));
      return fresh;
    }

    let raw;
    try {
      raw = JSON.parse(saved);
    } catch (error) {
      try {
        migrationInfo.recoveryCreated = preserveRecoveryPayload(saved).created;
      } catch (recoveryError) {
        console.error(recoveryError);
        return loadFailureState(recoveryError, "Saved closet data is malformed and a recovery copy could not be created. The original data remains untouched.");
      }
      return loadFailureState(error, "Saved closet data is malformed. The original data is untouched and editing is locked until a valid backup is imported.");
    }

    try {
      SmartCloset.assertNoSensitiveLocation(raw);
    } catch (error) {
      return loadFailureState(error, "Saved data contains a prohibited location field. The primary value remains untouched and editing is locked.");
    }

    const incomingVersion = Number(raw?.schemaVersion ?? raw?.version ?? 1);
    if (Number.isFinite(incomingVersion) && incomingVersion > SCHEMA_VERSION) {
      return loadFailureState(
        Object.assign(new Error(`Unsupported future schema ${incomingVersion}.`), { code: "UNSUPPORTED_FUTURE_SCHEMA" }),
        `This closet uses schema ${incomingVersion}, which is newer than this app supports. No data was changed.`
      );
    }

    try {
      if (!Number.isFinite(incomingVersion) || incomingVersion < SCHEMA_VERSION) {
        migrationInfo.recoveryCreated = preserveRecoveryPayload(saved).created;
      }
      const result = SmartCloset.migrateAndValidate(raw);
      if (result.migrated) {
        writePrimary(JSON.stringify(result.state));
        migrationInfo.migrated = true;
      }
      return result.state;
    } catch (error) {
      console.error(error);
      return loadFailureState(error, "Smart Closet migration could not be completed safely. The original data is untouched and editing is locked.");
    }
  }

  function preserveRecoveryPayload(payload, options = {}) {
    try {
      const existing = localStorage.getItem(RECOVERY_KEY);
      if (existing === payload) return { created: false, key: RECOVERY_KEY, retained: true };
      if (existing === null) {
        localStorage.setItem(RECOVERY_KEY, payload);
        return { created: true, key: RECOVERY_KEY, retained: true };
      }
      if (options.allowAdditional !== true) return { created: false, key: RECOVERY_KEY, retained: false };
      const key = `${RECOVERY_PREFIX}${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(key, payload);
      return { created: true, key, retained: true };
    } catch (error) {
      console.error(error);
      throw Object.assign(new Error("Could not create the required recovery copy."), { code: "RECOVERY_WRITE_FAILED" });
    }
  }

  function loadFailureState(error, message) {
    storageWriteLocked = true;
    loadIssue = { code: error?.code || "LOAD_FAILED", message };
    const safeState = SmartCloset.createFreshState();
    safeState.setup = { completed: true, choice: "recovery" };
    return safeState;
  }

  function saveState() {
    if (storageWriteLocked) {
      showToast("Data is locked to protect the original closet. Import a valid backup to continue.");
      return false;
    }
    try {
      SmartCloset.validateState(appState);
      writePrimary(JSON.stringify(appState));
      return true;
    } catch (error) {
      console.error(error);
      showToast("Could not save locally. Storage may be full.");
      return false;
    }
  }

  // Change the closet and save it, or change nothing. A full disk must never
  // leave the screen showing something that was not kept.
  function commitCloset(change) {
    const before = JSON.stringify(appState);
    change();
    if (saveState()) return true;
    appState = JSON.parse(before);
    invalidateGenerationIndexes();
    return false;
  }

  function createDefaultState() {
    return SmartCloset.createFreshState();
  }

  function normalizeState(raw) {
    return SmartCloset.migrateAndValidate(raw).state;
  }

  function normalizeSettings(settings) {
    const theme = THEME_VALUES.includes(settings?.theme) ? settings.theme : "system";
    const afterLogging = AFTER_LOGGING_VALUES.includes(settings?.afterLogging) ? settings.afterLogging : "confirm_keep";
    const defaultOccasion = validOccasion(settings?.defaultOccasion);
    const weather = settings?.weather && typeof settings.weather === "object" ? settings.weather : {};
    return {
      theme,
      afterLogging,
      defaultOccasion,
      weather: {
        automatic: weather.automatic === true,
        unit: ContextEngine.UNITS.includes(weather.unit) ? weather.unit : "f",
        cached: ContextEngine.normalizeCachedWeather(weather.cached),
        legacyManual: weather.legacyManual && typeof weather.legacyManual === "object" ? weather.legacyManual : null
      }
    };
  }

  function normalizeItem(item) {
    return SmartCloset.createItem(item);
  }

  function normalizeHistoryRecord(record) {
    if (!record || typeof record !== "object") return null;
    const itemIds = unique(toArray(record.itemIds || record.items).map(String));
    if (!itemIds.length) return null;
    return {
      id: stringOr(record.id, uid("log")),
      date: stringOr(record.date, new Date().toISOString()),
      occasion: normalizeOccasionToken(record.occasion) || "casual",
      itemIds,
      itemSnapshots: Array.isArray(record.itemSnapshots) ? record.itemSnapshots : [],
      source: record.source === "manual" ? "manual" : "generated",
      note: stringOr(record.note, ""),
      context: ContextEngine.normalizeHistoryContext(record.context)
    };
  }

  function normalizeBannedCombo(combo) {
    if (!combo || typeof combo !== "object") return null;
    const itemIds = unique(toArray(combo.itemIds).map(String)).sort();
    if (!itemIds.length) return null;
    return {
      id: stringOr(combo.id, uid("ban")),
      itemIds,
      occasion: normalizeOccasionToken(combo.occasion) || "",
      createdAt: stringOr(combo.createdAt, new Date().toISOString())
    };
  }

  function normalizeFeedbackRecord(record) {
    if (!record || typeof record !== "object") return null;
    const validReasons = FEEDBACK_REASONS.map(([value]) => value);
    return {
      id: stringOr(record.id, uid("feedback")),
      bannedComboId: stringOr(record.bannedComboId, ""),
      reason: validReasons.includes(record.reason) ? record.reason : "other",
      itemIds: unique(toArray(record.itemIds).map(String)),
      pairItemIds: unique(toArray(record.pairItemIds).map(String)).slice(0, 2),
      note: stringOr(record.note, ""),
      createdAt: stringOr(record.createdAt, new Date().toISOString())
    };
  }

  function renderBuildAroundOptions(options = {}) {
    const categorySelect = $("#buildAroundCategorySelect");
    const itemSelect = $("#buildAroundSelect");
    const itemField = $("#buildAroundItemField");
    const activeItems = appState.wardrobe.filter(isAvailable).sort(sortItems);
    const availableGroups = buildAroundGroups(activeItems);
    const requestedItemId = options.selectedItemId ?? itemSelect.value ?? "";
    const selectedItem = activeItems.find((item) => item.id === requestedItemId) || null;
    const selectedItemGroup = selectedItem ? buildAroundGroupForItem(selectedItem, availableGroups) : null;
    let categoryId = selectedItemGroup?.id || options.categoryId || categorySelect.value || "";

    if (!availableGroups.some((group) => group.id === categoryId)) {
      categoryId = "";
    }

    categorySelect.innerHTML = [
      `<option value="">Any item</option>`,
      ...availableGroups.map((group) => `<option value="${escapeAttribute(group.id)}">${escapeHtml(group.label)}</option>`)
    ].join("");
    categorySelect.value = categoryId;

    const selectedGroup = availableGroups.find((group) => group.id === categoryId) || null;
    if (!selectedGroup) {
      itemSelect.innerHTML = `<option value="">Any item</option>`;
      itemSelect.value = "";
      itemField.hidden = true;
      return;
    }

    itemSelect.innerHTML = [
      `<option value="">Choose item</option>`,
      ...selectedGroup.items.map((item) => {
        return `<option value="${escapeAttribute(item.id)}">${escapeHtml(buildAroundItemLabel(item, activeItems))}</option>`;
      })
    ].join("");
    itemSelect.value = selectedGroup.items.some((item) => item.id === requestedItemId) ? requestedItemId : "";
    itemField.hidden = false;
  }

  function buildAroundGroups(activeItems) {
    const groups = BUILD_AROUND_GROUPS.map((group) => ({
      ...group,
      items: activeItems.filter((item) => group.categories.includes(item.category))
    })).filter((group) => group.items.length);
    const knownCategories = new Set(BUILD_AROUND_GROUPS.flatMap((group) => group.categories));
    const otherItems = activeItems.filter((item) => !knownCategories.has(item.category));
    if (otherItems.length) {
      groups.push({ id: "other", label: "Other", categories: [], items: otherItems });
    }
    return groups;
  }

  function buildAroundGroupForItem(item, groups = buildAroundGroups(appState.wardrobe.filter(isAvailable))) {
    return groups.find((group) => group.items.some((candidate) => candidate.id === item.id)) || null;
  }

  function buildAroundItemLabel(item, activeItems) {
    const duplicateName = activeItems.some((candidate) => {
      return candidate.id !== item.id && normalizeTag(candidate.name) === normalizeTag(item.name);
    });
    if (!duplicateName) return item.name;
    const detail = item.primaryColor || CATEGORIES[item.category] || item.category;
    return `${item.name} (${detail})`;
  }

  function handleBuildAroundCategoryChange(event) {
    renderBuildAroundOptions({ categoryId: event.target.value, selectedItemId: "" });
    handleGenerationContextChange();
  }

  function handleGenerationContextChange() {
    rerollSession = createRerollSession();
  }

  function renderLabelSuggestions() {
    const suggestions = unique(appState.wardrobe.flatMap((item) => item.labels || []).map(normalizeTag)).filter(Boolean).sort();
    $("#labelSuggestions").innerHTML = suggestions.map((label) => `<option value="${escapeAttribute(label)}"></option>`).join("");
  }

  function renderDataSafetyNotice() {
    const notice = $("#dataSafetyNotice");
    if (!loadIssue) {
      notice.hidden = true;
      notice.textContent = "";
      return;
    }
    notice.hidden = false;
    notice.innerHTML = `<strong>Closet data protected.</strong> ${escapeHtml(loadIssue.message)} <span class="notice-code">${escapeHtml(loadIssue.code)}</span>`;
  }

  function renderFreshSetup() {
    const setup = $("#freshSetup");
    if (appState.setup?.completed || loadIssue) {
      setup.hidden = true;
      setup.innerHTML = "";
      return;
    }
    setup.hidden = false;
    setup.innerHTML = `
      <p class="eyebrow">New closet</p>
      <h2 id="freshSetupTitle">How would you like to start?</h2>
      <p class="small-meta">This choice only appears on a genuinely fresh installation.</p>
      <div class="setup-actions">
        <button class="secondary-button" type="button" data-setup-choice="empty">Start with an empty closet</button>
        <button class="primary-button" type="button" data-setup-choice="quick_add">Add your first item</button>
        <button class="secondary-button" type="button" data-setup-choice="sample">Explore a sample closet</button>
      </div>`;
  }

  function handleFreshSetupAction(event) {
    const button = event.target.closest("[data-setup-choice]");
    if (button) chooseSetup(button.dataset.setupChoice);
  }

  function chooseSetup(choice) {
    if (storageWriteLocked) return;
    const saved = commitCloset(() => {
      if (choice === "sample") appState.wardrobe = sampleWardrobe();
      appState.setup = { completed: true, choice };
    });
    if (!saved) return;
    invalidateGenerationState();
    renderAll();
    if (choice === "quick_add") openItemDialog();
  }

  function renderReviewQueue() {
    const queue = $("#reviewQueue");
    const items = appState.wardrobe.filter((item) => item.review?.status === "needs_review");
    if (!items.length) {
      queue.hidden = true;
      queue.innerHTML = "";
      return;
    }
    queue.hidden = false;
    queue.innerHTML = `
      <div class="review-queue-heading">
        <div><p class="eyebrow">Smart Closet</p><h2 id="reviewQueueTitle">Review Smart Closet Settings</h2></div>
        <span class="count-badge">${items.length}</span>
      </div>
      <p class="small-meta">Generation remains available. Review inferred or ambiguous details whenever convenient.</p>
      <div class="review-items">${items.slice(0, 6).map((item) => `
        <button type="button" class="review-item" data-review-id="${escapeAttribute(item.id)}">
          <span><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.review.reasons[0] || "Confirm structured settings.")}</small></span>
          <span aria-hidden="true">&rsaquo;</span>
        </button>`).join("")}</div>
      ${items.length > 6 ? `<p class="small-meta">${items.length - 6} more items remain in the queue.</p>` : ""}`;
  }

  function handleReviewQueueAction(event) {
    const button = event.target.closest("[data-review-id]");
    if (button) openItemDialog(button.dataset.reviewId);
  }

  function renderTodayLoggedNotice() {
    const notice = $("#todayLoggedNotice");
    const today = dateOnly(new Date());
    const record = appState.history.find((entry) => entry.source === "manual" && dateOnly(entry.date) === today);
    notice.hidden = !record;
    notice.innerHTML = record
      ? `<span><strong>Today's fit is logged</strong><small>From your history</small></span><button class="text-button compact" type="button" data-today-log-id="${escapeAttribute(record.id)}">View in History</button>`
      : "";
  }

  // The Today screen. One outfit, drawn in its real colors, with its pieces
  // named beside it.
  function renderResult(options = {}) {
    $("#occasionTitle").textContent = OCCASIONS[$("#occasionSelect").value]?.label || "Today";
    renderWeatherStateCommunication(
      appState.settings.weather,
      ContextEngine.weatherFreshness(appState.settings.weather.cached, weatherNow()),
      currentEffectiveContext()
    );
    renderWeatherPill();
    const card = $("#outfitResult");
    const stage = $("#stage");
    const logged = resultState === "logged";
    const ready = Boolean(currentOutfit && !currentOutfit.error);
    stage.classList.toggle("is-logged", logged);
    stage.classList.toggle("is-washing", washMode && ready && !logged);
    stage.dataset.sky = skyFor(ready ? currentOutfit.day : currentDay());
    card.classList.toggle("empty-state", !ready && !logged);
    $("#resultActions").hidden = !ready || logged;
    $("#loggedActions").hidden = !logged;
    $("#rerollBtn").hidden = !ready || logged;
    $("#previousOutfitBtn").hidden = !ready || logged || trailAt < 1;
    $("#emptyActions").hidden = ready || logged || !appState.setup?.completed || currentOutfit?.code === "missing";
    $("#outfitWhy").hidden = !ready;
    const plan = planForToday();
    $("#layerPlanBtn").hidden = !plan.length;
    if ($("#layerDialog").open) {
      if (plan.length) renderLayerPlan(currentOutfit, plan);
      else closeDialog($("#layerDialog"));
    }
    $("#manualLogGenerateBtn").hidden = !appState.setup?.completed;
    renderBackupReminder();

    if (logged && !ready) {
      card.innerHTML = `<div class="log-success" role="status">${checkMark()}<h3>Fit logged.</h3><p>Have a good one.</p></div>`;
      return;
    }
    if (!ready) {
      card.innerHTML = emptyStage();
      return;
    }

    const outfit = currentOutfit;
    const slots = figureSlots(outfit);
    const changed = new Set(toArray(outfit.changedItemIds));
    const fresh = options.direction && options.direction !== "swap";
    card.innerHTML = `
      ${logged ? `<p class="stage-badge" role="status">${checkMark()}<span>Wearing it</span></p>` : ""}
      ${washMode && !logged ? `<p class="stage-hint" role="status">Tap what's in the wash</p>` : ""}
      <div class="stage-figure ${fresh ? `enter-${options.direction}` : ""} ${justLogged ? "is-cheering" : ""}">${Art.figure(slots)}</div>
      <ul class="result-list ${fresh ? "enter-list" : ""}">
        ${displayOutfitItems(outfit).map((item) => renderResultItem(item, outfit, logged, changed.has(item.id) && options.direction === "swap")).join("")}
      </ul>`;
    if (options.direction === "swap") $$(".figure-piece", card).forEach((piece) => { if (changed.has(piece.dataset.figureId)) piece.classList.add("is-new"); });
    $("#outfitWhy").innerHTML = whyLines(outfit, plan).map((line) => `<span>${escapeHtml(line)}</span>`).join(" ");
  }

  function emptyStage() {
    if (!appState.setup?.completed && !loadIssue) {
      return `<div class="stage-empty"><h3>Start with your clothes</h3><p>Add a few pieces, or look around with a sample closet.</p>
        <div class="stage-empty-actions"><button class="primary-button" type="button" data-result-action="setup-add">Add your first item</button><button class="secondary-button" type="button" data-result-action="setup-sample">Try a sample closet</button></div></div>`;
    }
    const message = currentOutfit?.error || (appState.wardrobe.length ? "No outfit yet." : "Your closet is empty.");
    return `<div class="stage-empty"><h3>${escapeHtml(currentOutfit?.error ? "Nothing fits today" : "No outfit yet")}</h3><p>${escapeHtml(message)}</p></div>`;
  }

  function figureSlots(outfit) {
    const find = (id) => outfit.items.find((item) => item.id === id) || null;
    const one = (category) => outfit.items.find((item) => item.category === category) || null;
    return { top: find(outfit.topId) || one("top"), mid: find(outfit.midId), shell: find(outfit.shellId), bottom: one("bottom"), shoes: one("shoes"), belt: one("belt"), accessory: one("accessory") };
  }

  function checkMark() {
    return `<svg class="check-mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="11"/><path d="m7.200 12.400 3.300 3.300 6.500-7"/></svg>`;
  }

  function renderResultItem(item, outfit, isLogged = false, isNew = false) {
    const locked = outfit.buildAroundId === item.id;
    const category = CATEGORIES[item.category] || item.category || "Garment";
    const color = SmartCloset.itemColors(item).map((name) => `<i style="background:${Garments.hexFor(name)}"></i>`).join("");
    const label = `${item.name}, ${category.toLowerCase()}${locked ? ", kept" : ""}`;
    const body = `<span class="piece-color" aria-hidden="true">${color || "<i></i>"}</span><span class="result-item-copy"><span class="item-name">${escapeHtml(item.name)}</span>${locked ? `<small>Kept</small>` : ""}</span>`;
    return `
      <li class="result-item ${isNew ? "is-changed" : ""}" data-result-item-id="${escapeAttribute(item.id)}">
        ${isLogged || !findItem(item.id) ? `<span class="piece-button" aria-label="${escapeAttribute(label)}" role="img">${body}</span>`
    : `<button class="piece-button swap-button" type="button" data-result-action="swap" data-item-id="${escapeAttribute(item.id)}" aria-label="${escapeAttribute(washMode ? `${item.name} is in the wash` : `${label}. Change`)}">${body}</button>`}
      </li>`;
  }

  function handleResultAction(event) {
    const button = event.target.closest("[data-result-action]");
    if (!button) return;
    const action = button.dataset.resultAction;
    if (action === "setup-add" || action === "setup-sample") chooseSetup(action === "setup-add" ? "quick_add" : "sample");
    else if (action === "swap") {
      if (washMode) sendToWash(button.dataset.itemId);
      else openSwapDialog(button.dataset.itemId, button);
    }
  }

  // The figure is for pointers. Each piece is also a labeled button in the list.
  function handleFigureTap(event) {
    const piece = event.target.closest?.("[data-figure-id]");
    if (!piece || resultState !== "outfit" || swipeMoved) return;
    if (washMode) sendToWash(piece.dataset.figureId);
    else openSwapDialog(piece.dataset.figureId, $$(".piece-button").find((button) => button.dataset.itemId === piece.dataset.figureId));
  }

  // ---------------------------------------------------------- plain reasons ---

  function hourLabel(hour) {
    return new Intl.DateTimeFormat(undefined, { hour: "numeric" }).format(new Date(2026, 0, 1, hour)).replace(/\s/g, " ");
  }

  function planForToday() {
    if (resultState !== "outfit" || !currentOutfit || currentOutfit.error || washMode) return [];
    return Stylist.layerPlan(currentOutfit, currentOutfit.day, currentOutfit.warmthShift, appState.bannedCombos);
  }

  // A preview redraws only the sheet. The outfit that Wear it logs stays put.
  function renderLayerPlan(outfit, plan) {
    const slots = figureSlots(outfit);
    const times = $("#layerTimes");
    const degrees = (step) => ContextEngine.formatTemperature(step.feelsC, appState.settings.weather.unit);
    const count = plan.length - 1;
    $("#layerIntro").textContent = count ? `${count} layer change${count === 1 ? "" : "s"} ahead`
      : (plan[0].hour === null ? "Dress from the inside out" : "One combination for the hours ahead");
    times.hidden = !count;
    times.innerHTML = count ? plan.map((step, at) => `
      <button type="button" data-step="${at}" aria-pressed="false">
        <strong>${escapeHtml(hourLabel(step.hour))}</strong>
        <span>${escapeHtml(degrees(step))}${step.wet ? " · Wet" : ""}</span>
      </button>`).join("") : "";
    const piece = (item, role) => `<li><small>${role}</small>${escapeHtml(item.name)}</li>`;
    const preview = (at) => {
      const step = plan[at];
      $$("button", times).forEach((button, index) => button.setAttribute("aria-pressed", String(at === index)));
      const mid = step.wear.includes(slots.mid) ? slots.mid : null;
      const shell = step.wear.includes(slots.shell) ? slots.shell : null;
      $("#layerFigure").innerHTML = Art.figure({ ...slots, mid, shell });
      $("#layerOrder").innerHTML = `
        <h3>Wear${count ? ` at ${escapeHtml(hourLabel(step.hour))}` : ""}</h3>
        <ol>${piece(slots.top, "Base")}${mid ? piece(mid, "Mid") : ""}${shell ? piece(shell, "Outer") : ""}</ol>
        ${step.carry.length ? `<h3>Carry</h3><ul>${step.carry.map((item) => `<li>${escapeHtml(item.name)}</li>`).join("")}</ul>` : ""}`;
    };
    times.onclick = (event) => {
      const button = event.target.closest("[data-step]");
      if (button) preview(Number(button.dataset.step));
    };
    preview(0);
  }

  // At most two short sentences: what the day asks for, then what is worth
  // knowing about the pieces.
  function whyLines(outfit, plan) {
    const lines = [];
    const day = outfit.day;
    const unit = appState.settings.weather.unit;
    const degrees = (value) => ContextEngine.formatTemperature(value, unit).replace(/[CF]$/, "");
    const named = (id) => outfit.items.find((item) => item.id === id);
    const kind = (item) => ({ "button-down": "shirt", "athletic/running shoes": "shoes" }[item.subtype] || (item.subtype === "other" ? CATEGORIES[item.category].toLowerCase() : item.subtype));
    const label = OCCASIONS[outfit.occasion]?.label || "";
    if (outfit.changeNote) lines.push(outfit.changeNote);
    const rainFrom = day && day.wetFromHour !== null && day.wetFromHour > new Date(weatherNow()).getHours() + 1 ? ` from ${hourLabel(day.wetFromHour)}` : "";
    const notices = outfit.notices || [];
    const wet = notices.filter((notice) => notice.code === "rain");
    // Several pieces share one line, so the two-line limit never hides one.
    if (wet.length > 1) lines.push(`Rain likely${rainFrom}, and these are marked no-rain: ${wet.map((notice) => notice.name).join(", ")}.`);
    notices.forEach((notice) => {
      if (notice.code === "rain" && wet.length > 1) return;
      if (notice.chosen) {
        lines.push(notice.code === "rain" ? `Rain likely${rainFrom}, and ${notice.chosen} is marked no-rain.` : `It's cold for ${notice.chosen}.`);
        return;
      }
      const slot = { shoes: `pair for ${label}`, bottom: `pair of bottoms for ${label}`, top: `top for ${label}`, belt: "belt that goes with these bottoms" }[notice.slot];
      lines.push(notice.code === "rain" ? `Rain likely${rainFrom}, but every ${slot} is marked no-rain.` : `Every ${slot} is a warm-weather one.`);
    });
    if (day && !lines.length) {
      const outer = named(outfit.shellId) || named(outfit.midId);
      const dry = outer && ["light", "protected"].includes(outer.rainProtection);
      const known = Number.isFinite(day.coldC);
      const swing = known ? day.warmC - day.coldC : 0;
      const change = plan[1];
      if (day.snow) lines.push(dry ? `Snow today, so the ${kind(outer)}.` : "Snow today. Layer up and mind your shoes.");
      else if (day.wet) lines.push(dry ? `Rain likely${rainFrom}. Bring the ${kind(outer)}.` : `Rain likely${rainFrom}. Take an umbrella.`);
      else if (change) {
        const added = change.wear.filter((item) => !plan[0].wear.includes(item));
        const removed = change.carry.filter((item) => !plan[0].carry.includes(item));
        const pieces = added.length ? added : removed;
        const target = pieces.length === 2 ? "both layers" : `the ${kind(pieces[0])}`;
        const action = added.length && removed.length ? "Switch layers" : `${added.length ? "Add" : "Take off"} ${target}`;
        lines.push(`${action} around ${hourLabel(change.hour)} (${degrees(change.feelsC)}).`);
      }
      else if (known && day.coldC <= 5) lines.push(`${degrees(day.coldC)} at its coldest, so ${outfit.midId && outfit.shellId ? "three layers" : (outer ? `the ${kind(outer)}` : "dress warm")}.`);
      else if (known && day.warmC >= 27) lines.push(`Up to ${degrees(day.warmC)}. Kept light.`);
      else if (known && outer) lines.push(`${degrees(day.coldC)} to ${degrees(day.warmC)}, so the ${kind(outer)}.`);
      else if (known) lines.push(swing >= 3 ? `${degrees(day.coldC)} to ${degrees(day.warmC)} today. No layers needed.` : `Around ${degrees(day.warmC)} today.`);
      if (outfit.contextAssessment?.shortfall > 0.3) lines.push("This may feel cold. Try a warmer piece.");
    }
    if (!day && !lines.length && resultState !== "logged") lines.push(currentEffectiveContext().ignored ? "Weather is off for today." : "No weather yet, so this is for a mild day.");
    if (outfit.sockMessage) lines.push("No clean socks go with these shoes.");
    if (lines.length < 2 && appState.history.length >= 5) {
      const resting = outfit.items.filter((item) => ["top", "bottom", "shoes", "layer"].includes(item.category))
        .map((item) => ({ item, days: daysSince(lastItemWornDate(item)) })).filter((entry) => entry.days !== null && entry.days >= 21).sort((a, b) => b.days - a.days)[0];
      if (resting) lines.push(`First time in ${resting.days >= 60 ? `${Math.round(resting.days / 30)} months` : `${Math.round(resting.days / 7)} weeks`} for the ${resting.item.name}.`);
    }
    return lines.slice(0, 2);
  }

  function skyFor(day) {
    if (!day) return "plain";
    if (day.snow) return "snow";
    if (day.wet) return "rain";
    if (!Number.isFinite(day.coldC)) return "plain";
    if (day.warmC >= 26) return "hot";
    return day.warmC <= 8 ? "cold" : "mild";
  }

  const WEATHER_ICONS = {
    plain: `<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>`,
    rain: `<path d="M7 15a4 4 0 0 1 .4-8A5.500 5.500 0 0 1 18 8.500 3.300 3.300 0 0 1 17.500 15"/><path d="m9 17-1 3M13 17l-1 3M17 17l-1 3"/>`,
    snow: `<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M12 6.500 9.800 4.500M12 6.500l2.200-2M12 17.500l-2.200 2M12 17.500l2.200 2"/>`,
    cold: `<path d="M10 13.500V5a2 2 0 1 1 4 0v8.500a4 4 0 1 1-4 0Z"/><path d="M12 16v1"/>`
  };

  function renderWeatherPill() {
    const pill = $("#weatherPill");
    const day = currentDay();
    const sky = skyFor(day);
    const context = currentEffectiveContext();
    const unit = appState.settings.weather.unit;
    const short = (value) => ContextEngine.formatTemperature(value, unit).replace(/[CF]$/, "");
    const range = day && Number.isFinite(day.coldC) ? (Math.round(day.warmC - day.coldC) >= 2 ? `${short(day.coldC).replace("°", "")}–${short(day.warmC)}` : short(day.warmC)) : "";
    const sign = day?.snow ? "Snow" : (day?.wet ? "Rain" : "");
    const text = [range, sign].filter(Boolean).join(" · ") || (context.ignored ? "Weather off" : weatherBusy ? "Updating…" : (appState.settings.weather.automatic ? "No weather yet" : "Add weather"));
    pill.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${WEATHER_ICONS[{ rain: "rain", snow: "snow", cold: "cold" }[sky] || "plain"]}</svg><span>${escapeHtml(text)}</span>`;
    pill.setAttribute("aria-label", `Weather: ${text}. Adjust`);
    renderHours(day);
  }

  function renderHours(day) {
    const strip = $("#hourStrip");
    const hours = day?.hours || [];
    strip.hidden = hours.length < 3;
    if (strip.hidden) { strip.innerHTML = ""; return; }
    const low = Math.min(...hours.map((hour) => hour.feelsC));
    const span = Math.max(4, Math.max(...hours.map((hour) => hour.feelsC)) - low);
    const count = Math.min(7, hours.length);
    const shown = Array.from({ length: count }, (_, at) => hours[Math.round((at * (hours.length - 1)) / (count - 1))]);
    strip.innerHTML = shown.map((hour) => `
      <li><span>${escapeHtml(hourLabel(hour.hour))}</span><b style="--rise:${Math.round(((hour.feelsC - low) / span) * 26)}px" class="${hour.wet ? "is-wet" : ""}"></b><strong>${escapeHtml(ContextEngine.formatTemperature(hour.feelsC, appState.settings.weather.unit).replace(/[CF]$/, ""))}</strong>${hour.wet ? `<span class="visually-hidden">rain likely</span>` : ""}</li>`).join("");
  }

  // ------------------------------------------------------------------ swipe ---

  function bindSwipe() {
    const stage = $("#stage");
    let start = null;
    const reset = () => { stage.classList.remove("is-dragging"); stage.style?.setProperty?.("--drag", "0px"); start = null; };
    stage.addEventListener("pointerdown", (event) => {
      swipeMoved = false;
      if (resultState !== "outfit" || washMode || event.button > 0) return;
      start = { x: event.clientX, y: event.clientY, id: event.pointerId };
    });
    stage.addEventListener("pointermove", (event) => {
      if (!start || event.pointerId !== start.id) return;
      const x = event.clientX - start.x;
      if (!swipeMoved && Math.abs(x) < 10) return;
      if (!swipeMoved && Math.abs(event.clientY - start.y) > Math.abs(x)) { reset(); return; }
      if (!swipeMoved) { swipeMoved = true; stage.classList.add("is-dragging"); stage.setPointerCapture?.(event.pointerId); }
      const held = x > 0 && trailAt < 1 ? x * 0.25 : x;
      stage.style.setProperty("--drag", `${held}px`);
    });
    const finish = (event) => {
      if (!start || event.pointerId !== start.id) return;
      const x = event.clientX - start.x;
      const moved = swipeMoved;
      reset();
      if (moved && event.type === "pointerup") {
        if (x < -56) generateAndRender({ mode: "reroll" });
        else if (x > 56) showPrevious();
      }
      if (moved) setTimeout(() => { swipeMoved = false; }, 60);
    };
    stage.addEventListener("pointerup", finish);
    stage.addEventListener("pointercancel", finish);
  }

  function showPrevious() {
    if (trailAt < 1 || resultState !== "outfit") return;
    trailAt -= 1;
    const outfit = trail[trailAt];
    const request = stylistRequest(outfit.occasion, outfit.buildAroundId || "");
    // It may have been banned, washed or rained on since.
    if (!outfit.items.every((item) => isAvailable(findItem(item.id))) || !Stylist.evaluate(request, outfit.items, "")) {
      trail.splice(trailAt, 1);
      renderResult();
      showToast("That outfit is no longer an option.");
      return;
    }
    outfit.notices = noticesFor(request, outfit.items);
    const { day, context, contextAssessment, warmthShift } = dressUp(outfit, outfit.occasion, outfit.buildAroundId);
    Object.assign(outfit, { day, context, contextAssessment, warmthShift });
    todayState().touched = true;
    outfit.changedItemIds = [];
    showOutfit(outfit, { direction: "back", record: false });
  }

  // ---------------------------------------------------------------- backups ---

  function renderBackupReminder() {
    const card = $("#backupReminder");
    const status = Signals.backupStatus(signals, appState, Date.now());
    const show = status.due && !loadIssue && resultState === "logged";
    card.hidden = !show;
    if (!show) { card.innerHTML = ""; return; }
    const since = status.daysSince === null ? "Your closet lives only on this device." : `Your last backup was ${status.daysSince} days ago.`;
    card.innerHTML = `<div><strong>Save a copy</strong><p>${escapeHtml(since)}</p></div><div class="reminder-actions"><button class="text-button" type="button" data-backup="later">Later</button><button class="secondary-button compact" type="button" data-backup="now">Back up</button></div>`;
  }

  function handleBackupReminder(event) {
    const choice = event.target.closest("[data-backup]")?.dataset.backup;
    if (choice === "now") exportBackup();
    if (choice === "later") {
      signals.backupSnoozedAt = new Date().toISOString();
      saveSignals();
      renderBackupReminder();
    }
  }

  function renderPickerPanel() {
    const panel = $("#pickerPanel");
    if (!panel) return;
    const rate = Signals.firstPickRate(signals, Date.now());
    const taste = signals.taste || { choices: 0, needed: Signals.MIN_CHOICES };
    const percent = (value) => `${Math.round(value * 100)}%`;
    const tasteText = taste.active
      ? `On. In tests on your own choices it was right ${percent(taste.tasteRate)} of the time. The standard picker was right ${percent(taste.standardRate)}.`
      : (taste.choices < taste.needed
        ? `Off. It has ${taste.choices} of the ${taste.needed} choices it needs for a first test.`
        : `Off. It was tested on ${taste.tested} of your choices and did not beat the standard picker yet.`);
    const warmth = signals.warmth?.active ? (signals.warmth.shift < 0 ? "You run warm, so it dresses you a little lighter." : "You run cold, so it dresses you a little warmer.") : "";
    const backup = signals.lastBackupAt ? `Last backup ${formatShortDate(signals.lastBackupAt)}.` : "Never backed up on this device.";
    panel.innerHTML = `
      <div class="picker-score"><strong>${rate.days ? `${rate.first} of ${rate.days}` : "–"}</strong><span>${rate.days ? "days you wore the first pick, with one swap at most (last 14 days)" : "First-pick rate appears after your first logged day"}</span></div>
      <div class="setting-note"><strong>Learning your taste</strong><p>${escapeHtml(tasteText)}${warmth ? ` ${escapeHtml(warmth)}` : ""}</p></div>`;
    $("#backupStatus").textContent = backup;
  }

  function clearSignals() {
    if (!window.confirm("Clear the picker's record of suggestions and taps? Your closet and outfit history stay.")) return;
    const { washing, lastBackupAt } = signals;
    signals = { ...Signals.fresh(), washing, lastBackupAt };
    saveSignals();
    renderSettings();
    showToast("Picker record cleared.");
  }

  function renderCloset() {
    const list = $("#closetList");
    renderClosetFilterOptions();
    renderWashShelf();
    $("#categoryChips").innerHTML = [["all", "All"], ...CATEGORY_ORDER.filter((id) => appState.wardrobe.some((item) => item.category === id)).map((id) => [id, CATEGORY_PLURALS[id]])]
      .map(([id, label]) => `<button class="category-chip" type="button" data-category-chip="${id}" aria-pressed="${closetFilters.category === id}">${escapeHtml(label)}</button>`).join("");
    const matchingItems = appState.wardrobe
      .filter((item) => closetFilters.status === "all" || item.status === closetFilters.status)
      .filter((item) => closetFilters.category === "all" || item.category === closetFilters.category)
      .filter((item) => closetFilters.subtype === "all" || item.subtype === closetFilters.subtype)
      .filter((item) => closetFilters.color === "all" || SmartCloset.itemColors(item).includes(closetFilters.color))
      .filter((item) => closetFilters.pattern === "all" || item.pattern === closetFilters.pattern)
      .filter((item) => closetFilters.formality === "all" || String(item.formality) === closetFilters.formality)
      .filter((item) => closetFilters.occasion === "all" || item.occasions.includes(closetFilters.occasion))
      .filter((item) => matchesClosetSearch(item, closetFilters.search))
      .sort(sortItems);

    if (!matchingItems.length) {
      const hasFilters = closetFilterCount() > 0 || Boolean(closetFilters.search.trim());
      list.innerHTML = `<article class="closet-card"><p class="small-meta">${hasFilters ? "No garments match the current search and filters." : "No garments are currently available."}</p>${hasFilters ? `<button class="secondary-button compact" type="button" data-action="clear-filters">Clear search and filters</button>` : ""}</article>`;
      return;
    }

    if (closetFilters.status !== "all") {
      list.innerHTML = matchingItems.map(renderClosetCard).join("");
      return;
    }

    const archivedItems = matchingItems.filter((item) => item.status === "archived");
    const unavailableItems = matchingItems.filter((item) => item.status === "unavailable");
    const activeItems = matchingItems.filter(isAvailable);
    const archivedSection = archivedItems.length
      ? renderClosetGroup("Archived", archivedItems, "archived")
      : "";
    const activeSection = activeItems.length
      ? renderClosetGroup("Available", activeItems, "active")
      : "";
    const unavailableSection = unavailableItems.length
      ? renderClosetGroup("Unavailable", unavailableItems, "unavailable")
      : "";
    list.innerHTML = `${archivedSection}${unavailableSection}${activeSection}`;
  }

  const CATEGORY_PLURALS = { top: "Tops", bottom: "Bottoms", shoes: "Shoes", layer: "Layers", belt: "Belts", socks: "Socks", accessory: "Extras" };

  function renderWashShelf() {
    const shelf = $("#washShelf");
    const items = laundry();
    shelf.hidden = !items.length;
    shelf.innerHTML = items.length ? `
      <div class="shelf-heading"><h3 id="washTitle">In the wash</h3><button class="text-button" type="button" data-clean="">All clean</button></div>
      <div class="shelf-items">${items.map((item) => `<button class="shelf-item" type="button" data-clean="${escapeAttribute(item.id)}" aria-label="${escapeAttribute(`${item.name} is clean`)}">${renderGarmentTile(item)}<span>${escapeHtml(item.name)}</span></button>`).join("")}</div>` : "";
  }

  function renderManualLogOccasionOptions(includeLegacy) {
    const ids = includeLegacy ? [...OCCASION_ORDER, "gym"] : OCCASION_ORDER;
    $("#manualLogOccasion").innerHTML = ids.map((id) => {
      const suffix = id === "gym" ? " (legacy)" : "";
      return `<option value="${id}">${escapeHtml(OCCASIONS[id].label + suffix)}</option>`;
    }).join("");
  }

  function renderClosetFilterOptions() {
    const values = (items) => unique(items.filter((value) => value !== null && value !== undefined && String(value).trim() !== ""))
      .map(String)
      .sort((a, b) => a.localeCompare(b));
    setFilterOptions("closetSubtype", "All subtypes", values(appState.wardrobe.map((item) => item.subtype)), closetFilters.subtype, SmartCloset.titleCase);
    setFilterOptions("closetColor", "All saved colors", values(appState.wardrobe.flatMap((item) => SmartCloset.itemColors(item))), closetFilters.color);
    setFilterOptions("closetFormality", "All formality levels", values(appState.wardrobe.map((item) => item.formality)).sort((a, b) => Number(a) - Number(b)), closetFilters.formality, (value) => `${value}. ${SmartCloset.FORMALITY_LABELS[value] || "Unknown"}`);
    const occasionValues = values(appState.wardrobe.flatMap((item) => item.occasions));
    setFilterOptions("closetOccasion", "All occasions", occasionValues, closetFilters.occasion, (value) => OCCASIONS[value]?.label || SmartCloset.titleCase(value));
    ["category", "pattern", "status"].forEach((key) => {
      const control = $(`#closet${capitalize(key)}`);
      if (control && [...control.options].some((option) => option.value === closetFilters[key])) control.value = closetFilters[key];
    });
    $("#closetSearch").value = closetFilters.search;
    const count = closetFilterCount();
    $("#closetFilterCount").textContent = `${count} active`;
    $("#clearClosetFiltersBtn").disabled = count === 0 && !closetFilters.search.trim();
  }

  function setFilterOptions(id, allLabel, values, selected, labelFor = (value) => value) {
    const control = $(`#${id}`);
    if (!control) return;
    control.innerHTML = `<option value="all">${escapeHtml(allLabel)}</option>${values.map((value) => `<option value="${escapeAttribute(value)}">${escapeHtml(labelFor(value))}</option>`).join("")}`;
    const retained = values.includes(String(selected)) ? String(selected) : "all";
    control.value = retained;
    const key = id.replace(/^closet/, "");
    closetFilters[key.charAt(0).toLowerCase() + key.slice(1)] = retained;
  }

  function closetFilterCount() {
    return ["category", "subtype", "color", "pattern", "formality", "occasion"]
      .filter((key) => closetFilters[key] !== "all").length
      + (closetFilters.status === "available" ? 0 : 1);
  }

  function clearClosetFilters() {
    closetFilters = { search: "", category: "all", subtype: "all", color: "all", pattern: "all", formality: "all", occasion: "all", status: "available" };
    renderCloset();
    $("#closetSearch").focus({ preventScroll: true });
  }

  function renderClosetGroup(title, items, tone) {
    return `
      <section class="closet-group closet-group-${tone}" aria-label="${escapeAttribute(title)}">
        <h3 class="closet-group-title">${escapeHtml(title)}</h3>
        <div class="closet-group-list">${items.map(renderClosetCard).join("")}</div>
      </section>
    `;
  }

  function renderClosetCard(item) {
    const occasionLabels = item.occasions.map((id) => OCCASIONS[id]?.label || id);
    const chips = [
      renderChip(CATEGORIES[item.category]),
      renderChip(SmartCloset.titleCase(item.subtype)),
      ...(item.layerRoles || []).map((role) => renderChip(`${SmartCloset.titleCase(role)} layer`, "accent")),
      ...SmartCloset.itemColors(item).map(renderChip),
      renderChip(SmartCloset.titleCase(item.pattern)),
      ...item.labels.slice(0, 3).map((label) => `<span class="closet-optional-detail">${renderChip(label)}</span>`),
      ...occasionLabels.slice(0, 2).map((label) => `<span class="closet-optional-detail">${renderChip(label, "accent")}</span>`)
    ].join("");

    const status = isAvailable(item) ? "" : `<span class="chip">${escapeHtml(SmartCloset.titleCase(item.status))}</span>`;
    const lastLoggedDate = latestHistoryDateForItem(item.id);
    const recency = lastLoggedDate
      ? `Last logged use ${formatShortDate(lastLoggedDate)}`
      : (item.lastWorn ? `Legacy recency ${formatShortDate(item.lastWorn)}` : "Not logged yet");
    const review = item.review?.status === "needs_review" ? `<span class="chip warning">Needs review</span>` : "";

    return `
      <article class="closet-card ${isAvailable(item) ? "" : "is-inactive"}" data-item-id="${escapeAttribute(item.id)}">
        <div class="card-topline">
          ${renderGarmentTile(item)}
          <div class="card-title-wrap">
            <h3>${escapeHtml(item.name)}</h3>
            <p class="small-meta">${escapeHtml(recency)} - ${escapeHtml(SmartCloset.FORMALITY_LABELS[item.formality])}</p>
          </div>
          <div class="status-chips">${review}${status}</div>
        </div>
        <div class="chip-row">${chips}</div>
        <div class="card-actions">
          <button class="secondary-button compact edit-action" type="button" data-action="edit" aria-label="Edit ${escapeAttribute(item.name)}"><span>Edit</span></button>
          <button class="secondary-button compact similar-action" type="button" data-action="add-similar" aria-label="Add similar to ${escapeAttribute(item.name)}"><span>Add Similar</span></button>
        </div>
      </article>
    `;
  }

  function renderGarmentTile(item = {}) {
    return `<span class="garment-tile" aria-hidden="true">${Art.piece(item)}</span>`;
  }

  function historyCard({ record, day, pieces, flagged, duplicate }, pins) {
    const items = displayOutfitItems(pieces.map(({ item }) => item).filter(Boolean));
    const title = day ? window.FitRouletteHistory.label(day) : "Invalid saved date";
    const figure = items.length ? Art.figure(figureSlots({ ...slotsOf(items), items })) : "";
    const details = pieces.map(({ id, name, source, alias }) => {
      if (source === "unresolved") return '<span class="small-meta">Missing garment reference</span>';
      const fallback = source === "current" ? "Current details" : alias ? "Now " + alias : "";
      const pinned = pins.has(id);
      return `<button type="button" data-action="pin"
        aria-pressed="${pinned}"><span class="visually-hidden">Filter by </span>${escapeHtml(name)}
        ${fallback ? `<small>${escapeHtml(fallback)}</small>` : ""}</button>`;
    }).join("");
    return `
      <article class="history-card">
        ${figure ? `<div class="history-figure" aria-hidden="true">${figure}</div>` : ""}
        <div class="history-body">
          <div class="history-topline">
            <div>
              <h4>${escapeHtml(title)}</h4>
              ${flagged ? `<p class="small-meta">${day ? "Future date" : escapeHtml(record.date) || "Date missing"}</p>` : ""}
              <p class="small-meta">${escapeHtml(OCCASIONS[record.occasion]?.label || record.occasion)}${record.source === "manual" ? " · Manual log" : ""}</p>
            </div>
            ${duplicate ? '<p class="small-meta">Duplicate log ID. Editing and deletion are unavailable.</p>' : `
            <div class="history-actions">
              <button class="secondary-button" type="button" data-action="edit-log">Edit</button>
              <button class="secondary-button" type="button" data-action="delete-log">Delete</button>
            </div>`}
          </div>
          <div class="history-pieces">${details}</div>
          ${record.context ? `<p class="small-meta history-context">${escapeHtml(historyContextLabel(record.context))}</p>` : ""}
          ${record.note ? `<p class="history-note">${escapeHtml(record.note)}</p>` : ""}
        </div>
      </article>
    `;
  }

  function historyContextLabel(context) {
    if (context.source === "ignored") return "Weather ignored";
    const parts = [
      context.temperatureC === null ? "" : ContextEngine.formatTemperature(context.temperatureC, appState.settings.weather.unit),
      context.condition === "unknown" ? "" : SmartCloset.titleCase(context.condition), context.automaticLayerRemoved ? "Suggested layer left out" : ""
    ].filter(Boolean);
    return parts.join(" · ") || "Weather noted";
  }

  function renderInsightsOptions() {
    const occasionSelect = $("#insightsCoverageOccasion");
    if (!occasionSelect) return;
    const previous = occasionSelect.value;
    const includeLegacy = appState.wardrobe.some((item) => item.occasions.includes("gym"));
    const ids = includeLegacy ? [...OCCASION_ORDER, "gym"] : OCCASION_ORDER;
    occasionSelect.innerHTML = ids.map((id) => `<option value="${escapeAttribute(id)}">${escapeHtml(OCCASIONS[id].label)}${id === "gym" ? " (legacy closet only)" : ""}</option>`).join("");
    occasionSelect.value = ids.includes(previous) ? previous : (ids.includes(appState.settings.defaultOccasion) ? appState.settings.defaultOccasion : "work");
    renderInsightsBuildAroundOptions();
  }

  function renderInsightsBuildAroundOptions() {
    const select = $("#insightsCoverageBuildAround");
    const occasionSelect = $("#insightsCoverageOccasion");
    if (!select || !occasionSelect) return;
    const previous = select.value;
    const occasionId = occasionSelect.value;
    const items = appState.wardrobe
      .filter((item) => isAvailable(item) && item.occasions.includes(occasionId))
      .sort((a, b) => (CATEGORIES[a.category] || a.category).localeCompare(CATEGORIES[b.category] || b.category) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
    select.innerHTML = `<option value="">No Build Around item</option>${items.map((item) => `<option value="${escapeAttribute(item.id)}">${escapeHtml(`${CATEGORIES[item.category] || item.category}: ${item.name}`)}</option>`).join("")}`;
    select.value = items.some((item) => item.id === previous) ? previous : "";
  }

  function renderInsights() {
    const readinessRoot = $("#insightsReadiness");
    if (!readinessRoot) return;
    if (!Insights) {
      readinessRoot.innerHTML = insightCard("Data quality", "Insights unavailable", "The local analysis module did not load.", "No analytical claim was calculated.", "Reload when the complete application shell is available.");
      return;
    }

    const fingerprint = insightsFingerprint();
    if (insightsSourceFingerprint && insightsSourceFingerprint !== fingerprint) {
      replayResult = null;
      insightsCoverageRunToken += 1;
      insightsCoverageResult = null;
      insightsEvaluationResult = null;
    }
    insightsSourceFingerprint = fingerprint;
    const now = new Date(weatherNow());
    const analysisDate = Insights.normalizeHistoryDate(now, now).dateKey;
    if (insightsAnalysisDate && insightsAnalysisDate !== analysisDate) {
      replayResult = null;
      insightsCoverageRunToken += 1;
      insightsCoverageResult = null;
      insightsEvaluationResult = null;
    }
    insightsAnalysisDate = analysisDate;

    const analysis = readOnlyAnalysis(() => Insights.analyzeInsights(appState, {
      now,
      range: insightsRange,
      scope: insightsCompositionScope
    }));
    if ($("#insightsRangeSelect")) $("#insightsRangeSelect").value = insightsRange;
    if ($("#insightsCompositionScope")) $("#insightsCompositionScope").value = insightsCompositionScope;
    renderInsightsOverview(analysis);
    if (document.documentElement.dataset?.view === "insights") showReplay(now);
    renderInsightsReadiness(analysis.readiness);
    renderInsightsComposition(analysis.composition);
    renderInsightsActivity(analysis.activity);
    renderInsightsCoverage();
    renderInsightsEvaluation();
  }

  // Avoid scanning history when Today opens. Activity filters are independent
  // of Replay, so changing them should keep the example and keyboard focus.
  function showReplay(now = new Date(weatherNow())) {
    if (!Insights || !Replay || !$("#closetReplay")) return;
    const date = Insights.normalizeHistoryDate(now, now).dateKey;
    if (replayResult && replayResult.recent.end === date) return;
    replayResult = readOnlyAnalysis(() => Replay.analyzeReplay(appState, { now }));
    replayIndex = 0;
    const result = replayResult;
    const recent = result.recent;
    const recentText = recent.logs
      ? `${recent.trios} ${recent.trios === 1 ? "combination" : "combinations"} across ${recent.days} logged ${recent.days === 1 ? "day" : "days"}.`
      : "No complete combinations logged in the past seven days.";
    const excluded = result.excluded;
    const summary = result.score === null
      ? "Log a top, bottoms and shoes together to see which combinations you’ve worn two ways."
      : `${result.numerator} of ${result.denominator} combinations also appear in your logs with one piece changed.`;
    $("#closetReplay").innerHTML = `
      <header class="replay-headline">
        <h3>Closet Score <span>All logged history</span></h3>
        <div class="replay-stat">
          ${result.score === null ? "" : `<p class="replay-score">${result.score}<span>%</span></p>`}
          <p class="replay-definition">${summary}</p>
        </div>
        <p class="replay-sample">${escapeHtml(result.sample)}</p>
        ${result.withheld ? `<p class="replay-sparse">${escapeHtml(result.withheld)}</p>` : ""}
        <details class="replay-method">
          <summary>How to read this</summary>
          <p>${escapeHtml(result.definition)} Each unique trio counts once. We round the percentage to the nearest whole number.</p>
          <p>${result.eligibleLogs} of ${result.totalLogs} logs qualify. We used current garment details in ${result.fallbackLogs} logs and assumed default layer roles in ${result.legacyRoleLogs}.</p>
          <ul>${result.limitations.map((value) => `<li>${escapeHtml(value)}</li>`).join("")}</ul>
          <p>We left out ${excluded.invalidDate} invalid dates, ${excluded.futureDate} future dates, ${excluded.duplicateRecord} duplicate log IDs, ${excluded.unresolved} logs with missing details, ${excluded.ambiguous} unclear outfits and ${excluded.partial} partial outfits.</p>
          <p>Closet Personality describes which piece changes across the most distinct combinations. Everything stays on this device. Looking around here won’t change your next fit.</p>
        </details>
      </header>
      <section class="replay-stage" aria-labelledby="replayTitle">
        <p class="replay-eyebrow">Closet Replay</p>
        <h3 id="replayTitle">Two ways to wear it</h3>
        <div class="replay-controls" ${result.examples.length > 1 ? "" : "hidden"}>
          <button type="button" class="secondary-button" data-replay-step="-1" aria-label="Previous logged variation">Previous</button>
          <p id="replayPosition" role="status" aria-live="polite" aria-atomic="true"></p>
          <button type="button" class="secondary-button" data-replay-step="1" aria-label="Next logged variation">Next</button>
        </div>
        <div id="replayExample"></div>
      </section>
      <div class="replay-observations">
        <section aria-labelledby="replayPersonalityTitle"><p class="replay-eyebrow" id="replayPersonalityTitle">Closet Personality</p><h3>${escapeHtml(result.personality.label)}</h3><p>${escapeHtml(result.personality.evidence)}</p></section>
        <section aria-labelledby="replayWeekTitle"><p class="replay-eyebrow" id="replayWeekTitle">Last 7 local days</p><h3>${recent.logs ? (recent.firstSeen ? `${recent.firstSeen} first-time ${recent.firstSeen === 1 ? "log" : "logs"}` : "Back in rotation") : "No recent trios"}</h3><p>${escapeHtml(recentText)} ${recent.logs ? "We count a combination as new the first time it appears in your logs." : ""}</p><small>${escapeHtml(recent.start)} – ${escapeHtml(recent.end)}</small></section>
      </div>`;
    renderReplayExample();
  }

  // Names and change labels carry the comparison. The illustration is only
  // a CSS decoration, built from local artwork with no saved image URLs.
  function replayBackground(item) {
    const svg = Art.piece(item).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');
    return `url(&quot;data:image/svg+xml,${encodeURIComponent(svg)}&quot;)`;
  }

  function renderReplayExample() {
    const example = replayResult.examples[replayIndex];
    const root = $("#replayExample");
    if (!example) {
      $("#replayTitle").textContent = "Find a familiar pair";
      root.innerHTML = '<p class="replay-empty">Keep two pieces and change one. For example, log the same jeans and sneakers with two different shirts to see both looks here.</p>';
      return;
    }
    const slots = ["Top", "Bottoms", "Shoes"];
    const change = ["Different tops", "Different bottoms", "Different shoes"][example.changed];
    $("#replayTitle").textContent = change;
    const look = (record, label) => `
      <section class="replay-look" aria-label="${label} logged outfit">
        <h4><span class="visually-hidden">${label} </span><time datetime="${record.date}">${escapeHtml(new Date(`${record.date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }))}</time></h4>
        <ol>${[example.changed, ...[0, 1, 2].filter((slot) => slot !== example.changed)].map((slot) => {
          const item = record.trio[slot];
          return `<li class="replay-piece ${slot === example.changed ? "replay-changed" : ""}">
            <span class="replay-slot">${slots[slot]} · ${slot === example.changed ? "Changed" : "Same piece"}</span>
            <span class="replay-art" aria-hidden="true" style="background-image:${replayBackground(item)}"></span>
            <strong>${escapeHtml(item.name || "Unnamed saved garment")}</strong>
            <span class="replay-color">${escapeHtml([item.primaryColor, item.pattern !== "solid" ? item.secondaryColor : "", item.pattern === "solid" ? "" : item.pattern].filter(Boolean).join(" · ") || "Color unknown")}${item.source === "current" ? " · current details" : ""}</span>
          </li>`;
        }).join("")}</ol>
        ${record.extras.length ? `<details class="replay-extras"><summary>${record.extras.length} other logged piece${record.extras.length === 1 ? "" : "s"}</summary><ul>${record.extras.map((item) => `<li>${escapeHtml(item.name || "Unnamed saved garment")} · ${escapeHtml(item.category)}</li>`).join("")}</ul></details>` : ""}
      </section>`;
    const sameDay = example.before.date === example.after.date;
    root.innerHTML = `<div class="replay-looks">${look(example.before, sameDay ? "One log" : "Earlier log")}${look(example.after, sameDay ? "Another log" : "Later log")}</div>`;
    $("#replayPosition").innerHTML = `${replayIndex + 1} of ${replayResult.examples.length}${replayResult.examples.length === 24 ? " (up to 24 shown)" : ""}<span class="visually-hidden">. ${change}. ${escapeHtml(example.before.trio[example.changed].name)} and ${escapeHtml(example.after.trio[example.changed].name)}.</span>`;
  }

  function renderInsightsOverview(analysis) {
    const { readiness, composition, activity } = analysis;
    const closet = readiness.currentCloset;
    const range = activity.rangeLabel;
    const utilization = activity.currentUtilization;
    const reviewText = closet.total === 0
      ? "No current garments"
      : (closet.needsReview ? `${closet.needsReview} still need review` : "Details reviewed");
    $("#insightsHero").innerHTML = [
      overviewCard("Available garments", String(closet.available), `${closet.available} of ${closet.total} current garments are Currently Available.`, "Current inventory status only; it does not describe historical availability."),
      overviewCard("Logged outfits", String(activity.totalLoggedOutfits), `Based on ${activity.totalLoggedOutfits} logged outfits across ${activity.loggedDays} logged days.`, `Range: ${range}. A blank day means no outfit was logged, not that none was used.`),
      overviewCard("Available pieces in your logs", `${utilization.numerator} of ${utilization.denominator}`, utilization.text, `Range: ${range}. This is logged activity, not proof of total real-world use.`),
      overviewCard("Closet setup", reviewText, closet.availableReviewText, `${closet.legacyFallback} legacy-fallback garment${closet.legacyFallback === 1 ? "" : "s"}; some metadata may be incomplete.`)
    ].join("");

    const topColors = composition.primaryColor.slice(0, 6);
    const topCategories = composition.category.slice(0, 6);
    const topLogged = activity.garmentActivity
      .filter((item) => item.count > 0)
      .slice(0, 6)
      .map((item) => ({ label: item.name, count: item.count }));
    const occasionMix = activity.occasion.slice(0, 6);
    $("#insightsVisuals").innerHTML = [
      visualSummary("Closet mix", topCategories, composition.denominator, composition.denominatorLabel, "Current inventory categories are descriptive, not a balance target."),
      visualSummary("Top saved colors", topColors, composition.denominator, composition.denominatorLabel, "Custom colors keep their exact saved names and are not assigned an invented family."),
      visualSummary("Most logged pieces", topLogged, activity.totalLoggedOutfits, range, "Appears in logged outfits only; ties and unlogged real-world use may not be visible."),
      visualSummary("Occasion mix", occasionMix, activity.totalLoggedOutfits, range, "Uses saved log occasions; occasions are not inferred from garments.")
    ].join("");
  }

  function overviewCard(title, value, evidence, limitation) {
    return `
      <article class="insights-hero-card">
        <h4>${escapeHtml(title)}</h4>
        <p class="insights-hero-value">${escapeHtml(value)}</p>
        <details class="insights-card-details">
          <summary>See details</summary>
          <p>${escapeHtml(evidence)}</p>
          <p><strong>Limitation:</strong> ${escapeHtml(limitation)}</p>
        </details>
      </article>`;
  }

  function visualSummary(title, rows, denominator, scope, limitation) {
    const maximum = Math.max(1, ...rows.map((row) => Number(row.count) || 0));
    const body = rows.length
      ? rows.map((row) => {
        const percent = Math.max(4, Math.round(((Number(row.count) || 0) / maximum) * 100));
        return `<li><span class="insight-visual-label"><strong>${escapeHtml(row.label)}</strong><span>${row.count}</span></span><span class="insight-visual-track" aria-hidden="true"><span style="width:${percent}%"></span></span></li>`;
      }).join("")
      : `<li class="insight-visual-empty">Not enough logged or saved data to show this summary.</li>`;
    return `
      <article class="insight-visual-card">
        <h4>${escapeHtml(title)}</h4>
        <ul>${body}</ul>
        <details class="insights-card-details">
          <summary>See details</summary>
          <p>Denominator: ${escapeHtml(scope)} (${denominator}).</p>
          <p><strong>Limitation:</strong> ${escapeHtml(limitation)}</p>
        </details>
      </article>`;
  }

  function renderInsightsReadiness(readiness) {
    const closet = readiness.currentCloset;
    const history = readiness.history;
    const referenceLimitation = history.brokenReferenceCount || closet.unresolvedRecords
      ? `${history.brokenReferenceCount} broken garment reference${history.brokenReferenceCount === 1 ? "" : "s"}; ${closet.unresolvedRecords} unresolved imported record${closet.unresolvedRecords === 1 ? "" : "s"}.`
      : "No unresolved imported records or broken garment references were found.";
    $("#insightsReadiness").innerHTML = [
      insightCard("Current inventory", "Availability", `${closet.total} current garment${closet.total === 1 ? "" : "s"}`, `${closet.available} Currently Available · ${closet.unavailable} unavailable · ${closet.archived} archived.`, "Status describes the current closet and does not rewrite historical logs."),
      insightCard("Metadata", "Review readiness", `${closet.reviewed} reviewed · ${closet.needsReview} need review`, closet.availableReviewText, `${closet.legacyFallback} legacy-fallback garment${closet.legacyFallback === 1 ? "" : "s"}. Some metadata is incomplete until reviewed.`),
      insightCard("Logged history", "Available evidence", history.evidenceText, history.earliestDate ? `Usable dates span ${history.earliestDate} through ${history.latestDate}.` : "No usable history date range is available.", readiness.dataQuality.blankDateText),
      insightCard("Provenance", "Log sources and snapshots", `${history.manual} manual · ${history.generated} generated`, `${history.logsWithUsableSnapshots} logs contain a usable item snapshot; ${history.snapshotCompleteLogs} have usable snapshots for every logged item; ${history.currentFallbackLogs} rely on current-item fallback.`, history.legacySourceCaveat ? "Some older records may have been normalized as generated." : "All stored source values are explicit manual logs."),
      insightCard("Context", "Weather evidence", `${history.contextLogs} of ${history.totalLogs} logs`, `${history.ignoredContextLogs} explicitly ignored context · ${history.manualWithoutContext} manual logs without context.`, history.contextText),
      insightCard("Data quality", "References and dates", `${closet.unresolvedRecords + history.brokenReferenceCount + history.futureDateCount + history.invalidDateCount} flagged item${closet.unresolvedRecords + history.brokenReferenceCount + history.futureDateCount + history.invalidDateCount === 1 ? "" : "s"}`, referenceLimitation, [...history.limitations, readiness.dataQuality.customColorText].join(" "))
    ].join("");
  }

  function renderInsightsComposition(composition) {
    const root = $("#insightsComposition");
    const sections = [
      ["Status", composition.status, "All current garments", true],
      ["Review readiness", composition.review, composition.denominatorLabel, true],
      ["Category", composition.category, composition.denominatorLabel, true],
      ["Subtype", composition.subtype, composition.denominatorLabel],
      ["Exact saved Primary Color", composition.primaryColor, composition.denominatorLabel],
      ["Applicable exact saved Secondary Color", composition.secondaryColor, composition.denominatorLabel],
      ["Color families", composition.colorFamily, composition.denominatorLabel],
      ["Pattern", composition.pattern, composition.denominatorLabel],
      ["Formality", composition.formality, composition.denominatorLabel],
      ["Occasion", composition.occasion, composition.denominatorLabel],
      ["Layer role", composition.layerRole, composition.denominatorLabel],
      ["Warmth", composition.warmth, composition.denominatorLabel],
      ["Rain protection", composition.rainProtection, composition.denominatorLabel],
      ["Wind protection", composition.windProtection, composition.denominatorLabel],
      ["Item preference", composition.preference, composition.denominatorLabel]
    ];
    root.innerHTML = `
      <p class="insight-denominator"><strong>Denominator:</strong> ${escapeHtml(composition.denominatorLabel)} (${composition.denominator}). Counts describe current inventory, not closet quality.</p>
      <div class="insights-breakdown-grid">${sections.map(([title, rows, denominator, open]) => renderBreakdown(title, rows, denominator, open)).join("")}</div>
      ${insightCard("Compatibility metadata", "Pair rules in this scope", `${composition.pairRules.total} pair rule${composition.pairRules.total === 1 ? "" : "s"}`, `${composition.pairRules.prefer} Prefer Together · ${composition.pairRules.never} Never Pair.`, `Both referenced garments must be inside ${composition.pairRules.denominatorLabel}. Pair-rule count is not a quality judgment.`)}
      <p class="insight-limitations">${composition.limitations.map(escapeHtml).join(" ")}</p>
    `;
  }

  function renderInsightsActivity(activity) {
    const range = activity.rangeLabel;
    const sourceText = activity.source.length ? activity.source.map((row) => `${row.count} ${row.label.toLowerCase()}`).join(" · ") : "No source records in this range";
    const occasionText = activity.occasion.length ? activity.occasion.map((row) => `${row.label}: ${row.count}`).join(" · ") : "No occasion records in this range";
    const categoryText = activity.categoryUse.length ? activity.categoryUse.map((row) => `${row.label}: ${row.count}`).join(" · ") : "No resolved category appearances in this range";
    const most = renderGarmentMetricList(activity.mostLogged, "No currently available garments are in scope.");
    const least = renderGarmentMetricList(activity.leastLogged, "No currently available garments are in scope.");
    const garmentRows = activity.garmentActivity.slice(0, 50).map((item) => `<li><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(item.countText)}${item.lastLoggedDate ? ` Last logged use: ${escapeHtml(item.lastLoggedDate)}.` : ""} ${escapeHtml(item.lastLoggedText)}${item.legacyLastWorn ? ` Legacy recency: ${escapeHtml(item.legacyLastWorn)}.` : ""}</span></li>`).join("");
    const repetitionRows = activity.exactRepetition.slice(0, 10).map((entry) => `<li><strong>${entry.count} logged outfits</strong><span>${entry.labels.map(escapeHtml).join(" + ")}</span></li>`).join("");
    const pairRows = activity.coWear.slice(0, 10).map((entry) => `<li><strong>${entry.count} logged outfits</strong><span>${entry.labels.map(escapeHtml).join(" + ")}</span></li>`).join("");
    $("#insightsActivity").innerHTML = [
      insightCard("Logged history", "Logged outfits", String(activity.totalLoggedOutfits), activity.evidenceText, "Multiple records on one date remain multiple logged outfits.", "", range),
      insightCard("Logged history", "Logged days", String(activity.loggedDays), `Distinct analytical dates in ${range}.`, "A blank day means no outfit was logged, not that none was used.", "", range),
      insightCard("Current inventory + logged history", "Current utilization", `${activity.currentUtilization.numerator} of ${activity.currentUtilization.denominator}`, activity.currentUtilization.text, "Unavailable and archived garments are excluded from this denominator; their logged occurrences remain in history totals.", "", range),
      insightCard("Logged provenance", "Source distribution", sourceText, `Based on ${activity.totalLoggedOutfits} logged outfits.`, "Some legacy missing sources may normalize as generated.", "", range),
      insightCard("Logged context", "Context coverage", `${activity.context.contextLogs} of ${activity.totalLoggedOutfits}`, `${activity.context.ignoredLogs} logs explicitly ignored context.`, "Weather is not inferred for logs without a context snapshot.", "", range),
      insightCard("Date quality", "Excluded from time calculations", `${activity.excludedDateRecords.future} future · ${activity.excludedDateRecords.invalid} invalid`, `The active range is ${range}.`, "Flagged records remain logged evidence but do not enter date-based metrics.", "", range),
      insightCard("Current inventory + logged history", "Highest logged counts", most, `Ties are retained among ${activity.currentUtilization.denominator} currently available garments.`, "This is logged activity, not proof of total real-world use.", "", range),
      insightCard("Current inventory + logged history", "Lowest logged counts", least, `Ties are retained among ${activity.currentUtilization.denominator} currently available garments, including zero-log items.`, "Zero means no logged appearances in this range.", "", range),
      insightCard("Logged metadata", "Occasion distribution", occasionText, `Saved normalized occasions from ${activity.totalLoggedOutfits} logged outfits.`, "Legacy Gym / Errands remains explicitly labeled and is not inferred from garments.", "", range),
      insightCard("Logged metadata", "Category appearances", categoryText, `${activity.unresolvedCategoryAppearances} appearances have unresolved category metadata.`, "Counts use snapshots first, then current-item fallback; they count garment appearances, not outfits.", "", range),
      insightCard("Logged items", "Layers, belts, and socks", `${activity.layerLoggedAppearances} layer · ${activity.beltLoggedAppearances} belt · ${activity.sockLoggedAppearances} sock`, `Only garments actually present in ${activity.totalLoggedOutfits} logged outfits are counted.`, "Removed optional garments are not reconstructed.", "", range),
      insightCard("Logged repetition", "Repeated exact sets", activity.exactRepetition.length ? `${activity.exactRepetition.length} repeated set${activity.exactRepetition.length === 1 ? "" : "s"}` : "No repeated exact sets", `Each normalized exact item set is compared across ${activity.totalLoggedOutfits} logged outfits.`, "This reports logged repetition only.", repetitionRows ? `<ul class="insight-ranked-list">${repetitionRows}</ul>` : "", range),
      insightCard("Logged co-appearance", "Frequent pairs", activity.coWear.length ? `${activity.coWear.length} pair${activity.coWear.length === 1 ? "" : "s"}` : "No logged pairs", "Each unordered pair counts at most once per logged outfit.", "Co-appearance is not preference or compatibility proof.", pairRows ? `<ul class="insight-ranked-list">${pairRows}</ul>` : "", range),
      insightCard("Logged garments", "Garment detail", `${activity.garmentActivity.length} currently available garment${activity.garmentActivity.length === 1 ? "" : "s"}`, `Showing ${Math.min(50, activity.garmentActivity.length)} in stable logged-count order.`, "Last logged use is recomputed from selected history; lower-confidence legacy recency is labeled separately.", garmentRows ? `<ul class="insight-ranked-list garment-activity-list">${garmentRows}</ul>` : "", range)
    ].join("");
  }

  function renderInsightsCoverage() {
    const root = $("#insightsCoverage");
    if (!root) return;
    if (!insightsCoverageResult) {
      root.innerHTML = `<article class="insight-card empty-state"><p class="insight-type">Outfit possibilities</p><h4>Not analyzed yet</h4><p>Choose an occasion and weather, then run Current Coverage when you’re ready.</p></article>`;
      return;
    }
    const result = insightsCoverageResult;
    const slots = result.requiredSlotInventory.map((slot) => `<li><strong>${escapeHtml(slot.label)}</strong><span>${slot.count} currently eligible</span></li>`).join("");
    const missing = result.missingRequiredSlots.length
      ? result.missingRequiredSlots.map((slot) => `<li>No currently available ${escapeHtml(slot.label.toLowerCase())} items are eligible for ${escapeHtml(result.occasionLabel)}.</li>`).join("")
      : "<li>No missing required-slot evidence under the selected assumptions.</li>";
    const bottlenecks = result.lowBuildAround.length
      ? result.lowBuildAround.slice(0, 20).map((item) => `<li><strong>${escapeHtml(item.name)}</strong><span>${item.count === 0 ? "No valid current combinations" : `${item.count} current valid combination${item.count === 1 ? "" : "s"}`}</span></li>`).join("")
      : `<li>${result.capped ? "Per-garment bottlenecks are not classified after a capped analysis." : "No zero-or-few Build Around results were found in this analysis."}</li>`;
    root.innerHTML = `
      <div class="insights-card-grid">
        ${insightCard("Compatibility", "Valid combinations", result.countText, `${result.occasionLabel} · ${result.contextLabel}${result.buildAroundName ? ` · Build Around ${result.buildAroundName}` : ""}.`, result.capText)}
        ${insightCard("Inventory", "Required-slot availability", `${result.missingRequiredSlots.length} missing required slot${result.missingRequiredSlots.length === 1 ? "" : "s"}`, `Counts use currently available, occasion-eligible garments.`, "An empty slot is inventory evidence, not a purchase recommendation.", `<ul class="insight-ranked-list">${slots}</ul>`)}
        ${insightCard("Inventory", "Missing-slot evidence", result.missingRequiredSlots.length ? "Current constraints found" : "Required slots represented", `Selected occasion: ${result.occasionLabel}.`, "This does not claim a wardrobe deficiency.", `<ul class="insight-plain-list">${missing}</ul>`)}
        ${insightCard("Compatibility", "Build Around bottlenecks", result.lowBuildAround.length ? `${result.lowBuildAround.length} item${result.lowBuildAround.length === 1 ? "" : "s"} with zero or few` : "No classified bottlenecks", result.capped ? "Analysis stopped at the deterministic cap." : "Exact counts within the selected analysis.", "Few valid combinations describe current compatibility only.", `<ul class="insight-ranked-list">${bottlenecks}</ul>`)}
        ${insightCard("Metadata", "Analysis limitations", `${result.metadataLimitations.needsReview} need review`, `${result.metadataLimitations.legacyFallback} legacy fallback · ${result.metadataLimitations.unresolvedRecords} unresolved imported records.`, result.limitations.join(" "))}
      </div>
    `;
  }

  function renderInsightsEvaluation() {
    const root = $("#insightsEvaluation");
    if (!root) return;
    if (!insightsEvaluationResult) {
      root.innerHTML = `<article class="insight-card empty-state"><p class="insight-type">Your closet summary</p><h4>Not evaluated yet</h4><p>Choose Check My Closet when you’d like a closer look.</p></article>`;
      return;
    }
    const result = insightsEvaluationResult;
    root.innerHTML = `
      <div class="insights-card-grid">${result.cards.map((card) => insightCard(card.type, card.title, card.value, card.evidence, card.limitation, "", card.type === "Logged-history evidence" ? (insightsRange === "all" ? "All logged history" : `Last ${insightsRange} days`) : "")).join("")}</div>
      <article class="evaluation-conclusion"><p class="insight-type">Conclusion</p><h4>${escapeHtml(result.conclusion)}</h4><p>${result.limitations.map(escapeHtml).join(" ")}</p></article>
    `;
  }

  function runInsightsCoverage() {
    if (!Insights || !$("#runCoverageBtn")) return;
    const token = ++insightsCoverageRunToken;
    const button = $("#runCoverageBtn");
    const status = $("#coverageStatus");
    button.disabled = true;
    $("#insightsCoverage")?.setAttribute("aria-busy", "true");
    status.textContent = "Analyzing current compatibility…";
    window.setTimeout(() => {
      const occasionId = $("#insightsCoverageOccasion").value;
      const contextValue = $("#insightsCoverageContext").value;
      const buildAroundId = $("#insightsCoverageBuildAround").value;
      const result = readOnlyAnalysis(() => Insights.analyzeCoverage(appState, {
        occasion: OCCASIONS[occasionId],
        context: Insights.coverageContextPreset(contextValue),
        buildAroundId,
        tupleLimit: Insights.COVERAGE_TUPLE_LIMIT
      }));
      if (token !== insightsCoverageRunToken) return;
      insightsCoverageResult = result;
      insightsEvaluationResult = null;
      button.disabled = false;
      $("#insightsCoverage").removeAttribute("aria-busy");
      renderInsightsCoverage();
      renderInsightsEvaluation();
      status.textContent = result.capped ? `${result.countText} ${result.capText}` : `Analysis complete. ${result.countText}`;
    }, 0);
  }

  function runClosetEvaluation() {
    if (!Insights || !$("#runEvaluationBtn")) return;
    const button = $("#runEvaluationBtn");
    const status = $("#evaluationStatus");
    button.disabled = true;
    $("#insightsEvaluation")?.setAttribute("aria-busy", "true");
    status.textContent = "Preparing evidence cards…";
    window.setTimeout(() => {
      insightsEvaluationResult = readOnlyAnalysis(() => Insights.evaluateCloset(appState, {
        range: insightsRange,
        coverage: insightsCoverageResult,
        now: new Date(weatherNow())
      }));
      button.disabled = false;
      $("#insightsEvaluation").removeAttribute("aria-busy");
      renderInsightsEvaluation();
      status.textContent = "Closet Evaluation complete.";
    }, 0);
  }

  function invalidateInsightsCoverage() {
    insightsCoverageRunToken += 1;
    insightsCoverageResult = null;
    insightsEvaluationResult = null;
    const button = $("#runCoverageBtn");
    if (button) button.disabled = false;
    $("#insightsCoverage")?.removeAttribute("aria-busy");
    if ($("#coverageStatus")) $("#coverageStatus").textContent = "Assumptions changed. Run Current Coverage again.";
    if ($("#evaluationStatus")) $("#evaluationStatus").textContent = "";
    renderInsightsCoverage();
    renderInsightsEvaluation();
  }

  function insightCard(type, title, value, evidence, limitation, body = "", range = "") {
    return `
      <article class="insight-card">
        <p class="insight-type">${escapeHtml(type)}</p>
        <h4>${escapeHtml(title)}</h4>
        ${range ? `<p class="insight-range">Range: ${escapeHtml(range)}</p>` : ""}
        <p class="insight-value">${escapeHtml(value)}</p>
        <p class="insight-evidence">${escapeHtml(evidence)}</p>
        ${body}
        <p class="insight-limitation"><strong>Limitation:</strong> ${escapeHtml(limitation)}</p>
      </article>
    `;
  }

  function renderBreakdown(title, rows, denominator, open = false) {
    const list = rows.length
      ? rows.map((row) => `<div><dt>${escapeHtml(row.label)}</dt><dd>${row.count}</dd></div>`).join("")
      : `<div><dt>No saved values</dt><dd>0</dd></div>`;
    return `
      <details class="insight-breakdown"${open ? " open" : ""}>
        <summary><span>${escapeHtml(title)}</span><span>${rows.length} value${rows.length === 1 ? "" : "s"}</span></summary>
        <p class="small-meta">Denominator: ${escapeHtml(denominator)}.</p>
        <dl>${list}</dl>
      </details>
    `;
  }

  function renderGarmentMetricList(items, emptyText) {
    if (!items.length) return emptyText;
    const visible = items.slice(0, 12);
    const text = visible.map((item) => `${item.name}: ${item.count}`).join(" · ");
    return items.length > visible.length ? `${text} · ${items.length - visible.length} more tied` : text;
  }

  function insightsFingerprint() {
    return JSON.stringify({
      wardrobe: appState.wardrobe,
      history: appState.history,
      pairRelationships: appState.pairRelationships,
      bannedCombos: appState.bannedCombos,
      unresolvedRecords: appState.unresolvedRecords
    });
  }

  function readOnlyAnalysis(analyzer) {
    const before = JSON.stringify(appState);
    const result = analyzer();
    if (JSON.stringify(appState) !== before) throw new Error("Insights analysis mutated application state.");
    return result;
  }

  function renderSettings() {
    const activeCount = appState.wardrobe.filter(isAvailable).length;
    const unavailableCount = appState.wardrobe.filter((item) => item.status === "unavailable").length;
    const archivedCount = appState.wardrobe.filter((item) => item.status === "archived").length;
    $("#themeSelect").value = appState.settings.theme;
    $("#afterLoggingSelect").value = appState.settings.afterLogging;
    renderDefaultOccasionOptions();
    $("#defaultOccasionSelect").value = appState.settings.defaultOccasion;
    $("#appVersion").textContent = `App version ${APP_VERSION} · Data schema ${appState.schemaVersion}`;
    renderRecoveryDownloads();
    renderPickerPanel();
    $("#settingsStats").innerHTML = `
      <div class="stat-card"><strong>${activeCount}</strong><span>Available</span></div>
      <div class="stat-card"><strong>${unavailableCount}</strong><span>Unavailable</span></div>
      <div class="stat-card"><strong>${archivedCount}</strong><span>Archived</span></div>
      <div class="stat-card"><strong>${appState.history.length}</strong><span>Logged outfits</span></div>
      <div class="stat-card"><strong>${appState.bannedCombos.length}</strong><span>Banned combos</span></div>
    `;
  }

  function updateTheme(theme) {
    appState.settings.theme = THEME_VALUES.includes(theme) ? theme : "system";
    applyTheme(appState.settings.theme);
    saveState();
    renderSettings();
    showToast("Theme saved.");
  }

  function updateAfterLogging(value) {
    appState.settings.afterLogging = AFTER_LOGGING_VALUES.includes(value) ? value : "confirm_keep";
    saveState();
    renderSettings();
    showToast("After Logging saved.");
  }

  function updateDefaultOccasion(value) {
    appState.settings.defaultOccasion = validOccasion(value);
    if (!currentOutfit) {
      $("#occasionSelect").value = OCCASION_ORDER.includes(appState.settings.defaultOccasion) ? appState.settings.defaultOccasion : "work";
      handleGenerationContextChange();
    }
    saveState();
    renderSettings();
    showToast("Default occasion saved.");
  }

  function applyTheme(theme) {
    const resolvedTheme = THEME_VALUES.includes(theme) ? theme : "system";
    if (resolvedTheme === "system") {
      document.documentElement.removeAttribute("data-theme");
    } else {
      document.documentElement.dataset.theme = resolvedTheme;
    }
    // The browser bar follows a chosen theme, not only the system one.
    $$('meta[name="theme-color"]').forEach((meta, at) => {
      meta.content = { light: "#f4f4f1", dark: "#101113" }[resolvedTheme] || ["#f4f4f1", "#101113"][at];
    });
  }

  function renderWeatherControls() {
    renderWeatherPill();
    const weather = appState.settings.weather;
    const freshness = ContextEngine.weatherFreshness(weather.cached, weatherNow());
    const effective = currentEffectiveContext();
    $("#contextMode").value = contextSession.mode;
    $("#manualContextInputs").hidden = contextSession.mode !== "manual";
    $("#manualTemperature").value = contextSession.manualTemperatureC === null
      ? ""
      : Math.round(displayTemperatureValue(contextSession.manualTemperatureC, weather.unit) * 10) / 10;
    $("#manualCondition").value = contextSession.manualCondition;
    $("#temperatureUnit").value = weather.unit;
    $("#temperatureUnitSuffix").textContent = weather.unit === "c" ? "°C" : "°F";
    $("#feelsAdjustment").value = contextSession.adjustment;
    $("#contextExposure").value = contextSession.exposure;
    $("#expectRain").checked = contextSession.rainExpected;
    $("#ignoreWeather").checked = contextSession.ignore;
    $("#acceptStaleWeather").checked = contextSession.acceptStale;
    $("#staleWeatherControl").hidden = contextSession.mode !== "automatic" || freshness !== "stale";
    $("#refreshWeatherBtn").hidden = !weather.automatic && !weather.cached;
    $("#disableWeatherBtn").hidden = !weather.automatic && !weather.cached;
    const outdated = !weatherStorageCurrent();
    $("#useCurrentLocationBtn").disabled = weatherBusy || outdated;
    $("#refreshWeatherBtn").disabled = weatherBusy || outdated;
    $("#disableWeatherBtn").disabled = outdated;

    let status = weatherMessage;
    if (weatherBusy) status = "Refreshing current conditions…";
    else if (!status && weather.cached) {
      const label = freshness === "fresh"
        ? (weatherSessionFetchedAt === weather.cached.fetchedAt ? "Current" : "Cached current")
        : (freshness === "stale" ? "Stale cached" : "Expired cached");
      status = freshness === "expired" ? `${label}; fetched ${formatContextTime(weather.cached.fetchedAt)}. It will not affect generation.` : `Updated ${formatContextTime(weather.cached.fetchedAt)}.`;
    } else if (!status && locationPermission === "denied") status = "Location is denied. Manual context remains available.";
    else if (!status && locationPermission === "unavailable") status = "Location is unavailable. Manual context remains available.";
    else if (!status) status = "No location request has been made.";
    $("#weatherStatus").textContent = status;
    renderWeatherStateCommunication(weather, freshness, effective);
    if (outdated) {
      $("#enableForecastBtn").disabled = true;
      $("#weatherStatus").textContent = $("#weatherGenerateStatus").textContent =
        "The saved closet changed or is unavailable. Reload this tab to update weather.";
    }
  }

  function renderWeatherStateCommunication(weather, freshness, nextContext) {
    const preference = weather.automatic ? "On" : "Off";
    let availability = "Not enabled";
    if (weather.cached) {
      if (freshness === "fresh") {
        availability = weatherSessionFetchedAt === weather.cached.fetchedAt ? "Current" : "Cached";
      } else if (freshness === "stale") availability = "Stale";
      else if (freshness === "expired") availability = "Expired";
    } else if (weather.automatic) {
      availability = "Unavailable";
    }
    const generated = Boolean(currentOutfit && !currentOutfit.error && currentOutfit.context);
    const effective = generated ? currentOutfit.context : nextContext;
    $("#weatherPreferenceStatus").textContent = `Automatic Weather: ${preference}`;
    $("#weatherAvailabilityStatus").textContent = `Current conditions: ${availability}`;
    $("#weatherEffectiveStatus").textContent = `Dressed for ${effectiveContextCommunication(effective)}.`;
    const enable = $("#enableForecastBtn");
    enable.hidden = weather.automatic && locationPermission !== "prompt";
    enable.disabled = weatherBusy;
    let generateStatus = "";
    if (weatherBusy) generateStatus = "Updating the forecast… You can still use Today.";
    else if (!enable.hidden) {
      generateStatus = "Get the forecast automatically when you open Today. Your rounded location goes directly to Open-Meteo. Fit Roulette never saves it.";
      if (weatherMessage && !weather.automatic && locationPermission !== "unknown") generateStatus = weatherMessage + " " + generateStatus;
    } else if (contextSession.mode === "automatic" && !contextSession.ignore) {
      const day = currentDay();
      if (day && weather.cached) {
        const minutes = Math.max(0, Math.floor((weatherNow() - Date.parse(weather.cached.fetchedAt)) / 60000));
        const age = minutes < 1 ? "just now" : minutes < 60 ? `${minutes} min ago` : `${Math.floor(minutes / 60)} hr ago`;
        const feels = nextContext.active && freshness === "fresh" && Number.isFinite(nextContext.effectiveTemperatureC)
          ? `Feels like ${ContextEngine.formatTemperature(nextContext.effectiveTemperatureC, weather.unit)}. ` : "";
        generateStatus = `${feels}${day.source === "forecast" ? "Forecast" : "Reading"} updated ${age}.`;
      } else if (locationPermission === "denied") generateStatus = "Location is blocked. Allow it in your browser or enter the weather below.";
      else generateStatus = "No forecast available. Today assumes mild weather until you reconnect or enter it below.";
    }
    $("#weatherGenerateStatus").textContent = generateStatus;
  }

  function effectiveContextCommunication(context) {
    if (context?.ignored) return "any weather";
    let label = "a mild day";
    if (currentDay()?.source === "forecast") label = "today's forecast";
    else if (context?.source === "current") label = "current conditions";
    else if (context?.source === "cached" && context.availability === "stale") label = "an older reading";
    else if (context?.source === "cached") label = "the last reading";
    else if (context?.source === "manual") label = "the weather you entered";
    return context?.adjusted && label !== "a mild day" ? `${label}, adjusted` : label;
  }

  function createContextSession() {
    const weather = appState?.settings?.weather || {};
    return {
      mode: weather.automatic || weather.cached ? "automatic" : "manual",
      manualTemperatureC: null,
      manualCondition: "unknown",
      adjustment: "same",
      exposure: "outdoors",
      rainExpected: false,
      ignore: false,
      acceptStale: false
    };
  }

  function currentEffectiveContext() {
    const unit = appState.settings.weather.unit;
    return ContextEngine.deriveEffectiveContext({
      mode: contextSession.mode,
      cachedWeather: appState.settings.weather.cached,
      currentSessionFetchedAt: weatherSessionFetchedAt,
      acceptStale: contextSession.acceptStale,
      manualTemperature: contextSession.manualTemperatureC === null
        ? null : displayTemperatureValue(contextSession.manualTemperatureC, unit),
      manualCondition: contextSession.manualCondition,
      unit,
      adjustment: contextSession.adjustment,
      exposure: contextSession.exposure,
      rainExpected: contextSession.rainExpected,
      ignore: contextSession.ignore,
      now: weatherNow()
    });
  }

  function handleContextControlChange() {
    contextSession.mode = $("#contextMode").value === "automatic" ? "automatic" : "manual";
    contextSession.acceptStale = $("#acceptStaleWeather").checked;
    contextSession.manualTemperatureC = ContextEngine.nullableTemperature(
      $("#manualTemperature").value,
      appState.settings.weather.unit
    );
    contextSession.manualCondition = ContextEngine.CONDITIONS.includes($("#manualCondition").value)
      ? $("#manualCondition").value : "unknown";
    contextSession.adjustment = ContextEngine.ADJUSTMENTS.includes($("#feelsAdjustment").value)
      ? $("#feelsAdjustment").value : "same";
    contextSession.exposure = ContextEngine.EXPOSURES.includes($("#contextExposure").value)
      ? $("#contextExposure").value : "outdoors";
    contextSession.rainExpected = $("#expectRain").checked;
    contextSession.ignore = $("#ignoreWeather").checked;
    if (contextSession.ignore || contextSession.mode === "manual") cancelWeather();
    weatherMessage = "";
    handleGenerationContextChange();
    renderWeatherControls();
    repickQuietly();
  }

  function changeTemperatureUnit() {
    const previousUnit = appState.settings.weather.unit;
    contextSession.manualTemperatureC = ContextEngine.nullableTemperature(
      $("#manualTemperature").value,
      previousUnit
    );
    appState.settings.weather.unit = $("#temperatureUnit").value === "c" ? "c" : "f";
    if (!saveState()) appState.settings.weather.unit = previousUnit;
    handleGenerationContextChange();
    renderWeatherControls();
  }

  function cancelWeather() {
    weatherRevision += 1;
    weatherClient.cancel();
  }

  function weatherForeground() {
    return document.visibilityState !== "hidden" && document.documentElement.dataset?.view !== "insights";
  }

  async function ensureAutomaticWeather(reason = "foreground", options = {}) {
    const force = options.force === true;
    if (storageWriteLocked || !weatherForeground() || !weatherStorageCurrent()) return null;
    if (force) return refreshWeather({ ...options, reason, force: true });
    const revision = weatherRevision;
    if (["visible-resume", "pageshow", "today"].includes(reason)) {
      startNewDay();
      // A very fast return can race the cleanup of a cancelled request.
      if (weatherRefreshPromise) await weatherRefreshPromise;
    }
    const allowed = () => revision === weatherRevision && appState.settings.weather.automatic
      && contextSession.mode === "automatic" && !contextSession.ignore && weatherForeground() && weatherStorageCurrent();
    if (!allowed()) return null;
    // Recompute the remaining hours after sleep even if offline or throttled.
    if (reason !== "generation" && resultState === "outfit" && currentOutfit
      && JSON.stringify(currentOutfit.day) !== JSON.stringify(currentDay())) refreshReadyOutfit();
    const cached = appState.settings.weather.cached;
    const age = cached ? weatherNow() - Date.parse(cached.fetchedAt) : Infinity;
    if (age >= 0 && age < ContextEngine.AUTO_REFRESH_MIN_MS) {
      renderWeatherControls();
      return true;
    }
    if (navigator.onLine === false) { renderWeatherControls(); return false; }
    if (weatherRefreshPromise) return weatherRefreshPromise;

    const permission = await ContextEngine.permissionState(navigator.permissions, navigator.geolocation);
    if (!allowed()) return null;
    locationPermission = permission;
    if (["granted", "unsupported"].includes(locationPermission)) {
      return refreshWeather({ ...options, reason, force: false, userInitiated: false });
    }
    const label = locationPermission === "prompt"
      ? "Location permission still needs an explicit Use Current Location action."
      : (locationPermission === "denied"
        ? "Location permission is unavailable."
        : "Current location is unavailable in this browser.");
    weatherMessage = `${label} Automatic Weather remains on; using the available fallback.`;
    renderWeatherControls();
    return false;
  }

  // Never make someone wait on the network for an outfit. With a usable
  // forecast the refresh runs in the background. Without one, wait briefly.
  function resolveAutomaticContextForGeneration() {
    const refresh = Promise.resolve(ensureAutomaticWeather("generation"));
    if (currentDay()) { refresh.catch(() => {}); return null; }
    return Promise.race([refresh, new Promise((resolve) => { setTimeout(resolve, 2500); })]);
  }

  function refreshWeather(options = {}) {
    if (weatherRefreshPromise) return weatherRefreshPromise;
    weatherRefreshPromise = performWeatherRefresh(options)
      .finally(() => { weatherRefreshPromise = null; });
    return weatherRefreshPromise;
  }

  async function performWeatherRefresh(options = {}) {
    const revision = weatherRevision;
    const allowed = () => revision === weatherRevision && !storageWriteLocked && weatherForeground() && weatherStorageCurrent();
    if (!allowed()) return false;
    let previousWeather;
    weatherBusy = true;
    weatherMessage = "";
    renderWeatherControls();
    try {
      const record = await weatherClient.refresh({ allowed, force: options.force === true, maximumAge: options.force ? 0 : ContextEngine.AUTO_REFRESH_MIN_MS });
      if (!allowed()) return false;
      previousWeather = { ...appState.settings.weather };
      appState.settings.weather.cached = record;
      appState.settings.weather.automatic = true;
      locationPermission = "granted";
      if (!saveState()) throw Object.assign(new Error("Weather was fetched but could not be saved."), { code: "STORAGE_WRITE_FAILED" });
      weatherSessionFetchedAt = record.fetchedAt;
      if (options.userInitiated) contextSession.mode = "automatic";
      if (contextSession.mode === "automatic") contextSession.acceptStale = false;
      weatherMessage = `Current conditions fetched ${formatContextTime(record.fetchedAt)}.`;
      if (contextSession.mode !== "automatic" || contextSession.ignore) return true;
      handleGenerationContextChange();
      refreshReadyOutfit();
      return true;
    } catch (error) {
      if (revision !== weatherRevision) return false;
      if (error?.code === "STORAGE_WRITE_FAILED") {
        weatherClient.recordPersistenceFailure?.("STORAGE_WRITE_FAILED");
        appState.settings.weather = previousWeather;
      }
      if (error?.code === "REQUEST_CANCELLED") return false;
      if (error?.code === "SUCCESS_THROTTLED") {
        weatherMessage = "Current conditions were refreshed recently. Using the available context.";
        return false;
      }
      if (error?.code === "FAILURE_BACKOFF") {
        weatherMessage = "Automatic refresh failed. Automatic Weather remains on; retry will be available shortly.";
        return false;
      }
      if (error?.code === "LOCATION_DENIED") locationPermission = "denied";
      if (["LOCATION_UNAVAILABLE", "LOCATION_TIMEOUT"].includes(error?.code)) locationPermission = "unavailable";
      weatherMessage = appState.settings.weather.automatic
        ? `${error?.message || "Weather could not be refreshed."} Automatic Weather remains on; Manual context remains available.`
        : `${error?.message || "Weather could not be refreshed."} Manual context remains available.`;
      return false;
    } finally {
      weatherBusy = false;
      renderWeatherControls();
    }
  }

  function disableAutomaticWeather() {
    cancelWeather();
    if (!weatherStorageCurrent()) { renderWeatherControls(); return; }
    const previousWeather = { ...appState.settings.weather };
    const previousMode = contextSession.mode;
    const previousAcceptStale = contextSession.acceptStale;
    const previousSessionFetchedAt = weatherSessionFetchedAt;
    appState.settings.weather.automatic = false;
    appState.settings.weather.cached = null;
    contextSession.mode = "manual";
    contextSession.acceptStale = false;
    weatherSessionFetchedAt = "";
    weatherClient.resetRefreshState?.();
    weatherMessage = "Automatic weather disabled and cached context deleted. Closet data was not changed.";
    if (!saveState()) {
      appState.settings.weather = previousWeather;
      contextSession.mode = previousMode;
      contextSession.acceptStale = previousAcceptStale;
      weatherSessionFetchedAt = previousSessionFetchedAt;
      weatherMessage = "Automatic weather could not be disabled because local storage was unavailable.";
    }
    handleGenerationContextChange();
    renderWeatherControls();
    if (!appState.settings.weather.automatic) refreshReadyOutfit();
  }

  function displayTemperatureValue(celsius, unit) {
    return unit === "c" ? Number(celsius) : ContextEngine.celsiusToFahrenheit(Number(celsius));
  }

  function formatContextTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "at an unknown time";
    return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
  }

  function handleClosetAction(event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    if (button.dataset.action === "clear-filters") {
      clearClosetFilters();
      return;
    }
    const card = button.closest("[data-item-id]");
    const itemId = card?.dataset.itemId;
    if (!itemId) return;

    if (button.dataset.action === "edit") {
      openItemDialog(itemId);
    } else if (button.dataset.action === "add-similar") {
      openItemDialog(itemId, { addSimilar: true });
    }
  }

  function handleHistoryAction(event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const card = button.closest("[data-log-id]");
    const logId = card?.dataset.logId;
    if (!logId || appState.history.filter((record) => record.id === logId).length !== 1) return;
    if (button.dataset.action === "edit-log") openManualLogDialog({ historyId: logId, invoker: button });
    else if (button.dataset.action === "delete-log") deleteHistoryRecord(logId);
  }

  function openItemDialog(itemId = null, options = {}) {
    const source = itemId ? findItem(itemId) : null;
    const item = options.addSimilar && source ? similarItem(source) : source || emptyItem();
    editingItemId = source && !options.addSimilar ? item.id : null;
    addSimilarSourceId = options.addSimilar && source ? source.id : null;
    itemEditorOriginalColors = { primary: item.primaryColor || "", secondary: item.secondaryColor || "" };
    activePresetId = "";
    activePresetBaseline = null;
    itemValidationAttempted = false;
    pendingDuplicateDecision = null;
    duplicateWarningBypassSignature = "";
    itemNameSuggestionState = {
      enabled: !editingItemId && !addSimilarSourceId,
      explicit: { primary: false, secondary: false, pattern: false },
      applied: { primary: undefined, secondary: undefined, pattern: undefined },
      defaults: { primary: item.primaryColor || "", secondary: item.secondaryColor || "", pattern: item.pattern || "solid" }
    };

    $("#itemDialogMode").textContent = editingItemId ? "Edit Item" : (addSimilarSourceId ? "Add Similar" : "Add Item");
    $("#itemId").value = editingItemId || "";
    $("#itemName").value = item.name || "";
    updateEditorTitle();
    $("#itemCategory").value = item.category || "top";
    renderSubtypeOptions(item.subtype);
    $("#itemPattern").value = item.pattern || "solid";
    setColorControl("primary", item.primaryColor || "");
    setColorControl("secondary", item.secondaryColor || "");
    $("#itemFormality").value = item.formality || 3;
    $("#itemSleeveLength").value = item.sleeveLength || "unspecified";
    $("#itemBottomLength").value = item.bottomLength || "not_applicable";
    $("#itemWarmth").value = item.warmth || "unspecified";
    $("#itemRainPolicy").value = item.rainPolicy || "unspecified";
    $("#itemRainProtection").value = item.rainProtection || "unspecified";
    $("#itemWindProtection").value = item.windProtection || "unspecified";
    $$("input[name='itemLayerRole']").forEach((input) => {
      input.checked = (item.layerRoles || []).includes(input.value);
    });
    $("#itemStatus").value = item.status || "available";
    $("#itemPreference").value = item.preference || "neutral";
    $("#itemLabels").value = (item.labels || []).join(", ");
    $$("input[name='itemBeltMode']").forEach((input) => {
      input.checked = input.value === item.beltMode;
    });
    $("#itemImageUrl").value = item.imageUrl || "";
    $("#itemImageField").hidden = !item.imageUrl;
    $("#itemNotes").value = item.notes || "";
    $("#itemNameSuggestion").hidden = true;
    $("#itemNameSuggestion").textContent = "";
    clearValidationErrors();
    itemSaveInProgress = false;

    renderItemOccasionOptions(item.occasions.includes("gym"));
    $$("input[name='itemOccasion']").forEach((input) => {
      input.checked = item.occasions.includes(input.value);
    });

    $("#presetSection").hidden = Boolean(editingItemId || addSimilarSourceId);
    $("#presetStatus").hidden = true;
    $("#presetStatus").textContent = "";
    $("#addSimilarBtn").hidden = !editingItemId;
    $("#permanentDeleteBtn").hidden = !editingItemId;
    $("#matchingDetails").open = Boolean(editingItemId);
    const persistedNeedsReview = Boolean(editingItemId && source?.review?.status === "needs_review");
    $("#advancedDetails").open = persistedNeedsReview;
    $("#preferDetails").open = false;
    $("#neverDetails").open = false;
    relationshipRendered = { prefer: false, never: false };
    const reviewReasons = persistedNeedsReview ? (source.review?.reasons || []) : [];
    $("#itemReviewNotice").hidden = !persistedNeedsReview;
    $("#itemReviewNotice").innerHTML = reviewReasons.length
      ? `<strong>Review requested</strong><ul>${reviewReasons.map((reason) => `<li>${escapeHtml(reason)}</li>`).join("")}</ul>`
      : "";
    $("#legacyMatchingNotice").hidden = !item.legacyFallback;
    $("#legacyMatchingNotice").textContent = item.legacyFallback
      ? "Legacy matching remains active for this migrated item. Saving valid Smart Closet settings will retire only this item's fallback; the legacy data remains preserved."
      : "";
    renderPairRelationshipOptions(item.id, options.addSimilar === true);
    renderBeltModeControl();
    renderLayerControls();
    updateSecondaryColorAvailability();
    updateSelectedColorChips();
    updateOccasionPresetState();
    renderPresetState();

    const dialog = $("#itemDialog");
    dialog.classList.toggle("keyboard-open", lastInputWasKeyboard);
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    resetItemEditorScroll();
    itemEditorBaseline = itemEditorSnapshot();
    updateEditorDirtyState();
    if (typeof $("#itemDialogTitle").focus === "function") $("#itemDialogTitle").focus({ preventScroll: true });
  }

  function updateEditorTitle() {
    const name = $("#itemName").value.trim();
    $("#itemDialogTitle").textContent = name || "Add Item";
  }

  function closeItemDialog(options = {}) {
    if (!options.force) return requestEditorExit(options.reason || "close", options);
    return finalizeEditorClose();
  }

  function finalizeEditorClose() {
    closeDialog($("#itemExitDialog"));
    closeDialog($("#duplicateDialog"));
    closeDialog($("#itemDialog"));
    $("#itemDialog").classList.remove("keyboard-open");
    editingItemId = null;
    addSimilarSourceId = null;
    itemEditorBaseline = "";
    itemEditorOriginalColors = { primary: "", secondary: "" };
    activePresetId = "";
    activePresetBaseline = null;
    itemValidationAttempted = false;
    pendingEditorExit = null;
    pendingDuplicateDecision = null;
    duplicateWarningBypassSignature = "";
    itemNameSuggestionState = null;
    updateBeforeUnloadGuard(false);
    itemDialogInvoker?.focus?.({ preventScroll: true });
    itemDialogInvoker = null;
    return true;
  }

  function requestEditorExit(reason = "close", options = {}) {
    const dialog = $("#itemDialog");
    if (!dialog.open && !(typeof dialog.hasAttribute === "function" && dialog.hasAttribute("open"))) return true;
    const continuation = typeof options.continuation === "function" ? options.continuation : null;
    if (!isItemEditorDirty()) {
      finalizeEditorClose();
      continuation?.();
      return true;
    }
    pendingEditorExit = { reason, continuation, invoker: document.activeElement };
    $("#itemExitDescription").textContent = reason === "navigation"
      ? "Save or discard this item before leaving the editor."
      : "This item has unsaved changes.";
    openDialog($("#itemExitDialog"));
    return false;
  }

  function savePendingEditorExit() {
    const continuation = pendingEditorExit?.continuation || null;
    closeDialog($("#itemExitDialog"));
    pendingEditorExit = null;
    saveItemFromEditor({ afterSave: continuation });
  }

  function discardPendingEditorExit() {
    const continuation = pendingEditorExit?.continuation || null;
    finalizeEditorClose();
    continuation?.();
  }

  function continuePendingEditorExit() {
    const invoker = pendingEditorExit?.invoker || $("#itemDialogTitle");
    pendingEditorExit = null;
    closeDialog($("#itemExitDialog"));
    updateBeforeUnloadGuard(isItemEditorDirty());
    if (typeof invoker?.focus === "function") invoker.focus({ preventScroll: true });
  }

  function handleItemDialogCancel(event) {
    event.preventDefault();
    requestEditorExit("escape");
  }

  function handleItemDialogBackdrop(event) {
    if (event.target === $("#itemDialog")) requestEditorExit("backdrop");
  }

  function handleEditorNavigation() {
    if ($("#itemDialog").open) requestEditorExit("navigation");
    if ($("#manualLogDialog").open) requestHistoryEditorExit("navigation");
  }

  function isItemEditorDirty() {
    return Boolean(itemEditorBaseline && itemEditorSnapshot() !== itemEditorBaseline);
  }

  // Draw the garment as it is being described.
  function renderItemPreview() {
    const category = $("#itemCategory").value || "top";
    $("#itemPreview").innerHTML = Art.piece({
      category, subtype: $("#itemSubtype").value, pattern: $("#itemPattern").value || "solid", primaryColor: colorControlValue("primary") || "gray",
      secondaryColor: colorControlValue("secondary"), sleeveLength: $("#itemSleeveLength").value, bottomLength: $("#itemBottomLength").value
    });
  }

  function updateEditorDirtyState() {
    renderItemPreview();
    updateBeforeUnloadGuard(isItemEditorDirty());
  }

  function handleItemFormMutation(event) {
    markItemSuggestionExplicit(event?.target);
    if (duplicateWarningBypassSignature && duplicateIdentity(collectItemFromForm()) !== duplicateWarningBypassSignature) {
      duplicateWarningBypassSignature = "";
    }
    updateEditorDirtyState();
    updatePresetCustomizationState();
    updateOccasionPresetState();
    updateSelectedColorChips();
    if (itemValidationAttempted) renderValidationIssues(validateItemIssues(collectItemFromForm()), { focusFirst: false });
  }

  function handleItemNameInput() {
    updateEditorTitle();
    applyItemNameSuggestions($("#itemName").value);
  }

  function suggestFromItemName(name) {
    const text = normalizeTag(name).replace(/[_/]+/g, " ");
    const colorTerms = [
      ["off-white", ["off white", "off-white"]], ["dark gray", ["dark gray", "dark grey"]],
      ["light blue", ["light blue"]], ["multicolor", ["multi color", "multi-color", "multicolor", "multicolored"]],
      ...COLOR_OPTIONS.filter((color) => !["off-white", "dark gray", "light blue", "multicolor"].includes(color))
        .map((color) => [color, color === "gray" ? ["gray", "grey"] : [color]])
    ];
    const matches = [];
    colorTerms.forEach(([value, terms]) => terms.forEach((term) => {
      const expression = new RegExp(`(^|\\s)${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\ /g, "[ -]")}($|\\s)`, "g");
      let match;
      while ((match = expression.exec(text))) {
        const start = match.index + match[1].length;
        matches.push({ value, start, end: start + term.length });
        if (expression.lastIndex === match.index) expression.lastIndex += 1;
      }
    }));
    matches.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start) || a.value.localeCompare(b.value));
    const occupied = [];
    const colors = [];
    matches.forEach((match) => {
      if (occupied.some(([start, end]) => match.start < end && match.end > start) || colors.includes(match.value)) return;
      occupied.push([match.start, match.end]);
      colors.push(match.value);
    });
    const patternMatchers = [
      ["striped", /\b(striped|stripe|stripes)\b/],
      ["plaid", /\b(plaid|checked|checkered|gingham)\b/],
      ["graphic", /\bgraphic\b/],
      ["multicolored", /\b(multicolored|multicolor|multi-color)\b/],
      ["other", /\b(floral|dotted|polka[ -]?dot)\b/]
    ];
    const pattern = patternMatchers.find(([, expression]) => expression.test(text))?.[0] || "";
    return { colors, pattern };
  }

  function applyItemNameSuggestions(name) {
    const state = itemNameSuggestionState;
    if (!state?.enabled) return;
    const suggestion = suggestFromItemName(name);
    applySuggestedEditorField("pattern", suggestion.pattern || state.defaults.pattern);
    applySuggestedEditorField("primary", suggestion.colors[0] || state.defaults.primary);
    const secondary = suggestion.pattern && suggestion.colors.length >= 2 ? suggestion.colors[1] : state.defaults.secondary;
    applySuggestedEditorField("secondary", secondary);
    updateSecondaryColorAvailability();
    updateSelectedColorChips();
    const labels = [...suggestion.colors.map(SmartCloset.titleCase), ...(suggestion.pattern ? [SmartCloset.titleCase(suggestion.pattern)] : [])];
    const status = $("#itemNameSuggestion");
    status.hidden = !labels.length;
    status.textContent = labels.length ? `Suggested from item name: ${labels.join(", ")}. Review before saving.` : "";
  }

  function applySuggestedEditorField(field, value) {
    const state = itemNameSuggestionState;
    if (!state || state.explicit[field]) return;
    const current = field === "pattern" ? $("#itemPattern").value : colorControlValue(field);
    const previous = state.applied[field];
    if (previous !== undefined && current !== previous) {
      state.explicit[field] = true;
      return;
    }
    if (field === "pattern") $("#itemPattern").value = value;
    else setColorControl(field, value);
    state.applied[field] = value;
  }

  function markItemSuggestionExplicit(target) {
    const state = itemNameSuggestionState;
    if (!state?.enabled || !target) return;
    const field = {
      itemPrimaryColor: "primary", itemPrimaryColorCustom: "primary",
      itemSecondaryColor: "secondary", itemSecondaryColorCustom: "secondary",
      itemPattern: "pattern"
    }[target.id];
    if (field) state.explicit[field] = true;
  }

  function updateBeforeUnloadGuard() {
    const shouldBeActive = isItemEditorDirty() || isHistoryEditorDirty();
    if (shouldBeActive === unloadGuardActive) return;
    if (shouldBeActive) window.addEventListener("beforeunload", handleItemBeforeUnload);
    else window.removeEventListener?.("beforeunload", handleItemBeforeUnload);
    unloadGuardActive = shouldBeActive;
  }

  function handleItemBeforeUnload(event) {
    if (!isItemEditorDirty() && !isHistoryEditorDirty()) return;
    event.preventDefault();
    event.returnValue = "";
  }

  function saveItemFromForm(event) {
    event.preventDefault();
    saveItemFromEditor({ generateAfter: false });
  }

  function saveItemFromEditor({ generateAfter = false, addSimilarAfter = false, afterSave = null } = {}) {
    const dialog = $("#itemDialog");
    if (!dialog.open && !(typeof dialog.hasAttribute === "function" && dialog.hasAttribute("open"))) return false;
    if (storageWriteLocked) {
      showToast("Data is locked to protect the original closet.");
      return false;
    }
    if (itemSaveInProgress || pendingDuplicateDecision) return false;
    const item = collectItemFromForm();
    const issues = validateItemIssues(item);
    itemValidationAttempted = true;
    if (issues.length) {
      renderValidationIssues(issues);
      return false;
    }
    clearValidationErrors();

    const saveOptions = { generateAfter, addSimilarAfter, afterSave };
    const duplicate = findLikelyDuplicate(item);
    const identity = duplicateIdentity(item);
    if (duplicate && duplicateWarningBypassSignature !== identity) {
      showDuplicateWarning(duplicate, item, saveOptions);
      return false;
    }

    itemSaveInProgress = true;
    try {

      const now = new Date().toISOString();
      const nextState = JSON.parse(JSON.stringify(appState));
      let savedItemId = editingItemId;
      let successMessage = "Item saved.";
      if (editingItemId) {
        const index = nextState.wardrobe.findIndex((existing) => existing.id === editingItemId);
        if (index === -1) {
          showEditorPersistenceError("This item no longer exists. Close the editor and try again.");
          return false;
        }
        nextState.wardrobe[index] = {
          ...nextState.wardrobe[index],
          ...item,
          id: editingItemId,
          review: { status: "reviewed", reasons: [], reviewedAt: now },
          legacyFallback: false,
          updatedAt: now
        };
      } else {
        const savedItem = SmartCloset.createItem({
          ...item,
          id: uid("item"),
          status: "available",
          review: { status: "reviewed", reasons: [], reviewedAt: now },
          legacyFallback: false,
          legacyMatching: {},
          lastWorn: null,
          createdAt: now,
          updatedAt: now
        }, { now });
        nextState.wardrobe.push(savedItem);
        savedItemId = savedItem.id;
        successMessage = "Item added.";
      }

      syncPairRelationships(nextState, savedItemId, selectedOptions($("#preferItemsSelect")), selectedOptions($("#neverItemsSelect")), now);
      if (!persistEditorState(nextState)) {
        showEditorPersistenceError("Item was not saved. Local storage may be full or unavailable.");
        return false;
      }

      appState = nextState;
      invalidateGenerationState();
      closeItemDialog({ force: true });
      renderAll();
      showToast(successMessage);
      if (addSimilarAfter && savedItemId) {
        openItemDialog(savedItemId, { addSimilar: true });
      } else if (typeof afterSave === "function") {
        afterSave(savedItemId);
      } else if (generateAfter && savedItemId) {
        generateWithItem(savedItemId);
      }
      return true;
    } finally {
      itemSaveInProgress = false;
    }
  }

  function duplicateIdentity(item) {
    const pattern = normalizeTag(item?.pattern);
    return [
      normalizeTag(item?.name),
      normalizeTag(item?.category),
      normalizeTag(item?.subtype),
      normalizeTag(item?.primaryColor),
      pattern === "solid" ? "" : normalizeTag(item?.secondaryColor),
      pattern
    ].join("|");
  }

  function findLikelyDuplicate(item) {
    const identity = duplicateIdentity(item);
    if (!normalizeTag(item?.name)) return null;
    return appState.wardrobe.find((candidate) => {
      return candidate.id !== editingItemId && duplicateIdentity(candidate) === identity;
    }) || null;
  }

  function showDuplicateWarning(match, item, saveOptions) {
    pendingDuplicateDecision = {
      matchId: match.id,
      identity: duplicateIdentity(item),
      saveOptions,
      invoker: document.activeElement
    };
    const secondary = item.pattern === "solid" || !item.secondaryColor ? "" : `, ${item.secondaryColor}`;
    $("#duplicateDescription").textContent = `“${match.name}” already has the same category, subtype, ${item.primaryColor}${secondary}, and ${SmartCloset.titleCase(item.pattern)} pattern. Status: ${SmartCloset.titleCase(match.status)}.`;
    $("#duplicateReviewDetails").hidden = true;
    $("#duplicateReviewDetails").innerHTML = "";
    openDialog($("#duplicateDialog"));
  }

  function reviewDuplicateCandidate() {
    const match = pendingDuplicateDecision ? findItem(pendingDuplicateDecision.matchId) : null;
    if (!match) return;
    const details = $("#duplicateReviewDetails");
    const secondary = match.pattern === "solid" || !match.secondaryColor ? "None" : match.secondaryColor;
    details.innerHTML = `<strong>${escapeHtml(match.name)}</strong><dl><div><dt>Status</dt><dd>${escapeHtml(SmartCloset.titleCase(match.status))}</dd></div><div><dt>Category</dt><dd>${escapeHtml(CATEGORIES[match.category] || match.category)}</dd></div><div><dt>Subtype</dt><dd>${escapeHtml(SmartCloset.titleCase(match.subtype))}</dd></div><div><dt>Colors</dt><dd>${escapeHtml(match.primaryColor)} / ${escapeHtml(secondary)}</dd></div><div><dt>Pattern</dt><dd>${escapeHtml(SmartCloset.titleCase(match.pattern))}</dd></div></dl><p>Your current draft is still open behind this summary.</p>`;
    details.hidden = false;
    details.focus?.({ preventScroll: true });
  }

  function saveDuplicateAnyway() {
    if (!pendingDuplicateDecision) return false;
    const pending = pendingDuplicateDecision;
    pendingDuplicateDecision = null;
    duplicateWarningBypassSignature = pending.identity;
    closeDialog($("#duplicateDialog"));
    return saveItemFromEditor(pending.saveOptions);
  }

  function continueDuplicateEditing() {
    const invoker = pendingDuplicateDecision?.invoker || $("#itemDialogTitle");
    pendingDuplicateDecision = null;
    duplicateWarningBypassSignature = "";
    closeDialog($("#duplicateDialog"));
    invoker?.focus?.({ preventScroll: true });
    return true;
  }

  function persistEditorState(nextState) {
    try {
      SmartCloset.validateState(nextState);
      writePrimary(JSON.stringify(nextState));
      return true;
    } catch (error) {
      console.error(error);
      return false;
    }
  }

  function collectItemFromForm() {
    const category = $("#itemCategory").value;
    return {
      id: $("#itemId").value,
      name: $("#itemName").value.trim(),
      category,
      subtype: $("#itemSubtype").value,
      primaryColor: colorControlValue("primary"),
      secondaryColor: $("#itemPattern").value === "solid" ? "" : colorControlValue("secondary"),
      pattern: $("#itemPattern").value,
      sleeveLength: ["top", "layer"].includes(category) ? $("#itemSleeveLength").value : "not_applicable",
      bottomLength: category === "bottom" ? $("#itemBottomLength").value : "not_applicable",
      occasions: $$("input[name='itemOccasion']:checked").map((input) => input.value),
      formality: Number($("#itemFormality").value),
      beltMode: category === "bottom" ? ($("input[name='itemBeltMode']:checked")?.value || "optional") : "",
      warmth: $("#itemWarmth").value,
      rainPolicy: $("#itemRainPolicy").value,
      layerRoles: ["top", "layer"].includes(category)
        ? $$("input[name='itemLayerRole']:checked").map((input) => input.value)
        : [],
      rainProtection: ["top", "layer"].includes(category) ? $("#itemRainProtection").value : "none",
      windProtection: ["top", "layer"].includes(category) ? $("#itemWindProtection").value : "none",
      status: $("#itemStatus").value,
      preference: $("#itemPreference").value,
      labels: parseCsv($("#itemLabels").value),
      imageUrl: $("#itemImageUrl").value.trim(),
      notes: $("#itemNotes").value.trim()
    };
  }

  function validateItem(item) {
    return validateItemIssues(item)[0] || null;
  }

  function validateItemIssues(item) {
    const issues = [];
    const add = (id, summary, message, selector, containerSelector = "", disclosureSelectors = []) => {
      issues.push({ id, summary, message, selector, containerSelector, disclosureSelectors });
    };
    if (!item.name) add("name", "Name is required", "Name is required. Enter a name for this garment.", "#itemName");
    if (!item.category) add("category", "Choose a category", "Choose the garment category.", "#itemCategory");
    if (!item.subtype) add("subtype", "Choose a subtype", "Choose the closest garment subtype.", "#itemSubtype");
    if (!item.primaryColor) {
      add("primary-color", "Primary color is required", "Primary color is required. Choose a listed color or enter a custom color.", "#itemPrimaryColor", "#primaryColorField");
    } else if (!validColorValue(item.primaryColor, "primary")) {
      add("primary-color", "Check the primary color", "Use a clear color name with letters, numbers, spaces, hyphens, slashes, apostrophes, or parentheses.", "#itemPrimaryColorCustom");
    }
    if (item.secondaryColor && !validColorValue(item.secondaryColor, "secondary")) {
      add("secondary-color", "Check the secondary color", "Enter a clear secondary color name.", "#itemSecondaryColorCustom");
    }
    if (!item.occasions.length) {
      add("occasions", "Choose an occasion", "Choose at least one occasion where you would wear this garment.", "#itemOccasionFieldset");
    }
    if (["top", "layer"].includes(item.category) && !item.layerRoles.length) {
      add("layer-roles", "Choose a layer role", "Choose at least one eligible layer role.", "#layerRoleFieldset", "#weatherLayerSection", ["#weatherLayerSection"]);
    }
    const preferred = selectedOptions($("#preferItemsSelect"));
    const never = selectedOptions($("#neverItemsSelect"));
    if (preferred.some((id) => never.includes(id))) {
      add(
        "pair-relationships",
        "Resolve the matching conflict",
        "An item cannot be both preferred and never paired.",
        "#matchingSummary",
        "#matchingDetails",
        ["#matchingDetails", "#preferDetails", "#neverDetails"]
      );
    }
    return issues;
  }

  function handleItemFormClick(event) {
    const templateButton = event.target.closest("[data-template-id]");
    if (templateButton) {
      if (itemNameSuggestionState) itemNameSuggestionState.enabled = false;
      applyTemplate(templateButton.dataset.templateId, { presetInteraction: true });
      if (typeof templateButton.focus === "function") templateButton.focus({ preventScroll: true });
      return;
    }

    const colorButton = event.target.closest("[data-color][data-color-kind]");
    if (colorButton) {
      const kind = colorButton.dataset.colorKind === "secondary" ? "secondary" : "primary";
      if (itemNameSuggestionState?.enabled) itemNameSuggestionState.explicit[kind] = true;
      if (colorButton.dataset.color === CUSTOM_COLOR_VALUE) {
        const control = $(`#item${capitalize(kind)}Color`);
        control.value = CUSTOM_COLOR_VALUE;
        updateColorControl(kind, true);
      } else {
        const selected = normalizeTag(colorControlValue(kind)) === normalizeTag(colorButton.dataset.color);
        setColorControl(kind, selected && kind === "primary" ? "" : colorButton.dataset.color);
      }
      handleItemFormMutation();
      return;
    }

    const presetButton = event.target.closest("[data-occasion-preset]");
    if (presetButton) {
      applyOccasionPreset(presetButton.dataset.occasionPreset);
      if (typeof presetButton.focus === "function") presetButton.focus({ preventScroll: true });
      return;
    }

  }

  function applyTemplate(templateId, options = {}) {
    const template = SmartCloset.SUBTYPE_TEMPLATES[templateId];
    if (!template) return;
    $("#itemCategory").value = template.category;
    renderSubtypeOptions(templateId);
    $("#itemFormality").value = template.formality;
    $("#itemPattern").value = template.pattern;
    $("#itemSleeveLength").value = template.sleeveLength;
    $("#itemBottomLength").value = template.bottomLength;
    $("#itemWarmth").value = template.warmth;
    $("#itemRainPolicy").value = template.rainPolicy;
    $("#itemRainProtection").value = template.rainProtection;
    $("#itemWindProtection").value = template.windProtection;
    $$("input[name='itemLayerRole']").forEach((input) => {
      input.checked = (template.layerRoles || []).includes(input.value);
    });
    if (template.category === "bottom") {
      const beltInput = $(`input[name='itemBeltMode'][value='${template.beltMode || "optional"}']`);
      if (beltInput) beltInput.checked = true;
    }
    applyOccasions(template.occasions || []);
    renderBeltModeControl();
    renderLayerControls();
    updateSecondaryColorAvailability();
    refreshPairRelationshipOptions();
    if (options.presetInteraction) {
      activePresetId = templateId;
      activePresetBaseline = presetControlledSnapshot();
      renderPresetState();
      showToast(`${SmartCloset.titleCase(templateId)} preset applied.`);
    }
    updateOccasionPresetState();
    updateEditorDirtyState();
    if (itemValidationAttempted) renderValidationIssues(validateItemIssues(collectItemFromForm()), { focusFirst: false });
  }

  function presetControlledSnapshot() {
    return JSON.stringify({
      category: $("#itemCategory").value,
      subtype: $("#itemSubtype").value,
      pattern: $("#itemPattern").value,
      formality: $("#itemFormality").value,
      sleeveLength: $("#itemSleeveLength").value,
      bottomLength: $("#itemBottomLength").value,
      warmth: $("#itemWarmth").value,
      rainPolicy: $("#itemRainPolicy").value,
      rainProtection: $("#itemRainProtection").value,
      windProtection: $("#itemWindProtection").value,
      beltMode: $("input[name='itemBeltMode']:checked")?.value || "",
      layerRoles: $$("input[name='itemLayerRole']:checked").map((input) => input.value).sort(),
      occasions: $$("input[name='itemOccasion']:checked").map((input) => input.value).sort()
    });
  }

  function clearActivePreset() {
    activePresetId = "";
    activePresetBaseline = null;
    renderPresetState();
  }

  function updatePresetCustomizationState() {
    if (!activePresetId || !activePresetBaseline) return;
    renderPresetState();
  }

  function renderPresetState() {
    const customized = Boolean(activePresetId && activePresetBaseline && presetControlledSnapshot() !== activePresetBaseline);
    $$('[data-template-id]').forEach((button) => {
      const selected = button.dataset.templateId === activePresetId;
      button.classList.toggle("is-selected", selected);
      button.classList.toggle("is-customized", selected && customized);
      button.setAttribute("aria-pressed", selected ? "true" : "false");
    });
    const status = $("#presetStatus");
    if (!status) return;
    status.hidden = !activePresetId;
    status.textContent = activePresetId
      ? `${customized ? "Customized from" : "Applied"} ${SmartCloset.titleCase(activePresetId)} preset.`
      : "";
  }

  function similarItem(source) {
    const now = new Date().toISOString();
    const similar = SmartCloset.createItem({
      name: "",
      category: source.category,
      subtype: source.subtype,
      primaryColor: source.primaryColor,
      secondaryColor: source.secondaryColor,
      pattern: source.pattern,
      sleeveLength: source.sleeveLength,
      bottomLength: source.bottomLength,
      formality: source.formality,
      occasions: [...source.occasions],
      warmth: source.warmth,
      rainPolicy: source.rainPolicy,
      layerRoles: [...source.layerRoles],
      rainProtection: source.rainProtection,
      windProtection: source.windProtection,
      preference: source.preference,
      labels: [...source.labels],
      beltMode: source.beltMode,
      status: "available",
      lastWorn: null,
      imageUrl: "",
      notes: "",
      legacyFallback: false,
      legacyMatching: {},
      review: { status: "reviewed", reasons: [], reviewedAt: now },
      createdAt: now,
      updatedAt: now
    }, { now });
    return { ...similar, name: "", notes: "", imageUrl: "", status: "available", lastWorn: null };
  }

  function renderPairRelationshipOptions(itemId, clearSelections = false, selectionOverride = null) {
    const relationships = itemId && !clearSelections
      ? appState.pairRelationships.filter((record) => record.itemIds.includes(itemId))
      : [];
    const selectedFor = (type) => new Set(selectionOverride?.[type] || relationships
      .filter((record) => record.type === type)
      .flatMap((record) => record.itemIds)
      .filter((id) => id !== itemId));

    ["prefer", "never"].forEach((type) => {
      const selected = selectedFor(type);
      const optionItems = [...selected].map(findItem).filter(Boolean).sort(sortItems);
      $(`#${type}ItemsSelect`).innerHTML = optionItems.map((item) => {
        return `<option value="${escapeAttribute(item.id)}" ${selected.has(item.id) ? "selected" : ""}>${escapeHtml(item.name)}</option>`;
      }).join("");
      $(`#${type}ItemsGroup`).innerHTML = `<option value="">Open to load compatible garments</option>`;
      $(`#${type}ItemsChoices`).innerHTML = "";
      $(`#${type}ItemsLegacy`).innerHTML = "";
      $(`#${type}ItemsLegacy`).hidden = true;
      relationshipRendered[type] = false;
      updateRelationshipCount(type);
    });
  }

  function handleRelationshipDisclosureToggle(type) {
    if ($(`#${type}Details`).open && !relationshipRendered[type]) renderRelationshipDisclosure(type);
  }

  function renderRelationshipDisclosure(type) {
    const candidates = relationshipCandidates();
    const priorGroup = $(`#${type}ItemsGroup`).value;
    const groups = CATEGORY_ORDER.map((category) => ({
      category,
      items: candidates.filter((item) => item.category === category)
    })).filter((group) => group.items.length);
    $(`#${type}ItemsGroup`).innerHTML = groups.length
      ? groups.map((group) => `<option value="${group.category}">${escapeHtml(CATEGORIES[group.category])} (${group.items.length})</option>`).join("")
      : `<option value="">No compatible groups</option>`;
    if (groups.some((group) => group.category === priorGroup)) $(`#${type}ItemsGroup`).value = priorGroup;
    renderRelationshipChoiceGroup(type, candidates);
    renderLegacyRelationshipChoices(type, editingItemId, candidates);
    relationshipRendered[type] = true;
  }

  function relationshipCandidates(itemId = editingItemId) {
    const draft = {
      ...(itemId ? findItem(itemId) : emptyItem()),
      id: itemId || "__draft_item__",
      category: $("#itemCategory").value || "top",
      layerRoles: $$("input[name='itemLayerRole']:checked").map((input) => input.value)
    };
    return appState.wardrobe
      .filter((item) => item.id !== itemId && SmartCloset.canWearTogether(draft, item))
      .sort(sortItems);
  }

  function renderRelationshipChoiceGroup(type, providedCandidates = null) {
    if (!$(`#${type}Details`).open) return;
    const group = $(`#${type}ItemsGroup`).value;
    const selected = new Set(selectedOptions($(`#${type}ItemsSelect`)));
    const items = (providedCandidates || relationshipCandidates()).filter((item) => item.category === group);
    $(`#${type}ItemsChoices`).innerHTML = items.length ? items.map((item) => `
      <label class="relationship-choice">
        <input type="checkbox" data-relationship-type="${type}" data-relationship-item-id="${escapeAttribute(item.id)}" ${selected.has(item.id) ? "checked" : ""}>
        <span>${escapeHtml(item.name)}${isAvailable(item) ? "" : ` (${escapeHtml(SmartCloset.titleCase(item.status))})`}</span>
      </label>
    `).join("") : `<p class="small-meta">No compatible garments in this group.</p>`;
  }

  function renderLegacyRelationshipChoices(type, itemId = editingItemId, providedCandidates = null) {
    const selected = new Set(selectedOptions($(`#${type}ItemsSelect`)));
    const compatibleIds = new Set((providedCandidates || relationshipCandidates(itemId)).map((item) => item.id));
    const incompatible = [...selected].map(findItem).filter((item) => item && !compatibleIds.has(item.id));
    const container = $(`#${type}ItemsLegacy`);
    container.hidden = !incompatible.length;
    container.innerHTML = incompatible.length ? `
      <strong>Stored exceptions (not used for matching)</strong>
      ${incompatible.map((item) => `
        <label class="relationship-choice">
          <input type="checkbox" data-relationship-type="${type}" data-relationship-item-id="${escapeAttribute(item.id)}" checked>
          <span>${escapeHtml(item.name)} — incompatible wearable slot; clear to remove</span>
        </label>
      `).join("")}
    ` : "";
  }

  function handleRelationshipChoice(event) {
    const input = event.target.closest("[data-relationship-type][data-relationship-item-id]");
    if (!input) return;
    const type = input.dataset.relationshipType;
    const otherType = type === "prefer" ? "never" : "prefer";
    setRelationshipSelection(type, input.dataset.relationshipItemId, input.checked);
    if (input.checked) setRelationshipSelection(otherType, input.dataset.relationshipItemId, false);
    renderRelationshipChoiceGroup(type);
    renderRelationshipChoiceGroup(otherType);
    renderLegacyRelationshipChoices(type);
    renderLegacyRelationshipChoices(otherType);
    updateRelationshipCount(type);
    updateRelationshipCount(otherType);
    updateEditorDirtyState();
  }

  function setRelationshipSelection(type, itemId, selected) {
    const select = $(`#${type}ItemsSelect`);
    let option = Array.from(select.options || []).find((entry) => entry.value === itemId);
    if (!option && selected) {
      option = document.createElement("option");
      option.value = itemId;
      option.textContent = findItem(itemId)?.name || itemId;
      option.selected = true;
      if (typeof select.appendChild === "function") select.appendChild(option);
    }
    if (option) option.selected = selected;
    if (option && !selected && typeof option.remove === "function") option.remove();
  }

  function updateRelationshipCount(type) {
    const count = selectedOptions($(`#${type}ItemsSelect`)).length;
    $(`#${type}ItemsCount`).textContent = `${count} selected`;
  }

  function refreshPairRelationshipOptions() {
    renderPairRelationshipOptions(editingItemId, false, {
      prefer: selectedOptions($("#preferItemsSelect")),
      never: selectedOptions($("#neverItemsSelect"))
    });
    ["prefer", "never"].forEach((type) => {
      if ($(`#${type}Details`).open) renderRelationshipDisclosure(type);
    });
  }

  function syncPairRelationships(state, itemId, preferredIds, neverIds, now) {
    const desired = new Map();
    unique(preferredIds).forEach((otherId) => desired.set(SmartCloset.canonicalPair(itemId, otherId).join("|"), "prefer"));
    unique(neverIds).forEach((otherId) => desired.set(SmartCloset.canonicalPair(itemId, otherId).join("|"), "never"));
    const existingForItem = state.pairRelationships.filter((record) => record.itemIds.includes(itemId));
    const untouched = state.pairRelationships.filter((record) => !record.itemIds.includes(itemId));
    const updated = [];
    desired.forEach((type, pairKey) => {
      if (!pairKey.includes("|")) return;
      const existing = existingForItem.find((record) => record.itemIds.join("|") === pairKey && record.type === type);
      updated.push(existing || { id: uid("pair"), type, itemIds: pairKey.split("|"), createdAt: now, updatedAt: now });
    });
    state.pairRelationships = [...untouched, ...updated];
  }

  function renderBeltModeControl() {
    const isBottom = $("#itemCategory").value === "bottom";
    $("#beltModeFieldset").hidden = !isBottom;
    if (isBottom && !$("input[name='itemBeltMode']:checked")) {
      const optional = $("input[name='itemBeltMode'][value='optional']");
      if (optional) optional.checked = true;
    }
  }

  function renderLayerControls() {
    const applicable = ["top", "layer"].includes($("#itemCategory").value);
    $("#layerRoleFieldset").hidden = !applicable;
    $("#itemRainProtection").disabled = !applicable;
    $("#itemWindProtection").disabled = !applicable;
    if (!applicable) {
      $$("input[name='itemLayerRole']").forEach((input) => { input.checked = false; });
      $("#itemRainProtection").value = "none";
      $("#itemWindProtection").value = "none";
    }
  }

  function applyOccasionPreset(preset) {
    const selected = new Set(OCCASION_PRESETS[preset] || []);
    $$("input[name='itemOccasion']").forEach((input) => {
      input.checked = selected.has(input.value);
    });
    updateOccasionPresetState();
    handleItemFormMutation();
  }

  function applyOccasions(occasions) {
    const selected = new Set(occasions);
    $$("input[name='itemOccasion']").forEach((input) => {
      input.checked = selected.has(input.value);
    });
  }

  function updateOccasionPresetState() {
    const selected = $$("input[name='itemOccasion']:checked").map((input) => input.value).sort();
    $$('[data-occasion-preset]').forEach((button) => {
      const expected = [...(OCCASION_PRESETS[button.dataset.occasionPreset] || [])].sort();
      const matches = selected.length === expected.length && selected.every((value, index) => value === expected[index]);
      button.classList.toggle("is-selected", matches);
      button.setAttribute("aria-pressed", matches ? "true" : "false");
    });
  }

  function renderColorOptions() {
    const canonicalOptions = COLOR_OPTIONS.map((color) => {
      const value = SmartCloset.titleCase(color);
      return `<option value="${escapeAttribute(value)}">${escapeHtml(value)}</option>`;
    }).join("");
    $("#itemPrimaryColor").innerHTML = `<option value="">Choose a color</option>${canonicalOptions}<option value="${CUSTOM_COLOR_VALUE}">Custom color…</option>`;
    $("#itemSecondaryColor").innerHTML = `<option value="">No secondary color</option>${canonicalOptions}<option value="${CUSTOM_COLOR_VALUE}">Custom color…</option>`;
  }

  function renderColorChoiceButtons(kind) {
    const container = $(`#${kind}ColorChips`);
    if (!container) return;
    const choices = COLOR_OPTIONS.map((color) => {
      const label = SmartCloset.titleCase(color);
      const token = COLOR_SWATCH_TOKENS[normalizeTag(color)] || "multicolor";
      return `<button class="mini-button selection-button color-choice" type="button" data-color-kind="${kind}" data-color="${escapeAttribute(label)}" aria-label="${escapeAttribute(`${label} ${kind} color`)}" aria-pressed="false"><span class="selection-indicator" aria-hidden="true">&#10003;</span><span class="color-swatch color-swatch-${escapeAttribute(token)}" aria-hidden="true"></span><span>${escapeHtml(label)}</span></button>`;
    });
    if (kind === "secondary") {
      choices.unshift(`<button class="mini-button selection-button color-choice color-choice-none" type="button" data-color-kind="secondary" data-color="" aria-label="No secondary color" aria-pressed="true"><span class="selection-indicator" aria-hidden="true">&#10003;</span><span class="color-swatch color-swatch-none" aria-hidden="true"></span><span>None</span></button>`);
    }
    choices.push(`<button class="mini-button selection-button color-choice color-choice-custom" type="button" data-color-kind="${kind}" data-color="${CUSTOM_COLOR_VALUE}" aria-label="Custom ${kind} color" aria-pressed="false"><span class="selection-indicator" aria-hidden="true">&#10003;</span><span class="color-swatch color-swatch-custom" aria-hidden="true"></span><span>Custom…</span></button>`);
    container.innerHTML = choices.join("");
  }

  function setColorControl(kind, value) {
    const select = $(`#item${capitalize(kind)}Color`);
    const custom = $(`#item${capitalize(kind)}ColorCustom`);
    const exact = String(value || "");
    const canonical = COLOR_OPTIONS.find((color) => normalizeTag(color) === normalizeTag(exact));
    if (!exact) {
      select.value = "";
      custom.value = "";
    } else if (canonical) {
      select.value = SmartCloset.titleCase(canonical);
      custom.value = "";
    } else {
      select.value = CUSTOM_COLOR_VALUE;
      custom.value = exact;
    }
    updateColorControl(kind, false);
  }

  function updateColorControl(kind, focusCustom = false) {
    const select = $(`#item${capitalize(kind)}Color`);
    const custom = $(`#item${capitalize(kind)}ColorCustom`);
    custom.hidden = select.value !== CUSTOM_COLOR_VALUE;
    custom.disabled = custom.hidden || (kind === "secondary" && $("#itemPattern").value === "solid");
    if (focusCustom && !custom.hidden && typeof custom.focus === "function") custom.focus();
    updateSelectedColorChips();
  }

  function colorControlValue(kind) {
    const select = $(`#item${capitalize(kind)}Color`);
    if (select.value === CUSTOM_COLOR_VALUE) return $(`#item${capitalize(kind)}ColorCustom`).value.trim();
    return select.value.trim();
  }

  function validColorValue(value, kind) {
    const text = String(value || "").trim();
    if (text && text === itemEditorOriginalColors[kind]) return true;
    return Boolean(text && text.length <= 40 && /^[\p{L}\p{N}][\p{L}\p{N}\s/&'().-]*$/u.test(text));
  }

  function updateSecondaryColorAvailability() {
    const solid = $("#itemPattern").value === "solid";
    $("#itemSecondaryColor").disabled = solid;
    $("#secondaryColorField").classList.toggle("is-disabled", solid);
    $("#secondaryColorHint").hidden = !solid;
    $("#secondaryColorChips").hidden = solid;
    $$("[data-color-kind='secondary']").forEach((button) => { button.disabled = solid; });
    updateColorControl("secondary");
  }

  function clearValidationErrors() {
    const error = $("#formError");
    error.hidden = true;
    error.textContent = "";
    error.innerHTML = "";
    $$(".field-error").forEach((message) => message.remove?.());
    $$("[aria-invalid='true']").forEach((target) => {
      target.removeAttribute("aria-invalid");
      target.removeAttribute("aria-describedby");
    });
    $$(".has-error").forEach((container) => container.classList.remove("has-error"));
  }

  function renderValidationIssues(issues, options = {}) {
    clearValidationErrors();
    if (!issues.length) return;
    const error = $("#formError");
    const summaryText = `Fix ${issues.length} ${issues.length === 1 ? "problem" : "problems"} before saving: ${issues.map((issue) => issue.summary).join("; ")}.`;
    error.textContent = summaryText;
    error.innerHTML = `
      <strong>Fix ${issues.length} ${issues.length === 1 ? "problem" : "problems"} before saving.</strong>
      <ul>${issues.map((issue) => `<li><a href="${escapeAttribute(issue.selector)}">${escapeHtml(issue.summary)}</a></li>`).join("")}</ul>`;
    error.hidden = false;

    issues.forEach((issue) => {
      const target = $(issue.selector);
      if (!target) return;
      const container = (issue.containerSelector && $(issue.containerSelector))
        || target.closest?.(".field, .fieldset, details, .editor-section")
        || target;
      const messageId = `item-error-${issue.id}`;
      const inline = document.createElement("p");
      inline.id = messageId;
      inline.className = "field-error";
      inline.textContent = issue.message;
      inline.setAttribute?.("role", "status");
      container.classList?.add("has-error");
      target.setAttribute?.("aria-invalid", "true");
      target.setAttribute?.("aria-describedby", messageId);
      if (issue.id === "primary-color") {
        $("#primaryColorChips")?.setAttribute?.("aria-invalid", "true");
        $("#primaryColorChips")?.setAttribute?.("aria-describedby", messageId);
      }
      container.appendChild?.(inline);
      (issue.disclosureSelectors || []).forEach((selector) => {
        const disclosure = $(selector);
        if (disclosure) disclosure.open = true;
      });
      openValidationAncestors(target);
    });

    if (options.focusFirst === false) return;
    const firstIssue = issues[0];
    const first = firstIssue.id === "primary-color"
      ? ($("#primaryColorChips") || $(firstIssue.selector) || error)
      : ($(firstIssue.selector) || error);
    const reveal = () => {
      first.scrollIntoView?.({ behavior: "smooth", block: "center" });
      first.focus?.({ preventScroll: true });
    };
    if (typeof window.requestAnimationFrame === "function") window.requestAnimationFrame(reveal);
    else reveal();
  }

  function openValidationAncestors(field) {
    let details = field.closest?.("details") || null;
    while (details) {
      details.open = true;
      details = details.parentElement?.closest?.("details") || null;
    }
  }

  function showEditorPersistenceError(message) {
    clearValidationErrors();
    const error = $("#formError");
    error.textContent = message;
    error.hidden = false;
    error.scrollIntoView?.({ behavior: "smooth", block: "center" });
    error.focus?.({ preventScroll: true });
  }

  function showItemFormError(issue) {
    renderValidationIssues([{
      id: "legacy",
      summary: issue.message,
      message: issue.message,
      selector: issue.selector || "#formError"
    }]);
  }

  function resetItemEditorScroll() {
    resetDialogScroll($("#itemDialog"));
  }

  function itemEditorSnapshot() {
    return JSON.stringify({
      item: collectItemFromForm(),
      prefer: selectedOptions($("#preferItemsSelect")).sort(),
      never: selectedOptions($("#neverItemsSelect")).sort()
    });
  }

  function updateSelectedColorChips() {
    $$("[data-color][data-color-kind]").forEach((button) => {
      const kind = button.dataset.colorKind === "secondary" ? "secondary" : "primary";
      const control = $(`#item${capitalize(kind)}Color`);
      const selected = control.value === CUSTOM_COLOR_VALUE ? CUSTOM_COLOR_VALUE : normalizeTag(colorControlValue(kind));
      const candidate = button.dataset.color === CUSTOM_COLOR_VALUE ? CUSTOM_COLOR_VALUE : normalizeTag(button.dataset.color);
      const pressed = candidate === selected;
      button.classList.toggle("is-selected", pressed);
      button.setAttribute("aria-pressed", pressed ? "true" : "false");
    });
  }

  function selectedOptions(select) {
    return Array.from(select.selectedOptions || []).map((option) => option.value).filter(Boolean);
  }

  function generateWithItem(itemId) {
    const item = findItem(itemId);
    if (!item) return;
    setActiveScreen("generate");
    $("#occasionSelect").value = item.occasions[0] || "casual";
    const group = buildAroundGroupForItem(item);
    renderBuildAroundOptions({ categoryId: group?.id || "other", selectedItemId: item.id });
    generateAndRender({ mode: "generate" });
  }

  // The sheet for one piece: keep it, wash it, leave it out, or change it.
  function openSwapDialog(itemId, invoker = document.activeElement) {
    if (!currentOutfit || currentOutfit.error || resultState !== "outfit") return;
    const item = currentOutfit.items.find((entry) => entry.id === itemId);
    if (!item) return;
    const report = swapChoiceReport(item);
    const locked = currentOutfit.buildAroundId === itemId;
    swapTargetItemId = itemId;
    swapInvoker = invoker;
    const worn = daysSince(lastItemWornDate(item));
    const when = worn === null ? "Not worn yet" : (worn === 0 ? "Worn today" : (worn === 1 ? "Worn yesterday" : `Worn ${worn < 14 ? `${worn} days` : `${Math.round(worn / 7)} weeks`} ago`));
    $("#swapDialogTitle").textContent = item.name;
    $("#swapSummary").textContent = when;
    $("#swapArt").innerHTML = Art.piece(item);
    $("#pieceActions").innerHTML = [
      ["lock", locked ? "Let it change" : "Keep this"],
      ["wash", "In the wash"],
      ...(removablePiece(item, currentOutfit) ? [["remove", "Leave it out"]] : []),
      ["edit", "Edit"]
    ].map(([action, label]) => `<button class="piece-action" type="button" data-piece-action="${action}">${PIECE_ICONS[action]}<span>${label}</span></button>`).join("");
    $("#swapHeading").textContent = report.eligible.length ? "Wear instead" : "Nothing else fits here today";
    $("#swapChoices").innerHTML = report.eligible.map((choice) => {
      const replacement = choice.items.find((entry) => entry.id === choice.replacementId);
      return `<button class="swap-choice" type="button" data-replacement-id="${escapeAttribute(choice.replacementId)}">${renderGarmentTile(replacement)}<span>${escapeHtml(replacement.name)}</span></button>`;
    }).join("");
    openDialog($("#swapDialog"));
    resetDialogScroll($("#swapDialog"));
    $("#swapDialogTitle").focus?.({ preventScroll: true });
  }

  function handlePieceAction(event) {
    const action = event.target.closest("[data-piece-action]")?.dataset.pieceAction;
    const itemId = swapTargetItemId;
    if (!action || !itemId) return;
    if (action === "lock") toggleLock(itemId);
    else if (action === "wash") sendToWash(itemId);
    else if (action === "remove") { closeSwapDialog({ restoreFocus: false }); removePiece(itemId); }
    else { closeSwapDialog({ restoreFocus: false }); openItemDialog(itemId); }
  }

  function validSwapChoices(currentItem) {
    return swapChoiceReport(currentItem).eligible;
  }

  function swapChoiceReport(currentItem) {
    const request = stylistRequest(currentOutfit.occasion, currentOutfit.buildAroundId === currentItem.id ? "" : currentOutfit.buildAroundId);
    const eligible = Stylist.alternatives(request, currentOutfit, currentItem.id).map((choice) => {
      // A belt you took off stays off, unless the new bottoms need one.
      const bottom = choice.items.find((item) => item.category === "bottom");
      if (currentOutfit.optionalBeltRemoved && bottom?.beltMode === "optional") return { ...choice, items: choice.items.filter((item) => item.category !== "belt"), beltId: "" };
      return choice;
    });
    return { eligible };
  }

  function handleSwapChoice(event) {
    const button = event.target.closest("[data-replacement-id]");
    if (!button || !swapTargetItemId) return;
    const currentItem = currentOutfit?.items.find((item) => item.id === swapTargetItemId);
    const choice = currentItem
      ? validSwapChoices(currentItem).find((candidate) => candidate.replacementId === button.dataset.replacementId)
      : null;
    if (!choice) {
      closeSwapDialog({ restoreFocus: true });
      showToast("That swap is no longer available.");
      return;
    }
    applySwapChoice(swapTargetItemId, choice);
  }

  function applySwapChoice(previousItemId, choice) {
    const previous = currentOutfit;
    const seen = validSwapChoices(previous.items.find((item) => item.id === previousItemId));
    const listed = seen.slice(0, 12);
    if (!listed.some((entry) => entry.replacementId === choice.replacementId)) listed[listed.length - 1] = choice;
    const offered = listed.map((entry) => entry.replacementId);
    const offeredScores = listed.map((entry) => standardScore(entry.items, previous.occasion));
    const unlocked = previous.buildAroundId === previousItemId;
    const lockedId = unlocked ? choice.replacementId : previous.buildAroundId;
    const next = dressUp({ ...choice, notices: noticesFor(stylistRequest(previous.occasion, lockedId), choice.items) }, previous.occasion, lockedId);
    Object.assign(next, {
      changeNote: describeDependentChanges(previous.items, choice.items), automaticLayerRemoved: previous.automaticLayerRemoved,
      optionalBeltRemoved: previous.optionalBeltRemoved && !choice.items.some((item) => item.category === "belt")
    });
    if (unlocked) renderBuildAroundOptions({ selectedItemId: choice.replacementId });
    todayState().touched = true;
    Signals.record(signals, { type: "swap", out: previousItemId, in: choice.replacementId, offered, offeredScores, ...signalFor(next) });
    closeSwapDialog({ restoreFocus: false });
    showOutfit(next, { direction: "swap", previous, record: false });
    rerollSession.seen.add(next.signature);
    trail = trail.slice(0, trailAt);
    trail.push(next);
    trailAt = trail.length - 1;
    const row = $$("[data-result-item-id]").find((entry) => entry.dataset.resultItemId === choice.replacementId);
    (row?.querySelector?.("[data-result-action='swap']") || $("#outfitResult"))?.focus?.({ preventScroll: true });
    showToast(`Swapped to ${next.items.find((item) => item.id === choice.replacementId)?.name || "that piece"}.`);
  }

  function closeSwapDialog(options = {}) {
    const restoreTarget = swapInvoker;
    closeDialog($("#swapDialog"));
    swapTargetItemId = null;
    swapInvoker = null;
    if (options.restoreFocus) restoreTarget?.focus?.({ preventScroll: true });
  }

  function addSimilarFromDialog() {
    if (!editingItemId) return;
    const sourceId = editingItemId;
    requestEditorExit("add-similar", {
      continuation: () => openItemDialog(sourceId, { addSimilar: true })
    });
  }

  function permanentlyDeleteFromDialog() {
    if (!editingItemId) return;
    const item = findItem(editingItemId);
    if (!item) return;
    const confirmed = window.confirm(`Permanently delete "${item.name}"? Outfit history keeps saved snapshots.`);
    if (!confirmed) return;

    const saved = commitCloset(() => {
      appState.wardrobe = appState.wardrobe.filter((existing) => existing.id !== editingItemId);
      appState.pairRelationships = appState.pairRelationships.filter((record) => !record.itemIds.includes(editingItemId));
    });
    if (!saved) return;
    invalidateGenerationState();
    closeItemDialog({ force: true });
    renderAll();
    showToast("Item permanently deleted.");
  }

  // ------------------------------------------------------------------ Today ---

  // Today's suggestion is a suggestion. It lives in the picker's own record,
  // never in outfit history, until you press "Wear it".
  function todayState() {
    const date = dateOnly(new Date());
    if (signals.today?.date !== date) {
      signals.today = { date, occasion: usualOccasion(), status: "ready", logId: "", touched: false, lockedId: "", warmthShift: 0, formalityShift: 0, items: [], seen: [] };
    }
    return signals.today;
  }

  function saveSignals() {
    return Signals.save(localStorage, signals);
  }

  // The occasion you usually log on this weekday, or your default.
  function usualOccasion() {
    const fallback = validOccasion(appState.settings.defaultOccasion);
    const weekday = new Date().getDay();
    const since = Date.now() - 70 * 86400000;
    const recent = appState.history.filter((entry) => {
      const time = Date.parse(entry.date);
      return time > since && new Date(`${dateOnly(entry.date)}T12:00:00`).getDay() === weekday;
    }).map((entry) => entry.occasion);
    if (recent.length < 4) return fallback;
    const counts = recent.reduce((map, id) => map.set(id, (map.get(id) || 0) + 1), new Map());
    const [best, count] = [...counts].sort((a, b) => b[1] - a[1])[0];
    return count / recent.length >= 0.7 && OCCASION_ORDER.includes(best) ? best : fallback;
  }

  // An installed app can sleep for days and wake on yesterday's screen.
  function startNewDay() {
    if (!signals.today || signals.today.date === dateOnly(new Date())) return false;
    currentOutfit = null;
    resultState = "empty";
    logInProgress = false;
    washMode = false;
    trail = [];
    trailAt = -1;
    rerollSession = createRerollSession();
    contextSession = createContextSession();
    $("#buildAroundCategorySelect").value = "";
    renderBuildAroundOptions({ selectedItemId: "", categoryId: "" });
    if ($("#screen-generate").classList.contains("is-active")) $("#screenEyebrow").textContent = todayLabel();
    renderAll();
    return true;
  }

  function currentDay() {
    return ContextEngine.deriveDay({ context: currentEffectiveContext(), cachedWeather: appState.settings.weather.cached, now: weatherNow() });
  }

  function stylistRequest(occasionId, buildAroundId = "") {
    const today = todayState();
    const legacy = appState.wardrobe.some((item) => item.legacyFallback);
    return {
      wardrobe: appState.wardrobe, history: appState.history, pairRelationships: appState.pairRelationships, bannedCombos: appState.bannedCombos,
      occasion: occasionId, lockedId: buildAroundId, day: currentDay(), now: Date.now(),
      warmthShift: today.warmthShift + (signals.warmth?.shift || 0), formalityShift: today.formalityShift,
      quiet: Signals.quietOutfits(signals, Date.now(), (id) => ["top", "layer", "bottom", "shoes"].includes(findItem(id)?.category)),
      taste: signals.taste?.active ? { weights: signals.taste.weights } : null,
      legacyPair: legacy ? (a, b) => SmartCloset.legacyPair(a, b).score : null,
      legacyBlocked: legacy ? (a, b) => SmartCloset.legacyPair(a, b).blocked : null
    };
  }

  // Have an outfit on screen as soon as the app opens. Uses the saved forecast,
  // so it needs no network and no tap.
  function prepareToday() {
    if (currentOutfit || resultState !== "empty" || !appState.setup?.completed || loadIssue) return;
    const today = todayState();
    if (today.status === "worn") {
      const record = appState.history.find((entry) => entry.id === today.logId);
      const items = record ? record.itemIds.map((id) => snapshotOrItem(record, id)).filter((item) => item.category) : [];
      if (items.length) {
        currentOutfit = dressUp({ ...slotsOf(items), items }, record.occasion, "");
        resultState = "logged";
        renderResult();
        return;
      }
      today.status = "ready";
      today.logId = "";
    }
    // If the log was saved but the picker's record was not, do not offer to
    // log the same outfit twice.
    const unnoticed = today.items.length ? appState.history.find((entry) => entry.source === "generated" && dateOnly(entry.date) === today.date && comboKey(entry.itemIds) === comboKey(today.items)) : null;
    if (unnoticed) {
      Object.assign(today, { status: "worn", logId: unnoticed.id });
      prepareToday();
      return;
    }
    if ([...$("#occasionSelect").options].some((option) => option.value === today.occasion)) $("#occasionSelect").value = today.occasion;
    const saved = today.items.map(findItem);
    const request = stylistRequest(today.occasion, today.lockedId);
    const restored = saved.length && saved.every((item) => item && isAvailable(item)) ? Stylist.evaluate(request, saved, "") : null;
    if (restored) {
      restored.notices = noticesFor(request, saved);
      if (today.lockedId) renderBuildAroundOptions({ selectedItemId: today.lockedId });
      showOutfit(dressUp(restored, today.occasion, today.lockedId), { silent: true });
      // It may have turned wet or cold while the app was closed.
      if (!today.touched && restored.notices.some((notice) => notice.chosen)) refreshReadyOutfit("");
      return;
    }
    // A piece is gone. What you already passed today still counts.
    performGenerationAndRender({ mode: "generate", silent: true, keepShifts: true, again: true });
    if (currentOutfit?.code !== "missing") return;
    // Nothing to wear for the usual occasion. Open on one that works.
    const ready = OCCASION_ORDER.find((id) => Stylist.pick(stylistRequest(id)).outfits.length);
    if (!ready) return;
    $("#occasionSelect").value = ready;
    performGenerationAndRender({ mode: "generate", silent: true });
  }

  // Why a piece that does not suit the day is on screen: either that slot has
  // nothing better, or you chose it yourself. Worked out from the outfit, so
  // the reason survives swaps, restarts and new weather.
  function noticesFor(request, items) {
    const rule = Stylist.rules(request.day, request.occasion);
    const wrong = items.map((item) => ({ item, code: Stylist.unfit(item, rule) })).filter((entry) => entry.code);
    if (!wrong.length) return [];
    const forced = Stylist.pick({ ...request, lockedId: "" }).notices.map((notice) => notice.slot);
    return wrong.map(({ item, code }) => ({ code, slot: item.category, name: item.name, ...(forced.includes(item.category) ? {} : { chosen: item.name }) }));
  }

  // New weather can make the waiting outfit wrong. Replace it only if you have
  // not touched it, and only when the new one is clearly better.
  function refreshReadyOutfit(note = "Updated for the latest forecast.") {
    const today = todayState();
    if (resultState !== "outfit" || !currentOutfit || currentOutfit.error) { renderResult(); return; }
    const request = stylistRequest(currentOutfit.occasion, currentOutfit.buildAroundId || "");
    if (today.touched) {
      // Your choice stays. The reasons beside it catch up with the weather.
      const { day, context, contextAssessment, warmthShift } = dressUp(currentOutfit, currentOutfit.occasion, currentOutfit.buildAroundId || "");
      Object.assign(currentOutfit, { day, context, contextAssessment, warmthShift, notices: noticesFor(request, currentOutfit.items) });
      renderResult();
      return;
    }
    const now = Stylist.evaluate(request, currentOutfit.items, "");
    const { outfits: [best], notices } = Stylist.pick(request);
    // A piece with no better option stays; its notice explains why.
    const excused = new Set(notices.map((notice) => notice.slot));
    const unfit = currentOutfit.items.some((item) => Stylist.unfit(item, Stylist.rules(request.day, request.occasion)) && !excused.has(item.category));
    if (best && (!now || unfit || best.score - now.score > 10)) {
      rerollSession = createRerollSession();
      showOutfit(dressUp({ ...best, notices: noticesFor(request, best.items) }, currentOutfit.occasion, currentOutfit.buildAroundId || ""), { note });
    } else if (now) {
      currentOutfit = dressUp({ ...now, notices: noticesFor(request, now.items) }, currentOutfit.occasion, currentOutfit.buildAroundId || "");
      renderResult();
    }
  }

  function slotsOf(items) {
    const slots = Stylist.assign(items) || {};
    return {
      topId: slots.top?.id || "", midId: slots.mid?.id || "", shellId: slots.shell?.id || "",
      beltId: items.find((item) => item.category === "belt")?.id || "", signature: Stylist.signatureOf(items), coreSignature: Stylist.signatureOf(items),
      clo: 0, baseClo: 0, formality: 0, missing: []
    };
  }

  // Add what the screen and the log need to know to a picked outfit.
  function dressUp(outfit, occasionId, buildAroundId) {
    const day = currentDay();
    const context = loggableContext(day);
    const layerId = [outfit.shellId, outfit.midId].find((id) => id && id !== buildAroundId) || "";
    const warmthShift = todayState().warmthShift + (signals.warmth?.shift || 0);
    const need = day && Number.isFinite(day.coldC) ? Stylist.needOf(Stylist.rules(day, occasionId), warmthShift).cold : null;
    return {
      ...outfit, occasion: occasionId, buildAroundId: buildAroundId || "", context, day, warmthShift,
      automaticLayerId: layerId, automaticLayerSuggested: Boolean(layerId), automaticLayerRemoved: false, optionalBeltRemoved: false,
      contextAssessment: { clo: outfit.clo, need, shortfall: need === null ? 0 : Math.max(0, Math.round((need - outfit.clo) * 100) / 100), sufficient: need === null || need - outfit.clo <= 0.25 },
      sockMessage: (outfit.missing || []).includes("socks") ? "No compatible socks are available for these shoes." : "", changeNote: "", notices: outfit.notices || []
    };
  }

  // History records the weather in effect. When only the forecast is usable,
  // record its current hour.
  function loggableContext(day) {
    const context = currentEffectiveContext();
    if (context.active || context.ignored || day?.source !== "forecast") return context;
    return {
      ...context, active: true, source: "cached", availability: "forecast", reportedTemperatureC: day.nowC, apparentTemperatureC: day.nowC, effectiveTemperatureC: day.nowC,
      condition: day.snow ? "snow" : (day.wet ? "rain" : "unknown"), precipitationBucket: day.wet ? "light" : "none", windBucket: day.windy ? "windy" : "calm"
    };
  }

  function generateAndRender(options = {}) {
    if (generationPromise) return generationPromise;
    setGenerationBusy(true, options.mode === "reroll" ? "Finding another fit…" : "Building your fit…");
    generationPromise = Promise.resolve()
      .then(() => resolveAutomaticContextForGeneration())
      .catch((error) => {
        weatherMessage = `${error?.message || "Weather could not be resolved."} Automatic weather remains enabled; using the available fallback.`;
        renderWeatherControls();
      })
      .then(() => performGenerationAndRender(options))
      .then((outfit) => {
        $("#generationStatus").textContent = outfit?.error ? "No fit matched these settings." : "Fit ready.";
        return outfit;
      })
      .finally(() => {
        generationPromise = null;
        setGenerationBusy(false);
      });
    return generationPromise;
  }

  function setGenerationBusy(busy, message = "") {
    $("#generateBtn").disabled = busy;
    $("#rerollBtn").disabled = busy;
    $("#outfitResult").setAttribute("aria-busy", busy ? "true" : "false");
    $("#generationStatus").classList.toggle("is-pending", busy);
    if (message) $("#generationStatus").textContent = message;
  }

  function performGenerationAndRender(options = {}) {
    const mode = options.mode === "reroll" ? "reroll" : "generate";
    const occasionId = $("#occasionSelect").value;
    const buildAroundId = $("#buildAroundSelect").value;
    const previous = currentOutfit && !currentOutfit.error ? currentOutfit : null;
    const today = todayState();
    if (mode === "generate") {
      rerollSession = createRerollSession();
      if (!options.keepShifts) Object.assign(today, { warmthShift: 0, formalityShift: 0, seen: [] });
    } else if (previous && resultState === "outfit" && !options.reason) {
      Signals.record(signals, { type: "another", ...signalFor(previous) });
      today.touched = true;
    }
    const outfit = pickOutfit(occasionId, buildAroundId, { limits: options.limits, again: options.again || mode === "reroll" });
    if (outfit.error && previous && options.limits) return { ...outfit, kept: true };
    showOutfit(outfit, { silent: options.silent, direction: mode === "reroll" ? "next" : "", previous });
    return currentOutfit;
  }

  // Put an outfit on screen and remember it as today's suggestion.
  function showOutfit(outfit, { silent = false, note = "", direction = "", previous = null, record = true } = {}) {
    currentOutfit = outfit;
    logInProgress = false;
    resultState = outfit.error ? "error" : "outfit";
    washMode = false;
    if (!outfit.error) {
      const today = todayState();
      const ids = outfit.items.map((item) => item.id);
      const repeat = today.items.join("|") === ids.join("|");
      Object.assign(today, { occasion: outfit.occasion, lockedId: outfit.buildAroundId || "", items: ids, status: "ready", logId: "" });
      if (!repeat) today.seen.push(ids);
      // After a swap or going back, the last one seen is the one on screen.
      if (rerollSession.seenOutfits.at(-1)?.coreSignature !== outfit.coreSignature) rerollSession.seenOutfits.push(outfit);
      if (!repeat && record) {
        Signals.record(signals, { type: "shown", place: today.seen.length, ...signalFor(outfit) });
        trail = trail.slice(0, trailAt + 1);
        trail.push(outfit);
        trailAt = trail.length - 1;
      } else if (!trail.length) { trail = [outfit]; trailAt = 0; }
      currentOutfit.changedItemIds = previous ? changedItemIds(previous.items, outfit.items) : ids;
      if (note) currentOutfit.changeNote = note;
      saveSignals();
    }
    renderResult({ direction: silent ? "first" : (direction || "swap") });
  }

  // What the standard picker thinks of an outfit right now, before any taste.
  function standardScore(items, occasionId) {
    return Stylist.evaluate({ ...stylistRequest(occasionId), taste: null, bannedCombos: [] }, items, "")?.score ?? null;
  }

  function signalFor(outfit) {
    const day = outfit.day;
    const score = standardScore(outfit.items, outfit.occasion);
    return {
      ...(score === null ? {} : { score }),
      occasion: outfit.occasion, items: outfit.items.map((item) => item.id), clo: outfit.clo,
      ...(day && Number.isFinite(day.coldC) ? { coldC: day.coldC, warmC: day.warmC } : {}), ...(day?.wet ? { wet: true } : {})
    };
  }

  function pickOutfit(occasionId, buildAroundId, options = {}) {
    if (!OCCASIONS[occasionId]) return { error: "Choose an occasion." };
    const buildAround = buildAroundId ? findItem(buildAroundId) : null;
    if (buildAroundId && (!buildAround || !isAvailable(buildAround))) return { error: "That build-around item is not available." };
    if (buildAround && !matchesOccasion(buildAround, occasionId)) return { error: "That item is explicitly excluded from this occasion." };

    const contextKey = generationContextKey(occasionId, buildAroundId);
    if (rerollSession.contextKey !== contextKey) {
      const { seen, seenOutfits } = rerollSession;
      rerollSession = createRerollSession(contextKey);
      // New weather, a new hour or a reopen must not bring back what you passed.
      if (options.again) Object.assign(rerollSession, { seen, seenOutfits: shownToday(seenOutfits) });
    }
    if (!rerollSession.result || options.limits) {
      rerollSession.result = Stylist.pick({ ...stylistRequest(occasionId, buildAroundId), limits: options.limits });
      rerollSession.limited = Boolean(options.limits);
    }
    const result = rerollSession.result;
    let pool = result.outfits;
    if (rerollSession.maxLayers !== null) pool = pool.filter((outfit) => Number(Boolean(outfit.midId)) + Number(Boolean(outfit.shellId)) <= rerollSession.maxLayers);
    rerollSession.poolSize = pool.length;
    if (!pool.length) {
      if (options.limits) rerollSession.result = null;
      return { error: noOutfitMessage(result, occasionId), code: result.error || "rules" };
    }

    let choice = Stylist.next(pool, rerollSession.seenOutfits);
    if (!choice) {
      rerollSession.repeatsEnabled = true;
      rerollSession.message = pool.length === 1 ? "Only one valid outfit matches these settings." : `You've seen all ${pool.length} valid outfits for these settings. Repeats are now allowed.`;
      const current = rerollSession.seenOutfits.at(-1);
      rerollSession.seenOutfits = current && pool.length > 1 ? [current] : [];
      choice = Stylist.next(pool, rerollSession.seenOutfits) || pool[0];
    }
    rerollSession.seen.add(choice.signature);
    rerollSession.seenOutfits.push(choice);
    return dressUp({ ...choice, items: [...choice.items], notices: noticesFor(stylistRequest(occasionId, buildAroundId), choice.items) }, occasionId, buildAroundId);
  }

  // What today has shown, from the saved record and this session. Each outfit
  // counts once, in the order last seen, with the one on screen last.
  function shownToday(session) {
    const shown = new Map();
    const current = currentOutfit?.items ? [currentOutfit] : [];
    [...todayState().seen.map((ids) => ({ items: ids.map(findItem).filter(Boolean) })), ...session, ...current].forEach(({ items }) => {
      const coreSignature = Stylist.signatureOf(items.filter((item) => ["top", "layer", "bottom", "shoes"].includes(item.category)));
      shown.delete(coreSignature);
      shown.set(coreSignature, { items, coreSignature });
    });
    return [...shown.values()];
  }

  function noOutfitMessage(result, occasionId) {
    const label = OCCASIONS[occasionId].label;
    if (result.error === "missing") {
      const names = { top: "a top", bottom: "bottoms", shoes: "shoes" };
      const list = result.missing.map((slot) => names[slot]);
      return `No eligible fit found. Your closet needs ${list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list.at(-1)}` : list[0]} for ${label}.`;
    }
    if (result.error === "limits") return "Nothing else fits that for today.";
    return "No eligible fit found. Review item status, occasion eligibility, or Never pair settings.";
  }

  function createRerollSession(contextKey = "") {
    return { contextKey, result: null, limited: false, seen: new Set(), seenOutfits: [], poolSize: 0, repeatsEnabled: false, message: "", maxLayers: null };
  }

  function generationContextKey(occasionId = $("#occasionSelect").value, buildAroundId = $("#buildAroundSelect").value) {
    const today = todayState();
    const wardrobeContext = appState.wardrobe.filter(isAvailable).map((item) => [
      item.id, item.category, item.subtype, item.occasions, item.formality, item.primaryColor, item.secondaryColor, item.pattern, item.sleeveLength, item.bottomLength, item.preference,
      item.legacyFallback ? item.legacyMatching : 0, item.beltMode, item.warmth, item.rainPolicy, item.layerRoles, item.rainProtection, item.windProtection
    ]);
    return JSON.stringify({
      occasionId, buildAroundId, day: currentDay(), shifts: [today.warmthShift, today.formalityShift],
      bannedCombos: appState.bannedCombos.map((combo) => comboKey(combo.itemIds)).sort(),
      pairRelationships: appState.pairRelationships.map((record) => `${record.type}:${record.itemIds.join("|")}`).sort(),
      history: [appState.history.length, ...appState.history.slice(0, 60).map((record) => `${record.id}:${record.date}:${comboKey(record.itemIds)}`)],
      wardrobeContext
    });
  }

  // ------------------------------------------------------- one-tap reasons ---

  function handleReason(event) {
    const button = event.target.closest("[data-reason]");
    if (!button || !currentOutfit || currentOutfit.error || resultState !== "outfit") return;
    rejectOutfit(button.dataset.reason);
  }

  function rejectOutfit(reason) {
    if (reason === "wash") { setWashMode(!washMode); return; }
    const outfit = currentOutfit;
    const today = todayState();
    const before = { warmthShift: today.warmthShift, formalityShift: today.formalityShift };
    const limits = {};
    if (reason === "too_warm") { today.warmthShift = clampShift(today.warmthShift - 0.15, 0.6); limits.maxClo = outfit.clo - 0.07; }
    if (reason === "too_cold") { today.warmthShift = clampShift(today.warmthShift + 0.15, 0.6); limits.minClo = outfit.clo + 0.07; }
    if (reason === "too_dressy") { today.formalityShift = clampShift(today.formalityShift - 0.5, 1.5); limits.maxFormality = outfit.formality - 0.2; }
    if (reason === "too_casual") { today.formalityShift = clampShift(today.formalityShift + 0.5, 1.5); limits.minFormality = outfit.formality + 0.2; }
    today.touched = true;
    Signals.record(signals, { type: "reject", reason, ...signalFor(outfit) });
    // Pick again, so a disliked outfit is gone from the list and not just passed.
    if (reason === "dislike") rerollSession.result = null;
    const label = OCCASIONS[outfit.occasion].label;
    const result = performGenerationAndRender({ mode: "reroll", reason, limits: reason === "dislike" ? undefined : limits });
    if (result.kept) {
      Object.assign(today, before);
      rerollSession = createRerollSession();
      showToast({
        too_warm: `That's the lightest ${label} outfit for today.`, too_cold: `That's the warmest ${label} outfit you have.`,
        too_dressy: `That's the most relaxed ${label} outfit for today.`, too_casual: `That's the dressiest ${label} outfit for today.`
      }[reason] || "Nothing else fits today.");
    } else if (reason === "dislike") {
      showToast("Noted. You won't see it for a month.", { label: "Never again", run: () => banOutfit(outfit) });
    } else {
      showToast({ too_warm: "Lighter.", too_cold: "Warmer.", too_dressy: "More relaxed.", too_casual: "Dressier." }[reason]);
    }
    saveSignals();
  }

  function clampShift(value, limit) {
    return Math.round(Math.max(-limit, Math.min(limit, value)) * 100) / 100;
  }

  function setWashMode(on) {
    washMode = on;
    renderResult();
    if (on) $(".piece-button")?.focus?.({ preventScroll: true });
  }

  // Take one piece out until it is clean, and keep the rest of the outfit.
  function sendToWash(itemId) {
    const item = findItem(itemId);
    if (!item || storageWriteLocked) return;
    const outfit = currentOutfit;
    const alternatives = outfit && resultState === "outfit" ? Stylist.alternatives(stylistRequest(outfit.occasion, outfit.buildAroundId === itemId ? "" : outfit.buildAroundId), outfit, itemId) : [];
    const previousStatus = item.status;
    item.status = "unavailable";
    if (!saveState()) { item.status = previousStatus; return; }
    if (!signals.washing.includes(itemId)) signals.washing.push(itemId);
    todayState().touched = true;
    Signals.record(signals, { type: "wash", out: itemId, ...(outfit && !outfit.error ? signalFor(outfit) : {}) });
    closeSwapDialog({ restoreFocus: false });
    washMode = false;
    invalidateGenerationIndexes();
    rerollSession = createRerollSession();
    renderBuildAroundOptions();
    // Other socks or another belt leave the same outfit on screen.
    const seen = new Set(shownToday([]).map((entry) => entry.coreSignature).filter((core) => core !== outfit?.coreSignature));
    const fresh = alternatives.find((entry) => !seen.has(entry.coreSignature));
    if (fresh) {
      const lockedId = outfit.buildAroundId === itemId ? "" : outfit.buildAroundId;
      const notices = noticesFor(stylistRequest(outfit.occasion, lockedId), fresh.items);
      showOutfit(dressUp({ ...fresh, notices }, outfit.occasion, lockedId), { previous: outfit, direction: "swap" });
    } else if (outfit && resultState === "outfit") {
      performGenerationAndRender({ mode: "generate", keepShifts: true, again: true });
    }
    saveSignals();
    renderCloset();
    renderSettings();
    showToast(`${item.name} is in the wash.`, { label: "Undo", run: () => {
      markClean([itemId]);
      if (outfit && !outfit.error) showOutfit(outfit, { direction: "swap" });
    } });
  }

  function markClean(itemIds) {
    const items = itemIds.map(findItem).filter((item) => item?.status === "unavailable");
    items.forEach((item) => { item.status = "available"; });
    if (items.length && !saveState()) { items.forEach((item) => { item.status = "unavailable"; }); return false; }
    signals.washing = signals.washing.filter((id) => !itemIds.includes(id));
    itemIds.forEach((id) => Signals.record(signals, { type: "clean", in: id }));
    saveSignals();
    invalidateGenerationIndexes();
    rerollSession = createRerollSession();
    renderCloset();
    renderSettings();
    renderBuildAroundOptions();
    return true;
  }

  function laundry() {
    return signals.washing.map(findItem).filter((item) => item?.status === "unavailable");
  }

  // -------------------------------------------------------- piece by piece ---

  function removePiece(itemId) {
    if (!currentOutfit || currentOutfit.error || resultState !== "outfit" || currentOutfit.buildAroundId === itemId) return false;
    const item = currentOutfit.items.find((entry) => entry.id === itemId);
    if (!item || !removablePiece(item, currentOutfit)) return false;
    const isLayer = [currentOutfit.midId, currentOutfit.shellId].includes(itemId);
    const previous = currentOutfit;
    const items = previous.items.filter((entry) => entry.id !== itemId);
    const result = Stylist.evaluate(stylistRequest(previous.occasion, previous.buildAroundId), items, "");
    if (!result) return false;
    const next = dressUp({ ...result, notices: noticesFor(stylistRequest(previous.occasion, previous.buildAroundId), items) }, previous.occasion, previous.buildAroundId);
    Object.assign(next, {
      automaticLayerSuggested: previous.automaticLayerSuggested, automaticLayerRemoved: isLayer || previous.automaticLayerRemoved,
      optionalBeltRemoved: item.category === "belt" || previous.optionalBeltRemoved
    });
    todayState().touched = true;
    Signals.record(signals, { type: "remove", out: itemId, ...signalFor(next) });
    if (isLayer) rerollSession.maxLayers = Number(Boolean(next.midId)) + Number(Boolean(next.shellId));
    showOutfit(next, { direction: "swap", previous, record: false });
    if (trailAt >= 0) trail[trailAt] = next;
    showToast(`${item.name} left out.`);
    return true;
  }

  function removablePiece(item, outfit) {
    if (outfit.buildAroundId === item.id) return false;
    if ([outfit.midId, outfit.shellId].includes(item.id) || item.category === "accessory") return true;
    return item.category === "belt" && outfit.items.find((entry) => entry.category === "bottom")?.beltMode === "optional";
  }

  function removeOptionalBelt() {
    const belt = currentOutfit?.items?.find((item) => item.category === "belt");
    return Boolean(belt && removePiece(belt.id));
  }

  function removeAutomaticLayer() {
    return Boolean(currentOutfit?.automaticLayerId && removePiece(currentOutfit.automaticLayerId));
  }

  // Keep one piece and let the rest change around it.
  function toggleLock(itemId) {
    const locked = currentOutfit?.buildAroundId === itemId;
    renderBuildAroundOptions({ selectedItemId: locked ? "" : itemId, categoryId: locked ? "" : undefined });
    closeSwapDialog({ restoreFocus: false });
    todayState().touched = true;
    if (locked) {
      $("#buildAroundCategorySelect").value = "";
      renderBuildAroundOptions({ selectedItemId: "", categoryId: "" });
      currentOutfit.buildAroundId = "";
      todayState().lockedId = "";
      rerollSession = createRerollSession();
      saveSignals();
      renderResult();
      return;
    }
    performGenerationAndRender({ mode: "generate", keepShifts: true });
    showToast(`Built around ${findItem(itemId)?.name || "that piece"}.`);
  }

  function logCurrentOutfit() {
    if (!currentOutfit || currentOutfit.error || logInProgress || resultState === "logged") return;
    logInProgress = true;
    const outfit = currentOutfit;
    const today = todayState();
    addHistoryRecord({
      date: new Date().toISOString(),
      occasion: outfit.occasion,
      items: outfit.items,
      source: "generated",
      note: "",
      context: ContextEngine.historyContextSnapshot(outfit.context, { suggested: outfit.automaticLayerSuggested, removed: outfit.automaticLayerRemoved })
    });
    const record = appState.history[0];
    if (!saveState()) {
      appState.history = appState.history.filter((entry) => entry !== record);
      invalidateGenerationIndexes();
      logInProgress = false;
      return;
    }
    Object.assign(today, { status: "worn", logId: record.id, items: outfit.items.map((item) => item.id), occasion: outfit.occasion });
    Signals.record(signals, { type: "wear", place: Math.max(1, today.seen.length), ref: record.id, ...signalFor(outfit) });
    saveSignals();
    if (appState.settings.afterLogging === "clear") currentOutfit = null;
    rerollSession = createRerollSession();
    trail = [];
    trailAt = -1;
    resultState = "logged";
    justLogged = true;
    loggedAt = performance.now();
    $("#toast").hidden = true;
    renderAll();
    justLogged = false;
    askToKeepStorage();
    scheduleLearning();
  }

  function undoLog() {
    const today = todayState();
    const record = appState.history.find((entry) => entry.id === today.logId);
    if (!record) return;
    const at = appState.history.indexOf(record);
    appState.history.splice(at, 1);
    if (!saveState()) { appState.history.splice(at, 0, record); return; }
    invalidateGenerationIndexes();
    Signals.record(signals, { type: "undo", ref: record.id });
    Object.assign(today, { status: "ready", logId: "" });
    saveSignals();
    logInProgress = false;
    resultState = currentOutfit ? "outfit" : "empty";
    if (currentOutfit) currentOutfit.changedItemIds = [];
    renderAll();
    showToast("Taken out of your history.");
  }

  // Ask the browser not to clear this site's data when space runs low. Safari
  // grants this quietly to installed apps.
  function askToKeepStorage() {
    if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  }

  function banOutfit(outfit) {
    const itemIds = outfit.items.map((item) => item.id).sort();
    // Ban the main pieces together, so new socks cannot bring the outfit back.
    const mainIds = outfit.items.filter((item) => ["top", "layer", "bottom", "shoes"].includes(item.category)).map((item) => item.id).sort();
    const key = comboKey(mainIds);
    let bannedCombo = appState.bannedCombos.find((combo) => comboKey(combo.itemIds) === key);
    if (!bannedCombo) {
      bannedCombo = { id: uid("ban"), itemIds: mainIds, createdAt: new Date().toISOString() };
      if (!commitCloset(() => appState.bannedCombos.push(bannedCombo))) return;
      rerollSession = createRerollSession();
    }
    pendingBanFeedback = { bannedComboId: bannedCombo.id, itemIds, occasion: outfit.occasion };
    renderSettings();
    openFeedbackDialog();
  }

  // ---------------------------------------------------------- learned taste ---

  let learningTimer = 0;
  let learningRun = 0;
  let learningWorker = null;
  function scheduleLearning() {
    clearTimeout(learningTimer);
    learningTimer = setTimeout(relearn, 1200);
  }

  // Runs after you wear something. A long history takes seconds on a phone,
  // so the test happens in a worker. The result applies to the next pick.
  function relearn() {
    const job = { run: ++learningRun, choices: Signals.choices(signals, appState, { alternatives: otherOutfits }), pairRelationships: appState.pairRelationships };
    signals.warmth = Signals.learnWarmth(signals);
    const finish = (taste) => {
      if (job.run !== learningRun) return;
      signals.taste = taste;
      saveSignals();
      renderPickerPanel();
    };
    if (job.choices.length < Signals.MIN_CHOICES || typeof Worker !== "function") { finish(Signals.learnTaste(job)); return; }
    try {
      learningWorker ||= new Worker(`./learn-worker.js?v=${APP_VERSION}`);
      learningWorker.onmessage = (event) => { if (event.data.run === job.run) finish(event.data.taste); };
      learningWorker.onerror = (event) => { event.preventDefault?.(); learningWorker?.terminate(); learningWorker = null; };
      learningWorker.postMessage(job);
    } catch (error) {
      // No worker here. Taste keeps its last tested state.
      learningWorker = null;
    }
  }

  // Five other outfits your closet allowed on the day of a manual log. The log
  // id picks them, so the same log always compares with the same five.
  function otherOutfits(entry, worn) {
    const fits = (category) => appState.wardrobe.filter((item) => item.category === category && item.status !== "archived" && item.occasions.includes(entry.occasion)
      && (category !== "top" || Garments.roles(item).base));
    const pools = ["top", "bottom", "shoes"].map(fits);
    if (pools.some((pool) => !pool.length)) return [];
    const layersWorn = worn.filter((item) => item.category === "layer");
    const result = [];
    for (let at = 0; at < 12 && result.length < 5; at += 1) {
      const items = pools.map((pool, slot) => pool[Math.floor(Stylist.hash(`${entry.id}:${at}:${slot}`) * pool.length)]);
      if (items.some((item) => !worn.includes(item))) result.push([...items, ...layersWorn]);
    }
    return result;
  }

  function addHistoryRecord({ date, occasion, items, source, note, context = null }) {
    const validItems = uniqueItems(items).filter(Boolean);
    appState.history.unshift({
      id: uid("log"),
      date,
      occasion: normalizeOccasionToken(occasion) || "casual",
      itemIds: validItems.map((item) => item.id),
      itemSnapshots: validItems.map(snapshotItem),
      source: source === "manual" ? "manual" : "generated",
      note: stringOr(note, ""),
      context: ContextEngine.normalizeHistoryContext(context)
    });
    invalidateGenerationIndexes();
  }

  function openManualLogDialog(options = {}) {
    const record = options.historyId ? appState.history.find((entry) => entry.id === options.historyId) : null;
    editingHistoryId = record?.id || null;
    historyEditorOriginalRecord = record ? JSON.parse(JSON.stringify(record)) : null;
    historyEditorInvoker = options.invoker || document.activeElement;
    pendingHistoryExit = null;
    historySaveInProgress = false;
    $("#manualLogEyebrow").textContent = editingHistoryId ? "Edit Logged Outfit" : "History";
    $("#manualLogDialogTitle").textContent = editingHistoryId ? "Edit Logged Outfit" : "Log Outfit Manually";
    $("#manualLogSubmitBtn").textContent = editingHistoryId ? "Save Changes" : "Log Outfit";
    renderManualLogOccasionOptions(record?.occasion === "gym");
    // Keep the original comparison day even if the device zone changes mid-edit.
    historyEditorDay = record ? (historyView ? historyView.localDay(record) : dateOnly(record.date)) : "";
    $("#manualLogDate").value = record ? historyEditorDay : options.day || dateOnly(new Date());
    const travel = $("#manualTravelNotice");
    const viewDay = record && historyView?.viewDay(record);
    travel.hidden = !viewDay || viewDay === historyEditorDay;
    travel.textContent = travel.hidden ? "" : `Editing in device time. Your travel view shows ${viewDay}. Leave this date unchanged to keep the original time.`;
    $("#manualLogOccasion").value = record?.occasion || $("#occasionSelect").value || "casual";
    const initialIds = record ? unique(record.itemIds.map(String)) : [];
    manualSelectedItemIds = new Set(initialIds);
    manualRetainedItemIds = new Set(initialIds);
    const selectedInactive = initialIds.some((id) => {
      const item = findItem(id);
      return item && !isAvailable(item);
    });
    $("#manualIncludeUnavailable").checked = selectedInactive;
    $("#manualItemSearch").value = "";
    manualItemSearch = "";
    $("#manualLogNote").value = record?.note || "";
    $("#manualLogError").hidden = true;
    $("#manualSlotStatus").textContent = "";
    manualCategoryOpenState = new Map(CATEGORY_ORDER.map((category, index) => [category, index === 0 || initialIds.some((id) => manualEditorItem(id)?.category === category)]));
    renderManualItemPicker();
    renderManualContextNotice();
    $("#manualLogDialog").classList.toggle("keyboard-open", lastInputWasKeyboard);
    openDialog($("#manualLogDialog"));
    resetDialogScroll($("#manualLogDialog"));
    historyEditorBaseline = historyEditorSnapshot();
    updateBeforeUnloadGuard();
    $("#manualLogDialogTitle").focus?.({ preventScroll: true });
  }

  function renderManualItemPicker() {
    const includeUnavailable = $("#manualIncludeUnavailable").checked;
    const items = appState.wardrobe
      .filter((item) => includeUnavailable || isAvailable(item) || manualRetainedItemIds.has(item.id))
      .sort(sortItems);
    const filteredItems = items.filter((item) => matchesClosetSearch(item, manualItemSearch));

    const renderedIds = [];
    $("#manualItemPicker").innerHTML = CATEGORY_ORDER.map((category) => {
      const categoryItems = filteredItems.filter((item) => item.category === category);
      if (!categoryItems.length) return "";
      for (const item of categoryItems) renderedIds.push(item.id);
      const selectedNames = categoryItems.filter((item) => manualSelectedItemIds.has(item.id)).map((item) => item.name);
      const open = manualItemSearch.trim() ? true : manualCategoryOpenState.get(category) === true;
      return `
        <details class="manual-category" data-manual-category="${escapeAttribute(category)}" ${open ? "open" : ""}>
          <summary>
            <span class="manual-category-summary">
              <span class="manual-category-title">${escapeHtml(CATEGORIES[category])}</span>
              <span class="manual-category-selected" data-manual-category-selected="${escapeAttribute(category)}">${escapeHtml(selectedNames.length ? selectedNames.join(", ") : "None selected")}</span>
            </span>
            <span class="summary-count" data-manual-category-count="${escapeAttribute(category)}">${selectedNames.length} selected</span>
          </summary>
          <div class="manual-choice-list">
            ${categoryItems.map((item) => `
              <label class="check-pill">
                <input type="checkbox" name="manualItem" ${manualSelectedItemIds.has(item.id) ? "checked" : ""}>
                <span>${escapeHtml(item.name)}${isAvailable(item) ? "" : ` (${escapeHtml(item.status)})`}</span>
              </label>
            `).join("")}
          </div>
        </details>
      `;
    }).join("");
    // HTML tokenization would normalize carriage returns in imported IDs.
    $$("input[name='manualItem']", $("#manualItemPicker")).forEach((input, i) => { input.value = renderedIds[i]; });
    $$('[data-manual-category]', $("#manualItemPicker")).forEach((details) => {
      details.addEventListener("toggle", () => {
        if (!manualItemSearch.trim()) manualCategoryOpenState.set(details.dataset.manualCategory, details.open);
      });
    });
    $("#manualNoResults").hidden = Boolean(filteredItems.length || !manualItemSearch.trim());
    renderManualSelectionSummary();
  }

  function handleManualItemSelection(event) {
    const input = event.target.closest?.("input[name='manualItem']");
    if (!input) return;
    if (input.checked) {
      const incoming = manualEditorItem(input.value);
      const result = window.FitRouletteManualSlots.select([...manualSelectedItemIds].map(manualEditorItem), incoming);
      manualSelectedItemIds = new Set(result.itemIds);
      $("#manualSlotStatus").textContent = result.removedIds.length
        ? `${incoming.name} replaced ${result.removedIds.map((id) => manualEditorItem(id).name).join(", ")} in the selection.`
        : `${incoming.name} selected.`;
    } else {
      manualSelectedItemIds.delete(input.value);
      $("#manualSlotStatus").textContent = `${manualEditorItem(input.value).name} removed from the selection.`;
    }
    $$("input[name='manualItem']").forEach((checkbox) => { checkbox.checked = manualSelectedItemIds.has(checkbox.value); });
    renderManualSelectionSummary();
    renderManualCategorySummaries();
  }

  function handleManualAvailabilityChange() {
    if (!$("#manualIncludeUnavailable").checked) {
      manualSelectedItemIds = new Set([...manualSelectedItemIds].filter((id) => manualRetainedItemIds.has(id) || isAvailable(findItem(id))));
    }
    renderManualItemPicker();
  }

  function handleManualSelectedSummaryClick(event) {
    const button = event.target.closest?.("[data-remove-manual-item]");
    if (!button) return;
    manualSelectedItemIds.delete(button.dataset.removeManualItem);
    renderManualItemPicker();
  }

  function renderManualSelectionSummary() {
    const selectedItems = [...manualSelectedItemIds].map(manualEditorItem).filter(Boolean);
    $("#manualSelectedCount").textContent = `${selectedItems.length} ${selectedItems.length === 1 ? "garment" : "garments"} selected`;
    $("#manualSelectedSummary").innerHTML = selectedItems.length
      ? selectedItems.map((item) => `<button class="selected-item-pill" type="button" aria-label="Remove ${escapeAttribute(item.name)} from logged outfit"><span>${escapeHtml(item.name)}${item.missing ? " (missing reference)" : ""}</span><span aria-hidden="true">×</span></button>`).join("")
      : `<span class="small-meta">Selected garments stay visible here while you search.</span>`;
    $$(".selected-item-pill", $("#manualSelectedSummary")).forEach((button, i) => { button.dataset.removeManualItem = selectedItems[i].id; });
    const conflicts = window.FitRouletteManualSlots.conflicts(selectedItems);
    const notice = $("#manualSlotNotice");
    notice.hidden = !conflicts.length;
    notice.textContent = conflicts.length
      ? `Check the ${conflicts.map((conflict) => conflict.label).join(", ")} selection. This saved outfit contains overlapping slots. Note and date edits preserve these garments. Selecting a replacement resolves only its slot; use Remove to change saved evidence explicitly.`
      : "";
  }

  function renderManualCategorySummaries() {
    CATEGORY_ORDER.forEach((category) => {
      const names = [...manualSelectedItemIds].map(manualEditorItem).filter((item) => item?.category === category).map((item) => item.name);
      const label = $(`[data-manual-category-selected="${category}"]`);
      const count = $(`[data-manual-category-count="${category}"]`);
      if (label) label.textContent = names.length ? names.join(", ") : "None selected";
      if (count) count.textContent = `${names.length} selected`;
    });
  }

  function manualEditorItem(itemId) {
    if (historyEditorOriginalRecord) {
      const snapshot = historyEditorOriginalRecord.itemSnapshots?.find((item) => item?.id === itemId);
      if (snapshot) return { ...snapshot, id: itemId, name: snapshot.name || "Unnamed saved garment" };
    }
    return findItem(itemId) || { id: itemId, name: "Missing garment reference", category: "", missing: true };
  }

  function historyEditorSnapshot() {
    return JSON.stringify({
      date: $("#manualLogDate").value,
      occasion: $("#manualLogOccasion").value,
      itemIds: [...manualSelectedItemIds],
      note: $("#manualLogNote").value
    });
  }

  function isHistoryEditorDirty() {
    return Boolean(historyEditorBaseline && historyEditorSnapshot() !== historyEditorBaseline);
  }

  function handleHistoryEditorMutation() {
    renderManualContextNotice();
    updateBeforeUnloadGuard();
  }

  function renderManualContextNotice() {
    const notice = $("#manualContextNotice");
    if (!notice || !editingHistoryId || !historyEditorOriginalRecord?.context) {
      if (notice) notice.hidden = true;
      return;
    }
    const originalDate = historyEditorDay;
    const dateChanged = $("#manualLogDate").value !== originalDate;
    notice.hidden = false;
    notice.textContent = dateChanged
      ? "Changing the date will remove the saved context snapshot because it belongs to the original log date."
      : "The saved context snapshot will be preserved. It is historical evidence and is not recalculated.";
  }

  function saveManualLog(event) {
    event.preventDefault();
    if (historySaveInProgress || storageWriteLocked) return false;
    const itemIds = [...manualSelectedItemIds];
    const slotConflicts = window.FitRouletteManualSlots.newConflicts(itemIds.map(manualEditorItem), [...manualRetainedItemIds].map(manualEditorItem));
    if (slotConflicts.length) {
      $("#manualLogError").textContent = `Choose one garment per slot: ${slotConflicts.map((conflict) => conflict.label).join(", ")}.`;
      $("#manualLogError").hidden = false;
      return false;
    }
    if (!itemIds.length) {
      $("#manualLogError").textContent = "Choose at least one item.";
      $("#manualLogError").hidden = false;
      return false;
    }

    const selectedDate = validDateOnly($("#manualLogDate").value);
    if (!selectedDate) {
      $("#manualLogError").textContent = "Choose a valid date.";
      $("#manualLogError").hidden = false;
      return false;
    }

    historySaveInProgress = true;
    try {
      const nextState = JSON.parse(JSON.stringify(appState));
      const original = editingHistoryId ? nextState.history.find((entry) => entry.id === editingHistoryId) : null;
      if (editingHistoryId && !original) {
        $("#manualLogError").textContent = "This logged outfit no longer exists. Close the editor and try again.";
        $("#manualLogError").hidden = false;
        return false;
      }
      const originalDateKey = historyEditorDay;
      const date = original && selectedDate === originalDateKey ? original.date : `${selectedDate}T12:00:00`;
      const snapshotsById = new Map((original?.itemSnapshots || []).filter((item) => item?.id).map((item) => [String(item.id), item]));
      const originalItemIds = new Set((original?.itemIds || []).map(String));
      const sameGarments = original && itemIds.length === originalItemIds.size && itemIds.every((id) => originalItemIds.has(id));
      const itemSnapshots = sameGarments ? original.itemSnapshots : itemIds.flatMap((id) => {
        if (snapshotsById.has(id)) return [snapshotsById.get(id)];
        if (originalItemIds.has(id)) return [];
        const live = findItem(id);
        return live ? [snapshotItem(live)] : [];
      });
      const nextRecord = {
        ...(original || {}),
        id: original?.id || uid("log"),
        date,
        occasion: normalizeOccasionToken($("#manualLogOccasion").value) || "casual",
        itemIds: sameGarments ? original.itemIds : itemIds,
        itemSnapshots,
        source: original?.source === "generated" ? "generated" : "manual",
        note: $("#manualLogNote").value.trim(),
        context: original && selectedDate === originalDateKey ? original.context : null
      };
      if (original) nextState.history[nextState.history.findIndex((entry) => entry.id === editingHistoryId)] = nextRecord;
      else nextState.history.unshift(nextRecord);
      if (!persistEditorState(nextState)) {
        $("#manualLogError").textContent = "Changes were not saved. Local storage may be full or unavailable.";
        $("#manualLogError").hidden = false;
        return false;
      }
      appState = nextState;
      invalidateGenerationState();
      const wasEditing = Boolean(editingHistoryId);
      const historyInvokerId = historyEditorInvoker?.id;
      finalizeHistoryEditorClose({ restoreFocus: false });
      historyView?.reveal(nextRecord);
      renderAll();
      setActiveScreen("history");
      $("#historyTitle").setAttribute("tabindex", "-1");
      $("#historyTitle").focus?.({ preventScroll: true });
      if (wasEditing) $$("[data-log-id]").find((node) => node.dataset.logId === nextRecord.id)?.querySelector("[data-action='edit-log']")?.focus?.();
      else if (historyInvokerId === "manualLogHistoryBtn") $("#manualLogHistoryBtn").focus?.({ preventScroll: true });
      showToast(wasEditing ? "Logged outfit updated." : "Outfit logged.");
      return true;
    } finally {
      historySaveInProgress = false;
    }
  }

  function requestHistoryEditorExit(reason = "close") {
    const dialog = $("#manualLogDialog");
    if (!dialog?.open) return true;
    if (!isHistoryEditorDirty()) return finalizeHistoryEditorClose({ restoreFocus: true });
    pendingHistoryExit = { reason, invoker: document.activeElement };
    $("#historyExitDescription").textContent = editingHistoryId
      ? "Save or discard these changes to the logged outfit."
      : "Save or discard this manual log before closing.";
    openDialog($("#historyExitDialog"));
    return false;
  }

  function savePendingHistoryExit() {
    closeDialog($("#historyExitDialog"));
    pendingHistoryExit = null;
    saveManualLog({ preventDefault() {} });
  }

  function discardPendingHistoryExit() {
    finalizeHistoryEditorClose({ restoreFocus: true });
  }

  function continuePendingHistoryExit() {
    const asked = pendingHistoryExit?.invoker;
    // Safari leaves focus on the page itself after a click.
    const invoker = asked && asked !== document.body ? asked : $("#closeManualLogBtn");
    pendingHistoryExit = null;
    closeDialog($("#historyExitDialog"));
    updateBeforeUnloadGuard();
    invoker?.focus?.({ preventScroll: true });
  }

  function finalizeHistoryEditorClose(options = {}) {
    const restoreTarget = historyEditorInvoker;
    closeDialog($("#historyExitDialog"));
    closeDialog($("#manualLogDialog"));
    $("#manualLogDialog").classList.remove("keyboard-open");
    editingHistoryId = null;
    historyEditorBaseline = "";
    historyEditorOriginalRecord = null;
    historyEditorInvoker = null;
    pendingHistoryExit = null;
    manualSelectedItemIds = new Set();
    manualRetainedItemIds = new Set();
    manualCategoryOpenState = new Map();
    updateBeforeUnloadGuard();
    if (options.restoreFocus) restoreTarget?.focus?.({ preventScroll: true });
    return true;
  }

  function openFeedbackDialog() {
    $$("input[name='feedbackReason']").forEach((input) => {
      input.checked = false;
    });
    $("#feedbackOther").value = "";
    $("#feedbackOtherField").hidden = true;
    openDialog($("#feedbackDialog"));
  }

  function updateFeedbackOtherVisibility() {
    $("#feedbackOtherField").hidden = $("input[name='feedbackReason']:checked")?.value !== "other";
  }

  function saveBanFeedback(event) {
    event.preventDefault();
    if (!pendingBanFeedback) return;
    const reason = $("input[name='feedbackReason']:checked")?.value;
    if (!reason) {
      showToast("Choose a reason or tap Skip.");
      return;
    }

    const pairItemIds = feedbackPairForReason(reason, pendingBanFeedback.itemIds);
    const pair = ["colors", "top_pants", "shoes", "belt_shoes"].includes(reason) ? pairItemIds.map(findItem).filter(Boolean) : [];
    const separate = pair.length === 2 && window.confirm(`Also mark "${pair[0].name}" and "${pair[1].name}" as incompatible?`);
    const saved = commitCloset(() => {
      appState.feedback.push(normalizeFeedbackRecord({
        id: uid("feedback"),
        bannedComboId: pendingBanFeedback.bannedComboId,
        reason,
        itemIds: pendingBanFeedback.itemIds,
        pairItemIds,
        note: reason === "other" ? $("#feedbackOther").value.trim() : "",
        createdAt: new Date().toISOString()
      }));
      if (!separate) return;
      const itemIds = SmartCloset.canonicalPair(pair[0].id, pair[1].id);
      appState.pairRelationships = appState.pairRelationships.filter((record) => record.itemIds.join("|") !== itemIds.join("|"));
      appState.pairRelationships.push({ id: uid("pair"), type: "never", itemIds, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    });
    if (!saved) return;
    rerollSession = createRerollSession();
    finishBanFeedback();
  }

  function feedbackPairForReason(reason, itemIds) {
    const items = itemIds.map(findItem).filter(Boolean);
    const top = items.find((item) => item.category === "top");
    const pants = items.find((item) => item.category === "bottom");
    const shoes = items.find((item) => item.category === "shoes");
    const belt = items.find((item) => item.category === "belt");
    if (["colors", "top_pants"].includes(reason) && top && pants) return [top.id, pants.id];
    if (reason === "shoes" && shoes && pants) return [shoes.id, pants.id];
    if (reason === "belt_shoes" && belt && shoes) return [belt.id, shoes.id];
    return [];
  }

  function finishBanFeedback() {
    const banned = pendingBanFeedback;
    closeDialog($("#feedbackDialog"));
    pendingBanFeedback = null;
    // The outfit on screen already moved on, unless it is the banned one.
    if (banned && currentOutfit?.items && comboKey(currentOutfit.items.map((item) => item.id)) === comboKey(banned.itemIds)) performGenerationAndRender({ mode: "reroll", reason: "dislike" });
  }

  function deleteHistoryRecord(logId) {
    const record = appState.history.find((entry) => entry.id === logId);
    if (!record) return;
    const confirmed = window.confirm("Delete this outfit log?");
    if (!confirmed) return;

    if (!commitCloset(() => { appState.history = appState.history.filter((entry) => entry.id !== logId); })) return;
    invalidateGenerationState();
    renderAll();
    historyView?.focusResults();
    showToast("Log deleted.");
  }

  function exportBackup() {
    // The picker's record travels with the closet, so a new phone starts where
    // this one left off. Older versions ignore it.
    const { today, ...pickerRecord } = signals;
    const data = JSON.stringify({ ...appState, pickerRecord }, null, 2);
    const name = `fit-roulette-backup-${dateOnly(new Date().toISOString())}.json`;
    // An installed iPhone app has no downloads bar, so offer the share sheet.
    if (navigator.standalone === true && typeof File === "function") {
      const file = new File([data], name, { type: "application/json" });
      if (navigator.canShare?.({ files: [file] })) {
        navigator.share({ files: [file] }).then(() => backupDone("Backup saved.")).catch(() => {});
        return;
      }
    }
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    backupDone("Backup exported.");
  }

  function backupDone(message) {
    signals.lastBackupAt = new Date().toISOString();
    Signals.record(signals, { type: "backup" });
    saveSignals();
    renderPickerPanel();
    renderBackupReminder();
    showToast(message);
  }

  function renderRecoveryDownloads() {
    const container = $("#recoveryDownloads");
    const records = protectedOriginals();
    container.innerHTML = records.length ? `
      <p class="small-meta"><strong>Protected originals</strong> — retained exactly and never overwritten.</p>
      ${records.map((record) => `<button class="secondary-button" type="button" data-recovery-key="${escapeAttribute(record.key)}">${escapeHtml(record.label)}</button>`).join("")}
    ` : "";
  }

  function protectedOriginals() {
    const keys = new Set([LEGACY_RECOVERY_KEY, RECOVERY_KEY]);
    if (typeof localStorage.key === "function" && Number.isFinite(Number(localStorage.length))) {
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (key?.startsWith(RECOVERY_PREFIX)) keys.add(key);
      }
    }
    const records = [...keys]
      .filter((key) => localStorage.getItem(key) !== null)
      .map((key) => ({
        key,
        label: key === LEGACY_RECOVERY_KEY
          ? "Download protected original before schema 4"
          : (key === RECOVERY_KEY ? "Download protected original before schema 5" : "Download retained legacy import original")
      }));
    if (loadIssue && localStorage.getItem(STORAGE_KEY) !== null) {
      records.push({ key: STORAGE_KEY, label: "Download current unreadable primary (unchanged)" });
    }
    return records;
  }

  function handleRecoveryDownload(event) {
    const button = event.target.closest("[data-recovery-key]");
    if (button) exportRecoveryPayload(button.dataset.recoveryKey);
  }

  function exportRecoveryPayload(key = RECOVERY_KEY) {
    const payload = localStorage.getItem(key);
    if (payload === null) {
      showToast("No protected original is available.");
      return;
    }
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    const label = key === LEGACY_RECOVERY_KEY ? "schema4" : (key === RECOVERY_KEY ? "schema5" : "retained");
    anchor.download = `fit-roulette-protected-original-${label}-${dateOnly(new Date())}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    showToast("Protected original downloaded.");
  }

  function importBackup(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      importBackupText(String(reader.result));
      event.target.value = "";
    };
    reader.readAsText(file);
  }

  function importBackupText(rawText, confirmImport = () => window.confirm("Import this backup and replace current local data?")) {
    let raw;
    let sourceSchema;
    try {
      raw = JSON.parse(rawText);
      sourceSchema = importSchemaVersion(raw);
    } catch (error) {
      console.error(error);
      showToast("Import failed. Check the JSON file.");
      return { ok: false, error };
    }

    if (!confirmImport()) return { ok: false, cancelled: true };

    const legacy = sourceSchema < SCHEMA_VERSION;
    let recoveryCreated = false;
    let recoveryKey = "";
    if (legacy) {
      try {
        const recovery = preserveRecoveryPayload(rawText, { allowAdditional: true });
        if (!recovery.retained) throw Object.assign(new Error("Confirmed legacy import could not be retained exactly."), { code: "RECOVERY_WRITE_FAILED" });
        recoveryCreated = recovery.created;
        recoveryKey = recovery.key;
        renderRecoveryDownloads();
      } catch (error) {
        console.error(error);
        showToast("Import stopped because a protected original could not be created.");
        return { ok: false, error };
      }
    }

    let incoming;
    try {
      incoming = SmartCloset.migrateAndValidate(raw).state;
      delete incoming.pickerRecord;
      SmartCloset.validateState(incoming);
    } catch (error) {
      console.error(error);
      showToast("Import failed. Check the JSON file.");
      return { ok: false, error };
    }

    try {
      writePrimary(JSON.stringify(incoming));
    } catch (error) {
      console.error(error);
      showToast("Import failed. Current closet data could not be replaced.");
      return { ok: false, error };
    }

    weatherRevision += 1;
    weatherClient.cancel();
    weatherClient.resetRefreshState();
    appState = incoming;
    historyView?.reset();
    signals = raw.pickerRecord ? Signals.normalize(raw.pickerRecord) : { ...Signals.fresh(), lastBackupAt: signals.lastBackupAt };
    saveSignals();
    trail = [];
    trailAt = -1;
    invalidateGenerationIndexes();
    storageWriteLocked = false;
    loadIssue = null;
    currentOutfit = null;
    resultState = "empty";
    logInProgress = false;
    rerollSession = createRerollSession();
    contextSession = createContextSession();
    weatherMessage = "";
    weatherSessionFetchedAt = "";
    initializeGenerateOccasion();
    renderAll();
    if (legacy && recoveryCreated) showToast("Backup imported. Protected original saved.");
    else if (legacy) showToast("Backup imported. Existing protected original retained.");
    else showToast("Backup imported.");
    return { ok: true, legacy, recoveryCreated, recoveryKey };
  }

  function importSchemaVersion(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw Object.assign(new Error("Backup root must be an object."), { code: "INVALID_ROOT" });
    }
    SmartCloset.assertNoSensitiveLocation(raw);
    const declaredSchema = raw.schemaVersion ?? raw.version;
    const schemaVersion = Number(declaredSchema ?? 1);
    if (declaredSchema !== undefined && (!Number.isFinite(schemaVersion) || schemaVersion < 1)) {
      throw Object.assign(new Error("Backup schema version must be a positive number."), { code: "INVALID_SCHEMA" });
    }
    if (schemaVersion > SCHEMA_VERSION) {
      throw Object.assign(new Error(`Schema ${schemaVersion} is newer than this app supports.`), { code: "UNSUPPORTED_FUTURE_SCHEMA" });
    }
    return schemaVersion;
  }

  function resetDemoData() {
    const confirmed = window.confirm("Replace this closet, history, pair preferences, and banned outfits with the generalized sample closet? This cannot be undone from inside the app.");
    if (!confirmed) return;
    const saved = commitCloset(() => {
      appState = createDefaultState();
      appState.wardrobe = sampleWardrobe();
      appState.setup = { completed: true, choice: "sample" };
    });
    if (!saved) return;
    invalidateGenerationIndexes();
    historyView?.reset();
    weatherRevision += 1;
    weatherClient.cancel();
    weatherClient.resetRefreshState();
    signals = Signals.fresh();
    saveSignals();
    trail = [];
    trailAt = -1;
    currentOutfit = null;
    resultState = "empty";
    logInProgress = false;
    rerollSession = createRerollSession();
    contextSession = createContextSession();
    weatherSessionFetchedAt = "";
    initializeGenerateOccasion();
    renderAll();
    showToast("Demo data reset.");
  }

  function clearBannedCombos() {
    if (!appState.bannedCombos.length) {
      showToast("No banned combos to clear.");
      return;
    }
    const confirmed = window.confirm("Clear all banned combos?");
    if (!confirmed) return;
    if (!commitCloset(() => { appState.bannedCombos = []; })) return;
    invalidateGenerationIndexes();
    rerollSession = createRerollSession();
    renderAll();
    showToast("Banned combos cleared.");
  }

  function matchesOccasion(item, occasionId) {
    return item.occasions.includes(occasionId);
  }

  function comboKey(ids) {
    return unique(ids.map(String)).sort().join("|");
  }

  function lastItemWornDate(item) {
    const latestFromHistory = latestHistoryDateForItem(item.id);
    return latestFromHistory || item.lastWorn || null;
  }

  function latestHistoryDateForItem(itemId) {
    return getGenerationIndexes().latestItemDate.get(String(itemId)) || null;
  }

  function getGenerationIndexes() {
    if (generationIndexes) return generationIndexes;
    const itemGroups = new Map();
    appState.history.forEach((record) => {
      unique((record.itemIds || []).map(String)).forEach((id) => pushGenerationIndex(itemGroups, id, record));
    });
    generationIndexes = { latestItemDate: finishGenerationDateIndex(itemGroups) };
    return generationIndexes;
  }

  function pushGenerationIndex(index, key, record) {
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(record);
  }

  function finishGenerationDateIndex(groups) {
    const result = new Map();
    groups.forEach((records, key) => {
      const latest = [...records].sort((a, b) => new Date(b.date) - new Date(a.date))[0];
      const value = latest ? dateOnly(latest.date) : "";
      if (value) result.set(key, value);
    });
    return result;
  }

  function itemSignals(item) {
    return unique([
      item.id,
      item.name,
      item.category,
      CATEGORIES[item.category] || item.category,
      item.subtype,
      item.primaryColor,
      item.pattern === "solid" ? "" : item.secondaryColor,
      item.pattern,
      item.status,
      item.warmth,
      item.rainProtection,
      item.windProtection,
      ...(item.layerRoles || []),
      String(item.formality),
      SmartCloset.FORMALITY_LABELS[item.formality],
      ...item.labels,
      ...item.occasions,
      ...item.occasions.map((occasion) => OCCASIONS[occasion]?.label || ""),
    ].map(normalizeTag).filter(Boolean));
  }

  function matchesClosetSearch(item, query) {
    const terms = normalizeTag(query).split(/\s+/).filter(Boolean);
    if (!terms.length) return true;
    const signals = itemSignals(item);
    return terms.every((term) => signals.some((signal) => signal.includes(term)));
  }

  function snapshotItem(item) {
    return {
      id: item.id,
      name: item.name,
      category: item.category,
      subtype: item.subtype,
      primaryColor: item.primaryColor,
      secondaryColor: item.secondaryColor,
      pattern: item.pattern,
      sleeveLength: item.sleeveLength,
      bottomLength: item.bottomLength,
      formality: item.formality,
      occasions: [...item.occasions],
      warmth: item.warmth,
      rainPolicy: item.rainPolicy,
      layerRoles: [...(item.layerRoles || [])],
      rainProtection: item.rainProtection,
      windProtection: item.windProtection,
      preference: item.preference,
      labels: [...item.labels],
      beltMode: item.beltMode || "",
      imageUrl: item.imageUrl || ""
    };
  }

  function snapshotOrItem(record, itemId) {
    return findItem(itemId) || record.itemSnapshots.find((item) => item.id === itemId) || { id: itemId, name: "Deleted item" };
  }

  function sortOutfitItems(items) {
    return [...items].sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category));
  }

  function displayOutfitItems(outfitOrItems) {
    const outfit = Array.isArray(outfitOrItems) ? { items: outfitOrItems, automaticLayerId: "" } : (outfitOrItems || { items: [] });
    const ranks = { top: 0, layer: 2, bottom: 3, belt: 4, socks: 5, shoes: 6, accessory: 7 };
    const rankOf = (item) => {
      if (item.id && item.id === outfit.shellId) return 2.5;
      if (item.id && (item.id === outfit.midId || item.id === outfit.automaticLayerId)) return 1;
      return ranks[item.category] ?? 8;
    };
    return (outfit.items || [])
      .map((item, index) => ({ item, index }))
      .sort((a, b) => {
        return rankOf(a.item) - rankOf(b.item) || a.index - b.index || String(a.item.id || "").localeCompare(String(b.item.id || ""));
      })
      .map((entry) => entry.item);
  }

  function uniqueItems(items) {
    const seen = new Set();
    return items.filter((item) => {
      if (!item || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }

  function sortItems(a, b) {
    const statusOrder = { available: 0, unavailable: 1, archived: 2 };
    if (a.status !== b.status) return (statusOrder[a.status] ?? 3) - (statusOrder[b.status] ?? 3);
    const categoryDiff = CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
    if (categoryDiff) return categoryDiff;
    return a.name.localeCompare(b.name);
  }

  function emptyItem() {
    const item = SmartCloset.createItem({
      name: "",
      category: "top",
      subtype: "other",
      primaryColor: "",
      secondaryColor: "",
      pattern: "solid",
      sleeveLength: "unspecified",
      bottomLength: "not_applicable",
      occasions: ["casual"],
      formality: 2,
      beltMode: "optional",
      warmth: "unspecified",
      rainPolicy: "unspecified",
      layerRoles: ["base"],
      rainProtection: "unspecified",
      windProtection: "unspecified",
      status: "available",
      preference: "neutral",
      labels: [],
      imageUrl: "",
      notes: "",
      legacyFallback: false,
      legacyMatching: {},
      review: { status: "reviewed", reasons: [], reviewedAt: new Date().toISOString() }
    });
    item.name = "";
    return item;
  }

  function findItem(itemId) {
    return appState.wardrobe.find((item) => item.id === itemId) || null;
  }

  function isAvailable(item) {
    return item?.status === "available";
  }

  function invalidateGenerationState(options = {}) {
    invalidateGenerationIndexes();
    rerollSession = createRerollSession();
    swapTargetItemId = null;
    swapInvoker = null;
    if (options.preserveCurrent) return;
    currentOutfit = null;
    resultState = "empty";
    logInProgress = false;
    trail = [];
    trailAt = -1;
  }

  function invalidateGenerationIndexes() {
    generationIndexes = null;
  }

  function openDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
  }

  function closeDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === "function") {
      try {
        dialog.close();
      } catch (error) {
        dialog.removeAttribute("open");
      }
    } else {
      dialog.removeAttribute("open");
    }
  }

  function resetDialogScroll(dialog) {
    if (!dialog) return;
    const ownerSelector = { itemDialog: "#itemForm", manualLogDialog: "#manualLogForm", swapDialog: "#swapDialogScroll" }[dialog.id];
    const scrollOwner = ownerSelector ? $(ownerSelector) : dialog;
    const reset = () => {
      scrollOwner.scrollTop = 0;
      dialog.scrollTop = 0;
      scrollOwner.scrollTo?.({ top: 0, left: 0, behavior: "auto" });
    };
    reset();
    window.requestAnimationFrame?.(reset);
  }

  function changedItemIds(previousItems, nextItems) {
    const previousIds = new Set((previousItems || []).map((item) => item.id));
    return (nextItems || []).filter((item) => !previousIds.has(item.id)).map((item) => item.id);
  }

  function describeDependentChanges(previousItems, nextItems) {
    if (!previousItems.length) return "";
    const previousBelt = previousItems.find((item) => item.category === "belt");
    const nextBelt = nextItems.find((item) => item.category === "belt");
    if (!previousBelt && nextBelt) return "Belt added to match the new bottoms.";
    if (previousBelt && !nextBelt) return "Belt removed to match the new bottoms.";
    if (previousBelt && nextBelt && previousBelt.id !== nextBelt.id) return "Belt updated to match the new bottoms.";
    return "";
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    window.addEventListener("load", () => {
      navigator.serviceWorker.register(`./sw.js?v=${APP_VERSION}`, { updateViaCache: "none" }).catch((error) => {
        console.info("Service worker registration skipped.", error);
      });
    });
  }

  function renderChip(label, tone = "") {
    if (!label) return "";
    const className = tone ? `chip ${tone}` : "chip";
    return `<span class="${className}">${escapeHtml(label)}</span>`;
  }

  function showToast(message, action = null) {
    const toast = $("#toast");
    $("#toastText").textContent = message;
    const button = $("#toastAction");
    button.hidden = !action;
    button.textContent = action?.label || "";
    button.onclick = action ? () => { toast.hidden = true; action.run(); } : null;
    toast.hidden = false;
    clearTimeout(showToast.timeoutId);
    showToast.timeoutId = setTimeout(() => { toast.hidden = true; }, action ? 6000 : 2400);
  }

  function parseCsv(value) {
    if (Array.isArray(value)) return toArray(value);
    return String(value || "")
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
  }

  function toArray(value) {
    if (Array.isArray(value)) {
      return value.map((part) => String(part).trim()).filter(Boolean);
    }
    return parseCsv(value);
  }

  function unique(values) {
    return [...new Set(values.filter(Boolean))];
  }

  function uniqueTags(values) {
    const seen = new Set();
    return toArray(values).filter((value) => {
      const normalized = normalizeTag(value);
      if (!normalized || seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
  }

  function normalizeTag(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
  }

  function normalizeOccasionToken(value) {
    const token = normalizeTag(value).replace(/[^a-z0-9]+/g, "");
    const aliases = {
      work: "work",
      office: "work",
      workoffice: "work",
      friday: "friday",
      fridayjeans: "friday",
      casual: "casual",
      date: "date",
      athletic: "athletic",
      exercise: "athletic",
      training: "athletic",
      gym: "gym",
      errands: "casual",
      gymerrands: "gym"
    };
    return aliases[token] || (OCCASIONS[value] ? value : "");
  }

  function validOccasion(value) {
    const normalized = normalizeOccasionToken(value);
    return OCCASIONS[normalized] ? normalized : "work";
  }

  function stringOr(value, fallback) {
    const text = String(value ?? "").trim();
    return text || fallback;
  }

  function clampNumber(value, min, max, fallback) {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.max(min, Math.min(max, Math.round(number)));
  }

  function nullableNumber(value, min, max) {
    if (value === null || value === undefined || String(value).trim() === "") return null;
    const number = Number(value);
    if (!Number.isFinite(number)) return null;
    return Math.max(min, Math.min(max, Math.round(number)));
  }

  function dateOnly(value) {
    if (!value) return "";
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return value;
    }
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function validDateOnly(value) {
    if (!value) return "";
    return dateOnly(value);
  }

  function daysSince(dateValue) {
    if (!dateValue) return null;
    const date = new Date(`${dateOnly(dateValue)}T00:00:00`);
    if (Number.isNaN(date.getTime())) return null;
    const today = new Date(`${dateOnly(new Date().toISOString())}T00:00:00`);
    return Math.max(0, Math.floor((today - date) / 86400000));
  }

  function formatShortDate(value) {
    return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(`${dateOnly(value)}T12:00:00`));
  }

  function formatLongDate(value) {
    const normalized = Insights?.normalizeHistoryDate(value, new Date());
    if (normalized && !normalized.valid) return "Invalid saved date";
    const date = normalized?.valid ? new Date(`${normalized.dateKey}T12:00:00`) : new Date(value);
    if (Number.isNaN(date.getTime())) return "Invalid saved date";
    return new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(date);
  }

  function capitalize(value) {
    const text = String(value || "");
    return text ? text[0].toUpperCase() + text.slice(1) : "";
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function escapeAttribute(value) {
    return escapeHtml(value);
  }

  function uid(prefix) {
    const random = Math.random().toString(36).slice(2, 9);
    return `${prefix}_${Date.now().toString(36)}_${random}`;
  }

  function sampleWardrobe() {
    const now = "2026-08-07T12:00:00.000Z";
    const make = (id, name, subtype, color, overrides = {}) => {
      const template = SmartCloset.SUBTYPE_TEMPLATES[subtype];
      return SmartCloset.createItem({
        id,
        name,
        ...template,
        primaryColor: color,
        secondaryColor: "",
        status: "available",
        preference: "neutral",
        labels: ["sample"],
        review: { status: "reviewed", reasons: [], reviewedAt: now },
        legacyFallback: false,
        legacyMatching: {},
        createdAt: now,
        updatedAt: now,
        ...overrides
      }, { now });
    };
    return [
      make("sample_white_tee", "White T-Shirt", "t-shirt", "White"),
      make("sample_blue_button_down", "Light Blue Button-Down", "button-down", "Light Blue"),
      make("sample_navy_polo", "Navy Polo", "polo", "Navy"),
      make("sample_gray_hoodie", "Gray Hoodie", "hoodie", "Gray"),
      make("sample_dark_jeans", "Dark Blue Jeans", "jeans", "Navy"),
      make("sample_khaki_chinos", "Khaki Chinos", "chinos", "Khaki"),
      make("sample_black_shorts", "Black Athletic Shorts", "athletic shorts", "Black"),
      make("sample_white_sneakers", "White Sneakers", "sneakers", "White"),
      make("sample_running_shoes", "Black Running Shoes", "athletic/running shoes", "Black"),
      make("sample_brown_dress_shoes", "Brown Dress Shoes", "dress shoes", "Brown"),
      make("sample_brown_belt", "Brown Dress Belt", "dress belt", "Brown"),
      make("sample_navy_socks", "Navy Dress Socks", "dress socks", "Navy")
    ];
  }

  if (window.__FIT_ROULETTE_TESTING__ === true) {
    window.__fitRouletteTest = {
      getState: () => {
        invalidateGenerationIndexes();
        return appState;
      },
      getInsightsState: () => ({
        range: insightsRange,
        compositionScope: insightsCompositionScope,
        coverage: insightsCoverageResult,
        evaluation: insightsEvaluationResult,
        fingerprint: insightsSourceFingerprint
      }),
      getCurrentOutfit: () => currentOutfit,
      getRerollSession: () => ({
        contextKey: rerollSession.contextKey,
        poolSize: rerollSession.poolSize,
        seen: [...rerollSession.seen],
        repeatsEnabled: rerollSession.repeatsEnabled,
        message: rerollSession.message,
        maxLayers: rerollSession.maxLayers
      }),
      getSignals: () => signals,
      getOutfits: (occasionId, buildAroundId = "") => Stylist.pick(stylistRequest(occasionId, buildAroundId)).outfits.map((outfit) => dressUp(outfit, occasionId, buildAroundId)),
      getDay: currentDay,
      whyLines,
      rejectOutfit,
      banOutfit,
      sendToWash,
      markClean,
      removePiece,
      undoLog,
      relearn,
      startNewDay,
      refreshReadyOutfit,
      usualOccasion,
      exportBackup,
      setActiveScreen,
      normalizeState,
      openItemDialog,
      closeItemDialog,
      requestEditorExit,
      isItemEditorDirty,
      updateBeforeUnloadGuard,
      saveItemFromEditor,
      collectItemFromForm,
      validateItem,
      validateItemIssues,
      renderValidationIssues,
      setColorControl,
      colorControlValue,
      updateSecondaryColorAvailability,
      relationshipCandidates,
      syncPairRelationships,
      matchesClosetSearch,
      suggestFromItemName,
      pickOutfit,
      validSwapChoices,
      swapChoiceReport,
      applySwapChoice,
      generationContextKey,
      displayOutfitItems,
      renderResult,
      lastItemWornDate,
      addHistoryRecord,
      similarItem,
      sampleWardrobe,
      changedItemIds,
      describeDependentChanges,
      removeOptionalBelt,
      removeAutomaticLayer,
      currentEffectiveContext,
      effectiveContextCommunication,
      refreshWeather,
      ensureAutomaticWeather,
      resolveAutomaticContextForGeneration,
      generateAndRender,
      disableAutomaticWeather,
      findLikelyDuplicate,
      duplicateIdentity,
      renderManualItemPicker,
      openManualLogDialog,
      saveManualLog,
      requestHistoryEditorExit,
      isHistoryEditorDirty,
      getManualSelectedItemIds: () => [...manualSelectedItemIds],
      renderGarmentTile,
      getWeatherRefreshState: () => weatherClient.refreshState?.() || {},
      protectedOriginals,
      preserveRecoveryPayload,
      logCurrentOutfit,
      getLoadIssue: () => loadIssue,
      isStorageWriteLocked: () => storageWriteLocked,
      importBackupText,
      renderInsights,
      runInsightsCoverage,
      runClosetEvaluation,
      readOnlyAnalysis,
      setContextSession(value) {
        // Same steps as changing a control in the weather sheet.
        contextSession = { ...contextSession, ...(value || {}) };
        handleGenerationContextChange();
        renderWeatherControls();
        repickQuietly();
      },
      setCurrentOutfit(outfit) {
        currentOutfit = outfit;
        resultState = outfit?.error ? "error" : (outfit ? "outfit" : "empty");
      },
      replaceState(raw) {
        appState = normalizeState(raw);
        signals = Signals.fresh();
        trail = [];
        trailAt = -1;
        invalidateGenerationIndexes();
        currentOutfit = null;
        resultState = "empty";
        logInProgress = false;
        rerollSession = createRerollSession();
        contextSession = createContextSession();
        weatherSessionFetchedAt = "";
        weatherClient.resetRefreshState?.();
        generationPromise = null;
        initializeGenerateOccasion();
        renderAll();
      }
    };
  }
})();
