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
