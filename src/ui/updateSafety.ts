// Non-dialog work that must survive until its asynchronous operation finishes.
let held = 0;
let lastReleased = -Infinity;

export function holdUpdate() {
  held++;
  let released = false;
  return () => {
    if (!released) {
      released = true;
      held--;
      lastReleased = performance.now();
    }
  };
}

export function updateHeld() {
  return held > 0 || performance.now() - lastReleased < 1500;
}
