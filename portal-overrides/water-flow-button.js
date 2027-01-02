(() => {
  const style = document.createElement("style");
  style.id = "npc-water-flow-button-styles";
  style.textContent = `
    .npc-water-flow-button {
      position: relative !important;
      isolation: isolate !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      min-height: 44px !important;
      padding: 11px 23px !important;
      border: 1px solid rgba(35, 164, 211, .48) !important;
      border-radius: 999px !important;
      background: linear-gradient(110deg, #eafaff, #c9f2ff 48%, #e9fbff) !important;
      color: #075078 !important;
      font-weight: 700 !important;
      text-decoration: none !important;
      box-shadow: 0 5px 16px rgba(23, 148, 196, .16), inset 0 1px 0 rgba(255,255,255,.95) !important;
      overflow: hidden !important;
      isolation: isolate !important;
      transition: transform .2s ease, box-shadow .2s ease !important;
    }
    .npc-water-flow-button::before {
      content: "" !important;
      position: absolute !important;
      z-index: -1 !important;
      inset: -55% -35% !important;
      pointer-events: none !important;
      border-radius: 45% !important;
      background:
        radial-gradient(ellipse at 18% 48%, rgba(255,255,255,.94) 0 4%, transparent 17%),
        radial-gradient(ellipse at 43% 55%, rgba(75,211,246,.48) 0 8%, transparent 27%),
        radial-gradient(ellipse at 70% 42%, rgba(255,255,255,.9) 0 5%, transparent 19%),
        radial-gradient(ellipse at 86% 62%, rgba(34,177,222,.34) 0 9%, transparent 25%),
        linear-gradient(105deg, rgba(116,225,255,.12), rgba(255,255,255,.7), rgba(70,201,239,.2));
      background-size: 180% 180%;
      animation: npcWaterDrift 6s ease-in-out infinite alternate;
      opacity: .95;
    }
    .npc-water-flow-button::after {
      content: "" !important;
      position: absolute !important;
      z-index: -1 !important;
      inset: 3px !important;
      pointer-events: none !important;
      border-radius: inherit !important;
      border-top: 1px solid rgba(255,255,255,.85) !important;
      box-shadow: inset 0 -5px 12px rgba(39,174,216,.12) !important;
    }
    .npc-water-flow-button:hover {
      transform: translateY(-1px) !important;
      box-shadow: 0 8px 20px rgba(23,148,196,.23), inset 0 1px 0 rgba(255,255,255,.95) !important;
    }
    .npc-water-flow-button:focus-visible {
      outline: 3px solid rgba(17,139,190,.4) !important;
      outline-offset: 3px !important;
    }
    @keyframes npcWaterDrift {
      0% { transform: translate3d(-5%, -2%, 0) rotate(-3deg); background-position: 0% 45%; }
      50% { transform: translate3d(2%, 2%, 0) rotate(2deg); background-position: 55% 55%; }
      100% { transform: translate3d(5%, -1%, 0) rotate(-2deg); background-position: 100% 45%; }
    }
    @media (prefers-reduced-motion: reduce) {
      .npc-water-flow-button::before { animation: none !important; }
      .npc-water-flow-button { transition: none !important; }
    }
  `;
  document.head.appendChild(style);

  const label = "fill a new form";
  function applyWaterButton(root = document) {
    const candidates = root.querySelectorAll
      ? root.querySelectorAll("a, button, [role='button']")
      : [];
    candidates.forEach(element => {
      if ((element.textContent || "").replace(/\\s+/g, " ").trim().toLowerCase() === label) {
        element.classList.add("npc-water-flow-button");
      }
    });
  }

  function start() {
    applyWaterButton();
    const observer = new MutationObserver(records => {
      for (const record of records) {
        record.addedNodes.forEach(node => {
          if (node.nodeType === 1) {
            if (node.matches?.("a, button, [role='button']") &&
                (node.textContent || "").replace(/\\s+/g, " ").trim().toLowerCase() === label) {
              node.classList.add("npc-water-flow-button");
            }
            applyWaterButton(node);
          }
        });
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }


  // Reinitialize the application after the reset handler clears the draft.
  document.addEventListener("click", event => {
    const button = event.target?.closest?.("a, button, [role=\"button\"]");
    if (!button || (button.textContent || "").replace(/\\s+/g, " ").trim().toLowerCase() !== label) return;
    window.setTimeout(() => window.location.reload(), 450);
  }, true);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();