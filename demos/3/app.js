"use strict";
(() => {
  const screen = document.getElementById("screen"), where = document.getElementById("where"), menu = document.getElementById("menu"), menuBtn = document.getElementById("menuBtn");
  let current = null;

  function route() {
    const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    let name = parts[0] || "";
    if (!name) name = (matchMedia("(max-width: 700px)").matches && localStorage.getItem("kingdom.view") !== "map") ? "phone" : "map";
    if (name === "map") localStorage.removeItem("kingdom.view");
    const S = K.screens[name] || K.screens.map, args = parts.slice(1);
    if (current && current.unmount) current.unmount();
    K.unpop(); menu.hidden = true; menuBtn.setAttribute("aria-expanded", "false");
    screen.replaceChildren(); screen.className = "screen-" + name;
    current = S;
    const title = S.title(args);
    where.replaceChildren();
    if (S !== K.screens.map) { const a = K.el("a", null, "World"); a.href = "#/"; where.append(a, K.el("span", "sep", " › ")); }
    where.append(K.el("span", null, title));
    document.title = "Kingdom · " + title;
    Promise.resolve(S.mount(screen, args)).catch(e => { if (e.message !== "signed out") screen.append(K.empty("This screen couldn't load", e.message)); });
  }

  menuBtn.onclick = () => K.realm();  // the realm sheet (realm.js)
  document.getElementById("homeBtn").onclick = () => { localStorage.setItem("kingdom.view", "map"); location.hash = "#/map"; };
  menu.addEventListener("click", e => { if (e.target.closest("a")) menu.hidden = true; });
  addEventListener("hashchange", route);

  K.refresh().then(route); K.start();
})();
