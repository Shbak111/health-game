// import { StrictMode } from 'react';
// import { createRoot } from 'react-dom/client';
import * as ReactDOM from 'react-dom/client';
import * as React from 'react';
import {createBrowserRouter, RouterProvider} from 'react-router-dom';
import "./app/index.css";
import App from './app/App.jsx'
import Login from './features/auth/login/Login.jsx';
import Signup from './features/auth/signup/Signup.jsx'; 
import CharacterSelect from './features/auth/signup/CharacterSelect.jsx';
import MainPage from './features/main/MainPage.jsx';
import SinglePlayPage from './features/single/SinglePlayPage.jsx';
import MultiPlayPage from './features/multi/MultiPlayPage.jsx';
import RankingPage from './features/main/RankingPage.jsx';
import Profile from './features/auth/profile/Profile.jsx';
import CameraSetting from './features/main/CameraSetting.jsx';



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
    path:'/ranking',  // 랭핑 페이지
    element: <RankingPage />
  },
  {
    path:'/camera',  // 카메라 설정정 페이지
    element: <CameraSetting />
  },
  {
    path:'/profile',  // 프로필 페이지
    element: <Profile />
  },
])

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RouterProvider router={router} />
    {/* <App /> */}
  </React.StrictMode>
)

// createRoot(document.getElementById('root')).render(
//   <StrictMode>
//     <App />
//   </StrictMode>,
// )
