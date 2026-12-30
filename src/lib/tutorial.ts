const KEY = "prayerx_tutorial_done";

let openFlag = false;
let seenThisSession = false;

export function tutorialIsOpen() {
  return openFlag;
}

export function setTutorialOpenFlag(open: boolean) {
  openFlag = open;
}

export function tutorialDone() {
  if (seenThisSession) return true;
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function markTutorialDone() {
  seenThisSession = true;
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    /* private mode */
  }
}

export function replayTutorial() {
  seenThisSession = false;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new CustomEvent("prayerx-tutorial-replay"));
}
