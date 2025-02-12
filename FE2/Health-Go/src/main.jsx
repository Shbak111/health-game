// import { StrictMode } from 'react';
// import { createRoot } from 'react-dom/client';
import * as ReactDOM from 'react-dom/client';
// import * as React from 'react';
import {createBrowserRouter, RouterProvider} from 'react-router-dom';
import "./app/index.css";
import { Provider } from "react-redux";
import store from "./app/store.js"; // Redux store 추가
import App from './app/App.jsx'
import Login from './features/auth/login/Login.jsx';
import Signup from './features/auth/signup/Signup.jsx'; 
import CharacterSelect from './features/auth/signup/CharacterSelect.jsx';
import MainPage from './features/main/MainPage.jsx';
import SinglePlayPage from './features/game/single/SinglePlayPage.jsx';
import MultiPlayPage from './features/game/multi/MultiPlayPage.jsx';
import RankingPage from './features/main/RankingPage.jsx';
import Profile from './features/auth/profile/Profile.jsx';
import CameraSetting from './features/main/CameraSetting.jsx';
import StageMode from './features/game/single/StageMode.jsx';
import ChallengeMode from './features/game/single/ChallengeMode.jsx';
import SingleGamePlay from './features/game/single/SingleGamePlay.jsx';
import ExerciseAnalysis from './features/main/ExerciseAnalysis.jsx';
import PasswordUpdate from './features/auth/profile/PasswordUpdate.jsx';
import CharacterUpdate from './features/auth/profile/CharacterUpdate.jsx';
import GameExample from './features/game/single/GameExample.jsx';
import WaitingRoom from './features/game/multi/WaitingRoom.jsx';  // .jsx 확장자 추가
import MultiIngamePlay from './features/game/multi/MultiIngamePlay.jsx';



const router = createBrowserRouter([
  {
    path: '/',  // 시작 페이지
    element: <App />
  },
  {
    path:'/login',  // 로그인 페이지
    element: <Login />
  },
  {
    path:'/signup',   // 회원가입 페이지
    element: <Signup /> 
  },
  {
    path:'/characterselect',  // 캐릭터 설정 페이지
    element: <CharacterSelect />
  },
  {
    path:'/main',   // 메인 페이지
    element: <MainPage />
  },
  {
    path:'/single', // 싱글 페이지 로비
    element: <SinglePlayPage />
  },
  {
    path:'/multi',  // 멀티 페이지 로비
    element: <MultiPlayPage />
  },
  {
    path: '/multi-ingame',
    element: <MultiIngamePlay />
  },
  {
    path: '/multi-wait',
    element: <WaitingRoom />
  },
  {
    path:'/ranking',  // 랭킹 페이지
    element: <RankingPage />
  },
  {
    path:'/camera',  // 카메라 설정 페이지
    element: <CameraSetting />
  },
  {
    path:'/profile',  // 프로필 페이지
    element: <Profile />
  },
  {
    path:'/characterupdate',  // 캐릭터 변경 페이지
    element: <CharacterUpdate />
  },
  {
    path:'/passwordupdate', // 회원 정보 수정 페이지
    element: <PasswordUpdate />
  },
  {
    path:'/stage-mode',  // 스테이지 모드 페이지
    element: <StageMode />
  },
  {
    path:'/challenge-mode',  // 챌린지 모드 페이지
    element: <ChallengeMode />
  },
  {
    path:'/singlegameplay', // 싱글 플레이 게임 화면
    element: <SingleGamePlay />
  },
  {
    path:'/exerciseanalysis', // 운동 페이지
    element: <ExerciseAnalysis />
  },
  {
    path:'/gameexample',  // 애니메이션 연습용 페이지
    element: <GameExample />
  }
])

ReactDOM.createRoot(document.getElementById('root')).render(
  <Provider store={store}>
    <RouterProvider router={router} />
  </Provider>
  
)

// createRoot(document.getElementById('root')).render(
//   <StrictMode>
//     <App />
//   </StrictMode>,
// )
