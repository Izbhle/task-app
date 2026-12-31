// Non-dialog work that must survive until its asynchronous operation finishes.
// The short settling interval also covers rendering the resulting dialog/undo.
export function createUpdateHold(now = () => performance.now()) {
  let held = 0;
  let lastReleased = -Infinity;
  return {
    hold() {
      held++;
      let released = false;
      return () => {
        if (!released) {
          released = true;
          held--;
          lastReleased = now();
        }
      };
    },
    blocked() {
      return held > 0 || now() - lastReleased < 1500;
    },
  };
}

const operations = createUpdateHold();
export const holdUpdate = operations.hold;
export const updateHeld = operations.blocked;
