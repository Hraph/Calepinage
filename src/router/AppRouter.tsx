import { Route, Routes } from 'react-router-dom';
import { SimulatorPage } from '../pages/SimulatorPage';

/** Application routes. One page today; structure ready for more. */
export function AppRouter(): JSX.Element {
  return (
    <Routes>
      <Route path="/" element={<SimulatorPage />} />
    </Routes>
  );
}
