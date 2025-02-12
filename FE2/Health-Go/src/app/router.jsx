import { createBrowserRouter } from 'react-router-dom';
import App from '../App';
import MultiPlayPage from '../features/game/multi/MultiPlayPage';
// ... other imports

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      // ... other routes ...
      {
        path: 'multi',
        element: <MultiPlayPage />,
      },
    ],
  },
]);

export default router; 