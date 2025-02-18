import { useRef, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./CameraSetting.css";
import BackButton from "../../commons/button/BackButton";

const CameraSetting = () => {
  const navigate = useNavigate();
  const [accuracy, setAccuracy] = useState(null); // 운동 정확도 상태
  const [exerciseFrame, setExerciseFrame] = useState(null); // 서버에서 받은 분석 이미지
  const [connectionStatus, setConnectionStatus] = useState("Disconnected");
  const videoRef = useRef(null); // 웹캠 video ref
  const canvasRef = useRef(null); // 프레임 캡처용 canvas ref

  useEffect(() => {
    // 웹캠 스트림 설정
    navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      .then((stream) => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      })
      .catch((err) => console.error("Error accessing webcam: ", err));

    const ws = new WebSocket("wss://i12e202.p.ssafy.io/ws");

    ws.onopen = () => {
      console.log("Exercise WebSocket Connected");
      setConnectionStatus("Connected");
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        // 서버에서 보내는 정확도는 current_stage_accuracy 혹은 overall_accuracy로 가정
        if (data.current_stage_accuracy !== undefined) {
          setAccuracy(data.current_stage_accuracy.toFixed(2));
        }
        // 서버 분석 결과 이미지 업데이트
        if (data.image) {
          setExerciseFrame(`data:image/jpeg;base64,${data.image}`);
        }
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

    // 주기적으로 프레임 캡처 후 서버로 전송 (약 15fps)
    const sendFrame = () => {
      if (ws.readyState === WebSocket.OPEN && videoRef.current && canvasRef.current) {
        const ctx = canvasRef.current.getContext("2d");
        // 비디오의 현재 프레임을 캔버스에 그림 (캔버스 크기는 비디오와 동일)
        canvasRef.current.width = videoRef.current.videoWidth;
        canvasRef.current.height = videoRef.current.videoHeight;
        ctx.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);
        // 캔버스 내용을 base64 문자열로 변환 ('data:image/jpeg;base64,' 제거)
        const dataUrl = canvasRef.current.toDataURL("image/jpeg");
        const base64Image = dataUrl.split(",")[1];
        // 서버에 프레임 전송
        ws.send(JSON.stringify({ frame: base64Image }));
      }
    };

    const frameInterval = setInterval(sendFrame, 66); // 약 15fps

    return () => {
      clearInterval(frameInterval);
      if (ws) ws.close();
      // 스트림 정리
      if (videoRef.current && videoRef.current.srcObject) {
        const tracks = videoRef.current.srcObject.getTracks();
        tracks.forEach((track) => track.stop());
      }
    };
  }, []);

  return (
    <div className="camera-setting-container">
      <BackButton 
        locate="main"
      />

      <div className="camera-box">
        <h1 className="camera-title">화상 캠 테스트</h1>
        <p className="camera-instruction">
          • 정확한 동작 인지를 위해 예시 운동을 따라해보며 캠 위치를 조절하세요
        </p>

        <div className="video-container">
          {/* 서버 분석 결과 운동 분석 화면 */}
          <div className="video-frame">
            {exerciseFrame ? (
              <img src={exerciseFrame} alt="Exercise Analysis" className="webcam-view" />
            ) : (
              <p>분석된 웹캠 데이터를 가져오는 중...</p>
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
            <strong>운동 정확도:</strong> <span>{accuracy ? `${accuracy}%` : "측정 중..."}</span>
          </p>
          <p>
            <strong>연결 상태:</strong> <span>{connectionStatus}</span>
          </p>
        </div>

        {/* 로컬 웹캠 미리보기 (숨김 가능) */}
        <video ref={videoRef} style={{ display: "none" }} />
        <canvas ref={canvasRef} style={{ display: "none" }} />
      </div>
    </div>
  );
};

export default CameraSetting;
