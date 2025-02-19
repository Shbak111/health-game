import { useRef, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./CameraSetting.css";
import BackButton from "../../commons/button/BackButton";

const CameraSetting = () => {
  const navigate = useNavigate();
  const [accuracy, setAccuracy] = useState(null); // 운동 정확도 상태
  const [exerciseFrame, setExerciseFrame] = useState(null); // 웹캠 분석 이미지
  const [connectionStatus, setConnectionStatus] = useState("Disconnected");

  useEffect(() => {
    const ws = new WebSocket("ws://localhost:8000/ws");

    ws.onopen = () => {
      console.log("Exercise WebSocket Connected");
      setConnectionStatus("Connected");
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setAccuracy(data.overall_accuracy ||0 ); // 개수 하나의 정확도 수치 업데이트
        setExerciseFrame(`data:image/jpeg;base64,${data.image}`); // 분석된 웹캠 이미지 업데이트
      } catch (error) {
        console.error("Error parsing exercise data:", error);
      }
    };

    ws.onerror = (error) => {
      console.error("Exercise WebSocket error:", error);
      setConnectionStatus("Error");
    };

    ws.onclose = () => {
      console.log("Exercise WebSocket disconnected");
      setConnectionStatus("Disconnected");
    };

    return () => {
      if (ws) {
        ws.close();
      }
    };
  }, []);

  return (
    <div className="camera-setting-container">
      <BackButton locate="main" />

      <div className="camera-box">
        <h1 className="camera-title">화상 캠 테스트</h1>
        <p className="camera-instruction">
          • 정확한 동작 인지를 위해 예시 운동을 따라해보며 캠 위치를 조절하세요
        </p>

        <div className="video-container">
          {/* 운동 분석 화면 */}
          <div className="video-frame">
            {exerciseFrame ? (
              <img
                src={exerciseFrame}
                alt="Exercise Analysis"
                className="webcam-view"
              />
            ) : (
              <p>웹캠 데이터를 가져오는 중...</p>
            )}
            <p className="video-label">운동 분석 화면</p>
          </div>

          {/* 유튜브 예제 운동 */}
          <div className="video-frame">
            <iframe
              className="example-video"
              src="https://www.youtube.com/embed/3141MY-PIDs?start=10&autoplay=1&mute=1"
              title="예시 운동"
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            ></iframe>
            <p className="video-label">예시 운동</p>
          </div>
        </div>

        {/* 운동 정확도 표시 */}
        <div className="accuracy-display">
          <p>
            <strong>운동 정확도:</strong>{" "}
            <span>{accuracy ? `${accuracy}%` : "측정 중..."}</span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default CameraSetting;
