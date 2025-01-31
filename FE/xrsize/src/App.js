import React from 'react';
import './App.css';
import PoseDetection from './components/PoseDetection';
import WebSocketComponent from './components/websocket/WebSocketComponent';

function App() {
  return (
      <div className="App">
        <h1>XR Size</h1>
        <PoseDetection />
        {/* <WebSocketComponent /> */}
      </div>
  );
}

export default App;