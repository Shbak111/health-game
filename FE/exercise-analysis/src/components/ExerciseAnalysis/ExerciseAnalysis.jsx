import { useEffect, useState } from 'react';
import styles from './ExerciseAnalysis.module.css';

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
    <div className={styles.exerciseAnalysis}>
      <div className={styles.exerciseStatus}>
        WebSocket Status: {connectionStatus}
      </div>
      
      {analysisData ? (
        <div className={styles.exerciseContent}>
          <div className={styles.exerciseVideo}>
            <img 
              src={`data:image/jpeg;base64,${analysisData.image}`} 
              alt="Exercise frame" 
            />
          </div>
          
          <div className={styles.exerciseData}>
            <div className={styles.exerciseAngles}>
              <h3>Joint Angles</h3>
              {Object.entries(analysisData.current_angles).map(([angle, value]) => (
                <div key={angle} className={styles.exerciseAngleItem}>
                  <span>{angle}:</span>
                  <span>{value.toFixed(2)}°</span>
                </div>
              ))}
            </div>
            
            <div className={styles.exerciseAccuracy}>
              <h3>Movement Accuracy</h3>
              <div className={styles.accuracyValue}>
                {analysisData.angle_accuracy.toFixed(2)}%
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className={styles.exerciseLoading}>
          Connecting to exercise analysis server...
        </div>
      )}
    </div>
  );
}

export default ExerciseAnalysis;