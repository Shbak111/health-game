import { useRef, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./CameraSetting.css";

const CameraSetting = () => {
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const [accuracy] = useState(96); // 예제 정확도 (추후 변경 가능)

  useEffect(() => {
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (error) {
        console.error("카메라 접근이 불가능합니다.", error);
      }
    };

    startCamera();
  }, []);

  return (
    <div className="camera-setting-container">
      <button className="back-button" onClick={() => navigate("/exerciseanalysis")}>⟲</button>

      <div className="camera-box">
        <h1 className="camera-title">화상 캠 테스트</h1>
        <p className="camera-instruction">
          • 정확한 동작 인지를 위해 예시 운동을 따라해보며 캠 위치를 조절하세요
        </p>

        <div className="video-container">
          {/* 내 화면 */}
          <div className="video-frame">
            <video ref={videoRef} autoPlay playsInline className="webcam-view"></video>
            <p className="video-label">나의 화면</p>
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

        <div className="accuracy-display">
          <p>
            <strong>운동 정확도</strong> <span>{accuracy}%</span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default CameraSetting;
