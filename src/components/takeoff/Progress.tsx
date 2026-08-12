import { computeProgress } from '../../domain/progress';
import { usePlanStore } from '../../store/usePlanStore';
import { Metre, Row } from './takeoff.styles';
import type { LayoutResult } from '../../types/engine';

/** Running "laid vs remaining" tally, fed by validated (green) rows. */
export function Progress({ d }: { d: LayoutResult }): JSX.Element {
  const laid = usePlanStore((s) => s.laid);
  const validated = usePlanStore((s) => s.validated);
  const unlockAll = usePlanStore((s) => s.unlockAll);
  const p = computeProgress(d, laid, validated);
  // Only count validated names that still map to an existing row.
  const neutralCount = d.rows.filter((r) => validated.includes(r.name)).length;

  const restRows = p.totalRows - p.posedRows;
  const restArea = Math.max(0, p.totalArea - p.laidArea);
  const restBoards = p.totalBoards - p.laidBoards;

  return (
    <Metre>
      <h2>Avancement de la pose</h2>
      <Row>
        <span>Posés</span>
        <span className="ok">
          {p.posedRows} rang{p.posedRows > 1 ? 's' : ''} · {p.laidArea.toFixed(2)} m² · {p.laidBoards} lame
          {p.laidBoards > 1 ? 's' : ''}
          {neutralCount > 0 && ` (dont ${neutralCount} hors stock)`}
        </span>
      </Row>
      <Row>
        <span>Restants</span>
        <span>
          {restRows} rang{restRows > 1 ? 's' : ''} · {restArea.toFixed(2)} m² · {restBoards} lame
          {restBoards > 1 ? 's' : ''}
        </span>
      </Row>
      <div className="notes">
        <p>Double-clique une lame pour ajuster sa taille, puis « Poser ✓ » pour la valider (figée, comptée ici).</p>
        {p.posedRows > 0 && (
          <button
            onClick={() => {
              if (window.confirm(`Remettre à zéro l'avancement ? Les ${p.posedRows} rang${p.posedRows > 1 ? 's' : ''} posé${p.posedRows > 1 ? 's' : ''} seront déverrouillés et leur taille redeviendra modifiable.`)) {
                unlockAll();
              }
            }}
            style={{ marginTop: 4 }}
          >
            Remettre à zéro l'avancement
          </button>
        )}
      </div>
    </Metre>
  );
}
