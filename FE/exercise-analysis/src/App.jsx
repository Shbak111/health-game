import { useState, useEffect, useRef } from "react";

function App() {
  // WebSocket 객체를 담을 ref
  const socketRef = useRef(null);

  // 서버로부터 받은 WebSocket 메시지를 저장할 state
  const [serverMessages, setServerMessages] = useState([]);

  // /test_gif_continuous 스트리밍 메시지를 저장할 state
  const [gifTestMessages, setGifTestMessages] = useState([]);

  // 운동 종류 (예: 스쿼트, 런지, 플랭크, 팔굽혀펴기 등)
  const [exerciseType, setExerciseType] = useState("스쿼트");

  // 웹캠 스트림을 위한 ref
  const videoRef = useRef(null);

  // WebSocket 연결 함수
  const connectWebSocket = () => {
    // 백엔드 WebSocket 엔드포인트 (예: http://localhost:8000/ws)
    socketRef.current = new WebSocket("ws://localhost:8000/ws");

    socketRef.current.onopen = () => {
      console.log("WebSocket connected");
      // 연결되면 운동 종류 초기 메시지 전송
      const initMsg = { exercise_type: exerciseType };
      socketRef.current.send(JSON.stringify(initMsg));
    };

    socketRef.current.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log("Received from server:", data);
        setServerMessages((prev) => [...prev, data]);
      } catch (err) {
        console.error("Error parsing WebSocket message:", err);
      }
    };

    socketRef.current.onclose = () => {
      console.log("WebSocket disconnected");
    };
  };

  // WebSocket 연결 설정 (컴포넌트 마운트 시)
  useEffect(() => {
    connectWebSocket();
    return () => {
      if (socketRef.current) {
        socketRef.current.close();
      }
    };
  }, []);

  // 임의의 프레임 데이터를 전송하는 함수 (테스트용)
  const sendRandomFrame = () => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) {
      console.warn("WebSocket not connected");
      return;
    }
    // 임의의 frame_accuracy와 current_angles (스쿼트의 경우 knee_angle)
    const randomAccuracy = Math.floor(Math.random() * 50) + 50; // 50 ~ 100
    const randomKneeAngle = Math.floor(Math.random() * 40) + 100; // 100 ~ 140
    const frameData = {
      frame_accuracy: randomAccuracy,
      current_angles: {
        knee_angle: randomKneeAngle,
      },
    };
    socketRef.current.send(JSON.stringify(frameData));
  };

  // 운동 종류 변경 시 서버에 전송하는 함수
  const updateExerciseType = () => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) {
      console.warn("WebSocket not connected");
      return;
    }
    socketRef.current.send(JSON.stringify({ exercise_type: exerciseType }));
  };

  // 웹캠 스트림 요청 함수 (선택 사항)
  const handleWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (err) {
      console.error("Webcam access error:", err);
    }
  };

  // /test_gif_continuous 엔드포인트의 스트리밍 데이터를 받기 위한 함수 (EventSource 사용)
  const runGifTest = () => {
    const eventSource = new EventSource("http://localhost:8000/test_gif_continuous");
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log("Received GIF test stream:", data);
        setGifTestMessages((prev) => [...prev, data]);
      } catch (err) {
        console.error("Error parsing GIF stream data:", err);
      }
    };

    eventSource.onerror = (err) => {
      console.error("EventSource error:", err);
      eventSource.close();
    };
  };

  return (
    <div style={{ padding: "20px", fontFamily: "Arial, sans-serif" }}>
      <h1>운동 분석 테스트 (WebSocket + GIF 시뮬레이션)</h1>

      {/* 운동 종류 선택 */}
      <div style={{ marginBottom: "1rem" }}>
        <label htmlFor="exercise-select">운동 종류: </label>
        <select
          id="exercise-select"
          value={exerciseType}
          onChange={(e) => setExerciseType(e.target.value)}
        >
          <option value="스쿼트">스쿼트</option>
          <option value="런지">런지</option>
          <option value="버피">버피</option>
          <option value="팔굽혀펴기">팔굽혀펴기</option>
          <option value="플랭크">플랭크</option>
          <option value="점프 스쿼트">점프 스쿼트</option>
          <option value="마운틴 클라이머">마운틴 클라이머</option>
          <option value="니업">니업</option>
          <option value="점핑 잭">점핑 잭</option>
        </select>
        <button onClick={updateExerciseType} style={{ marginLeft: "8px" }}>
          운동 종류 변경
        </button>
      </div>

      {/* 임의 프레임 전송 버튼 */}
      <div style={{ marginBottom: "1rem" }}>
        <button onClick={sendRandomFrame}>임의 프레임 전송 (테스트용)</button>
      </div>

      {/* 웹캠 스트림 버튼 및 영상 (선택 사항) */}
      <div style={{ marginBottom: "1rem" }}>
        <button onClick={handleWebcam}>웹캠 켜기</button>
        <div>
          <video
            ref={videoRef}
            width="320"
            height="240"
            style={{ backgroundColor: "#ccc", marginTop: "8px" }}
            muted
            autoPlay
          />
        </div>
      </div>

      {/* 정적 파일로 제공하는 GIF 직접 보기 */}
      <div style={{ marginBottom: "1rem" }}>
        <h3>GIF 애니메이션 (직접 보기)</h3>
        <img
          src="http://localhost:8000/static/squat_10.gif"
          alt="Squat GIF"
          style={{ maxWidth: "100%", height: "auto" }}
        />
      </div>

      {/* /test_gif_continuous 스트리밍 호출 버튼 */}
      <div style={{ marginBottom: "1rem" }}>
        <button onClick={runGifTest}>Start GIF Test (Continuous)</button>
      </div>

      {/* /test_gif_continuous 스트리밍 결과 표시 */}
      <div
        style={{
          marginBottom: "1rem",
          padding: "10px",
          border: "1px solid #ccc",
          background: "#eef",
        }}
      >
        <h3>/test_gif_continuous 스트리밍 응답</h3>
        {gifTestMessages.map((msg, index) => (
          <div key={index}>
            <pre>{JSON.stringify(msg, null, 2)}</pre>
          </div>
        ))}
      </div>

      {/* WebSocket 메시지 표시 */}
      <div
        style={{
          border: "1px solid #ccc",
          minHeight: "200px",
          padding: "10px",
          whiteSpace: "pre-wrap",
          background: "#f9f9f9",
        }}
      >
        <h3>WebSocket 메시지</h3>
        {serverMessages.map((msg, index) => (
          <div key={index}>
            <pre>{JSON.stringify(msg, null, 2)}</pre>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
