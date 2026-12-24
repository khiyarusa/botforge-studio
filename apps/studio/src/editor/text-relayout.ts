export interface RelayoutWorkspace {
  render: () => void;
  resize?: () => void;
  getAllBlocks: (ordered?: boolean) => Array<{ render: () => void }>;
}

/**
 * requires: getWorkspace returns the mounted workspace (or null after unmount).
 * ensures: fonts settling, locale/theme remount, viewport and zoom layout
 * changes re-measure every block label and chrome once on the next frame;
 * cleanup removes every listener and cancels pending work.
 */
export function observeTextRelayout(getWorkspace: () => RelayoutWorkspace | null): () => void {
  let disposed = false;
  let frame = 0;
  const run = () => {
    if (disposed || frame) return;
    const workspace = getWorkspace();
    if (!workspace) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      if (disposed) return;
      for (const block of workspace.getAllBlocks(false)) block.render();
      workspace.render();
      workspace.resize?.();
    });
  };
  const fonts = document.fonts;
  fonts?.ready.then(run);
  fonts?.addEventListener?.("loadingdone", run);
  window.addEventListener("resize", run);
  run();
  return () => {
    disposed = true;
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    fonts?.removeEventListener?.("loadingdone", run);
    window.removeEventListener("resize", run);
  };
}
