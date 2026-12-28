import { ControlButton, Controls } from "@xyflow/react";

/** The buttons at the canvas's lower left: Clean up, then zoom and fit. The same on every canvas. */
export function CanvasControls({ cleanUp, disabled }: { cleanUp: () => void; disabled?: boolean }) {
  return (
    <>
      <Controls className="sg-clean-up" aria-label="Arrange" showZoom={false} showFitView={false} showInteractive={false}>
        <ControlButton onClick={cleanUp} disabled={disabled} title={disabled ? "Clean up arranges the whole diagram, so it isn’t available now" : "Clean up: arrange the cards and route their connections"} aria-label="Clean up">
          <svg aria-hidden="true" viewBox="0 0 24 24" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 20L14 10 M17 2v6 M14 5h6 M20 12v4 M18 14h4 M8 3v4 M6 5h4" />
          </svg>
        </ControlButton>
      </Controls>
      <Controls showInteractive={false} fitViewOptions={{ padding: 0.16, maxZoom: 1, duration: 240 }} />
    </>
  );
}
