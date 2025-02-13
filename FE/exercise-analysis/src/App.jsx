import React, { useEffect, useRef, useState } from 'react';

function App() {
  const [socketConnected, setSocketConnected] = useState(false);
  const [imageSrc, setImageSrc] = useState(null);
  const [stage, setStage] = useState(null);
  const [repCount, setRepCount] = useState(0);
  const [currentStageAccuracy, setCurrentStageAccuracy] = useState(null);
  const [overallAccuracy, setOverallAccuracy] = useState(null);
  const [finalMessage, setFinalMessage] = useState("");
  const [selectedExercise, setSelectedExercise] = useState("SQUAT");

  const wsRef = useRef(null);

  useEffect(() => {
    const ws = new WebSocket("ws://localhost:8000/ws");
    wsRef.current = ws;

    ws.onopen = () => {
      console.log("WebSocket connected");
      setSocketConnected(true);
      // 초기 운동 종류 전송
      ws.send(JSON.stringify({ exerciseType: selectedExercise }));
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);

      if (data.final_message) {
        setFinalMessage(data.final_message);
        setRepCount(data.rep_count || 0);
        if (data.overall_accuracy !== undefined) {
          setOverallAccuracy(data.overall_accuracy ? data.overall_accuracy.toFixed(2) : "0.00");
        }
        return;
      }

      if (data.image) {
        setImageSrc("data:image/jpeg;base64," + data.image);
      }
      if (data.stage !== undefined) {
        setStage(data.stage);
      }
      if (data.rep_count !== undefined) {
        setRepCount(data.rep_count);
      }
      if (data.current_stage_accuracy !== undefined) {
        setCurrentStageAccuracy(data.current_stage_accuracy.toFixed(2));
      }
      if (data.overall_accuracy !== undefined && data.overall_accuracy !== null) {
        setOverallAccuracy(data.overall_accuracy.toFixed(2));
      }
    };

    ws.onclose = () => {
      console.log("WebSocket closed");
      setSocketConnected(false);
    };

    return () => {
      ws.close();
    };
  }, []);

  const handleExerciseChange = (e) => {
    const newExercise = e.target.value;
    setSelectedExercise(newExercise);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ exerciseType: newExercise }));
    }
  };

  return (
    <div style={{ padding: '20px' }}>
      <h1>실시간 운동 분석</h1>
      
      <div style={{ marginBottom: '20px' }}>
        <label htmlFor="exercise-select">운동 종류 선택: </label>
        <select id="exercise-select" value={selectedExercise} onChange={handleExerciseChange}>
          <option value="BURPEE">BURPEE</option>
          <option value="JUMP_SQUAT">JUMP SQUAT</option>
          <option value="JUMPING_JACK">JUMPING JACK</option>
          <option value="PUSH_UP">PUSH UP</option>
          <option value="DEADLIFT">DEADLIFT</option>
          <option value="LUNGE">LUNGE</option>
          <option value="PLANK">PLANK</option>
          <option value="SQUAT">SQUAT</option>
          <option value="KNEE_UP">KNEE UP</option>
          <option value="MOUNTAIN_CLIMBER">MOUNTAIN CLIMBER</option>
        </select>
      </div>
      
      {socketConnected ? (
        <p style={{ color: 'green' }}>WebSocket 연결됨</p>
      ) : (
        <p style={{ color: 'red' }}>WebSocket 연결 안 됨</p>
      )}

      {finalMessage ? (
        <div style={{ marginTop: '20px', color: 'blue' }}>
          <h2>{finalMessage}</h2>
          <p>최종 개수: {repCount}</p>
          <p>평균 정확도: {overallAccuracy ? `${overallAccuracy}%` : '-'}</p>
        </div>
      ) : (
        <div>
          <p>현재 단계: {stage}</p>
          <p>현재까지 수행 개수: {repCount}</p>
          <p>현재 단계 정확도: {currentStageAccuracy ? `${currentStageAccuracy}%` : '-'}</p>
          <p>전체 평균 정확도: {overallAccuracy ? `${overallAccuracy}%` : '-'}</p>
          <div style={{ marginTop: '20px' }}>
            {imageSrc ? (
              <img
                src={imageSrc}
                alt="Annotated Pose"
                style={{ width: '480px', border: '1px solid #ccc' }}
              />
            ) : (
              <p>웹캠 이미지를 받아오는 중...</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;