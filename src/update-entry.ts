import { upgrade } from "./updates.ts";
const notice = document.querySelector("p")!;
const retry = document.querySelector("button")!;
async function openGame() {
  retry.disabled = true;
  // Legacy launchers may be controlled by an older cache. Never touch their saves.
  await upgrade(
    null,
    (text) => {
      notice.textContent = text;
    },
    async () => {},
    new AbortController(),
  );
  retry.disabled = false;
}
retry.onclick = openGame;
void openGame();
