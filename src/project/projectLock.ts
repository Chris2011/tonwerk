/** Claims a project for this tab: gives back how to let go of it, or undefined when another tab has it. */
export type ClaimProject = (id: string) => Promise<(() => void) | undefined>;

/** How long to wait for a project: after a reload the page before may still hold it for a moment. */
const WAIT_MS = 1000;

/**
 * One tab per project: two would overwrite each other's changes without a word. A browser without Web Locks (or a page
 * without https) claims everything – there it is as it was.
 */
export const claimProject: ClaimProject = (id) =>
  new Promise((resolve) => {
    if (!navigator.locks) {
      resolve(() => {});
      return;
    }
    navigator.locks
      .request(
        `tonwerk-project-${id}`,
        { signal: AbortSignal.timeout(WAIT_MS) },
        // held until it is let go of, or the tab closes
        () => new Promise<void>((release) => resolve(release)),
      )
      .catch(() => resolve(undefined));
  });
