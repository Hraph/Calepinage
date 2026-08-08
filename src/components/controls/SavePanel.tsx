import { StorageService } from '../../services/StorageService';
import { usePlanStore } from '../../store/usePlanStore';

const storage = new StorageService();

/** Shows the auto-save status and lets the user erase the saved plan. */
export function SavePanel(): JSX.Element {
  const saveStatus = usePlanStore((s) => s.saveStatus);
  const setSaveStatus = usePlanStore((s) => s.setSaveStatus);

  const onWipe = async (): Promise<void> => {
    await storage.wipe();
    setSaveStatus("Sauvegarde effacée — recharge la page pour repartir des valeurs d'usine");
  };

  return (
    <fieldset>
      <legend>Sauvegarde</legend>
      <div style={{ fontSize: 11, color: 'var(--dim)', letterSpacing: '.08em', marginBottom: 9 }}>{saveStatus}</div>
      <button style={{ width: '100%' }} onClick={() => void onWipe()}>
        Effacer la sauvegarde
      </button>
    </fieldset>
  );
}
