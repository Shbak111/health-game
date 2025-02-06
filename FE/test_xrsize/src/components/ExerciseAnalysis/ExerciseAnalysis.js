import React, { useEffect, useState } from 'react';
import './ExerciseAnalysis.css';

function ExerciseAnalysis() {
  const [analysisData, setAnalysisData] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('Disconnected');

  useEffect(() => {
    const ws = new WebSocket('ws://localhost:8000/ws');

    ws.onopen = () => {
      console.log('Exercise Analysis WebSocket Connected');
      setConnectionStatus('Connected');
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setAnalysisData(data);
      } catch (error) {
        console.error('Error parsing exercise data:', error);
      }
    };

    ws.onerror = (error) => {
      console.error('Exercise WebSocket error:', error);
      setConnectionStatus('Error');
    };

    ws.onclose = () => {
      console.log('Exercise WebSocket disconnected');
      setConnectionStatus('Disconnected');
    };

    return () => {
      if (ws) {
        ws.close();
      }
    };
  }, []);

  return (
    <div className="exercise-analysis">
      <div className="exercise-status">
        WebSocket Status: {connectionStatus}
      </div>
      
      {analysisData ? (
        <div className="exercise-content">
          <div className="exercise-video">
            <img 
              src={`data:image/jpeg;base64,${analysisData.image}`} 
              alt="Exercise frame" 
            />
          </div>
          
          <div className="exercise-data">
            <div className="exercise-angles">
              <h3>Joint Angles</h3>
              {Object.entries(analysisData.current_angles).map(([angle, value]) => (
                <div key={angle} className="exercise-angle-item">
                  <span>{angle}:</span>
                  <span>{value.toFixed(2)}°</span>
                </div>
              ))}
            </div>
            
            <div className="exercise-accuracy">
              <h3>Movement Accuracy</h3>
              <div className="accuracy-value">
                {analysisData.angle_accuracy.toFixed(2)}%
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="exercise-loading">
          Connecting to exercise analysis server...
        </div>
      )}
    </div>
  );
}

export default ExerciseAnalysis;