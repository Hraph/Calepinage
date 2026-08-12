import { PlankControls } from './PlankControls';
import { PoseControls } from './PoseControls';
import { OptimizePanel } from './OptimizePanel';

/**
 * Step 2 of the wizard ("Réglage de la pose") — the material and laying settings
 * that used to live in the sidebar drawer, laid out as a responsive grid.
 */
export function PoseStep(): JSX.Element {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
        gap: 18,
        alignItems: 'start',
        maxWidth: 1100,
        margin: '0 auto',
      }}
    >
      <PlankControls />
      <PoseControls />
      <OptimizePanel />
    </div>
  );
}
