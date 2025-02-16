import { createBrowserRouter } from 'react-router-dom';
import App from '../App';
import MainPage from '../features/main/MainPage'
import SinglePlayMode from '../features/game/single/SinglePlayPage';
import MultiPlayPage from '../features/game/multi/MultiPlayPage';
// ... other imports

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      {
        path: '', 
        element: <MainPage />,
      },
      {
        path: 'single',
        element: <SinglePlayMode />, // <-- 추가
      },
      {
        path: 'multi',
        element: <MultiPlayPage />,
      },
      {
        path: 'stage-mode',
        element: <StageMode />, // 예: 스테이지 모드 컴포넌트
      },
      {
        path: 'challenge-mode',
        element: <ChallengeMode />, // 예: 챌린지 모드 컴포넌트
      },
    ],
  },
]);

export default router; 