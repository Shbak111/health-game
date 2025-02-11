// src/components/WebRTCComponent.jsx
import { useState, useEffect, useRef } from "react";
import * as tf from "@tensorflow/tfjs";
import * as poseDetection from "@tensorflow-models/pose-detection";
import "@tensorflow/tfjs-backend-webgl";

const WebRTCComponent = () => {
  // 상태 변수들
  const [log, setLog] = useState([]); // 로그 메시지 저장
  const [connectionState, setConnectionState] = useState("Disconnected");
  const [selectedExercise, setSelectedExercise] = useState("squat"); // 기본 운동 (영어)
  
  // Ref 변수들
  const peerConnectionRef = useRef(null);
  const dataChannelRef = useRef(null);
  const videoRef = useRef(null);
  const detectorRef = useRef(null);

  // 지원하는 운동 목록 (영어)
  const exerciseTypes = [
    "plank",
    "burpee",
    "jump squat",
    "jumping jack",
    "pushup",
    "deadlift",
    "lunge",
    "squat",
    "mountain climber",
    "knee up"
  ];

  // 로그 메시지 추가 함수
  const addLog = (message) => {
    setLog((prev) => [...prev, message]);
  };

  // 운동 종류 업데이트 메시지 전송 함수 (DataChannel이 열려있을 경우)
  const sendExerciseType = () => {
    if (dataChannelRef.current && dataChannelRef.current.readyState === "open") {
      const message = { exercise_type: selectedExercise };
      dataChannelRef.current.send(JSON.stringify(message));
      addLog("Sent exercise type update: " + JSON.stringify(message));
    }
  };

  // 테스트 메시지 전송 함수 (예시: 프레임 데이터 전송)
  const sendTestMessage = () => {
    if (dataChannelRef.current && dataChannelRef.current.readyState === "open") {
      const message = {
        frame_accuracy: 85.5,
        current_angles: { knee_angle: 125, hip_angle: 155 },
        exercise_complete: true,
      };
      dataChannelRef.current.send(JSON.stringify(message));
      addLog("Sent test message: " + JSON.stringify(message));
    } else {
      addLog("Data channel is not open yet.");
    }
  };

  useEffect(() => {
    // 초기화: 웹캠, TensorFlow.js, 모델 로드
    async function initWebcamAndModel() {
      try {
        // TensorFlow.js가 준비될 때까지 대기
        await tf.ready();
        // 백엔드를 명시적으로 "webgl"로 설정
        await tf.setBackend("webgl");
        addLog("TensorFlow backend is ready and set to WebGL.");

        // 웹캠 스트림 얻기
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
        addLog("Webcam stream acquired.");

        // Pose Detection 모델 로드 (예: MoveNet SINGLEPOSE_LIGHTNING)
        const detector = await poseDetection.createDetector(
          poseDetection.SupportedModels.MoveNet,
          { modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING }
        );
        detectorRef.current = detector;
        addLog("Pose detection model loaded.");
      } catch (error) {
        addLog("Error during initialization: " + error);
        console.error(error);
      }
    }

    initWebcamAndModel();

    // RTCPeerConnection 및 DataChannel 설정
    const pc = new RTCPeerConnection();
    peerConnectionRef.current = pc;
    const dc = pc.createDataChannel("data");
    dataChannelRef.current = dc;

    // DataChannel 이벤트 핸들러
    dc.onopen = () => {
      setConnectionState("Connected");
      addLog("Data channel opened.");
      // 연결되면 기본 운동 종류 전송
      sendExerciseType();
    };

    dc.onmessage = (event) => {
      addLog("Received: " + event.data);
    };

    dc.onerror = (error) => {
      addLog("Data channel error: " + error);
    };

    // SDP Offer 생성 및 서버로 전송
    pc.createOffer()
      .then((offer) => pc.setLocalDescription(offer))
      .then(() => {
        addLog("Sending SDP offer to server...");
        return fetch("http://localhost:8000/offer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sdp: pc.localDescription.sdp,
            type: pc.localDescription.type,
          }),
        });
      })
      .then((res) => res.json())
      .then((answer) => {
        addLog("Received SDP answer from server.");
        return pc.setRemoteDescription(answer);
      })
      .catch((err) => {
        console.error(err);
        addLog("Error during SDP exchange: " + err);
      });

    // 컴포넌트 언마운트 시 연결 정리
    return () => {
      if (dataChannelRef.current) dataChannelRef.current.close();
      if (peerConnectionRef.current) peerConnectionRef.current.close();
    };
  }, []); // 한 번만 실행

  return (
    <div style={{ padding: "20px", fontFamily: "Arial" }}>
      <h1>WebRTC DataChannel & Pose Detection Test (React)</h1>
      <p>
        <strong>Connection State:</strong> {connectionState}
      </p>

      {/* 운동 종류 선택 드롭다운 */}
      <div style={{ marginBottom: "20px" }}>
        <label htmlFor="exerciseSelect">
          <strong>Select Exercise: </strong>
        </label>
        <select
          id="exerciseSelect"
          value={selectedExercise}
          onChange={(e) => {
            setSelectedExercise(e.target.value);
            addLog("Selected exercise: " + e.target.value);
            sendExerciseType();
          }}
        >
          {exerciseTypes.map((exercise, index) => (
            <option key={index} value={exercise}>
              {exercise}
            </option>
          ))}
        </select>
      </div>

      {/* 테스트 메시지 전송 버튼 */}
      <button onClick={sendTestMessage}>Send Test Message</button>

      {/* 웹캠 스트림 표시 */}
      <div style={{ marginTop: "20px" }}>
        <video
          ref={videoRef}
          width="320"
          height="240"
          autoPlay
          muted
          style={{ border: "1px solid #ccc" }}
        ></video>
      </div>

      {/* 로그 출력 영역 */}
      <div
        style={{
          marginTop: "20px",
          border: "1px solid #ccc",
          padding: "10px",
          height: "300px",
          overflowY: "scroll",
        }}
      >
        {log.map((entry, index) => (
          <div key={index}>{entry}</div>
        ))}
      </div>
    </div>
  );
};

export default WebRTCComponent;
