/* When a snippet has the keyboard, pass the slide keys back to the deck. */
addEventListener("keydown", e => { if (["PageDown", "PageUp", "Escape"].includes(e.key) && parent !== window) parent.postMessage({ key: e.key }, "*"); });
