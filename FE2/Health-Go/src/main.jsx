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



const router = createBrowserRouter([
  {
    path: '/',
    element: <App />
  },
  {
    path:'/login',
    element: <Login />
  },
  {
    path:'/signup',
    element: <Signup /> 
  },
  {
    path:'/characterselect',
    element: <CharacterSelect />
  },
  {
    path:'/main',
    element: <MainPage />
  },
  {
    path:'/single',
    element: <SinglePlayPage />
  },
  {
    path:'/multi',
    element: <MultiPlayPage />
  },
  {
    path:'/ranking',
    element: <RankingPage />
  }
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
