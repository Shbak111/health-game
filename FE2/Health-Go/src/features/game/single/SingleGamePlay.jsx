import "./SingleGamePlay.css";
import WhiteBackButton from "../../../commons/button/WhiteBackButton";
import { useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import man1 from "../../../assets/images/character/man1.png";
import easy3 from "../../../assets/images/monster/easy3.png";
import SingleGameResult from "./SingleGameResult";
import { getStompClient } from "../../../middleware/websocketMiddleware"; // ✅ WebSocket 가져오기

const SingleGamePlay = () => {
  const location = useLocation();
  const roomId = location.state?.roomId || null; // ✅ `stageMode.jsx`에서 전달된 roomId
  const difficulty = location.state?.difficulty || 1;
  const nickname = "user1"; // ✅ 현재 플레이어 닉네임 (임시 값)

  const isConnected = useSelector((state) => state.websocket.isConnected); // ✅ WebSocket 연결 상태 가져오기
  const stompClient =  getStompClient()// ✅ Redux에서 WebSocket 클라이언트 가져오기

  // ✅ 운동 정확도 관련 상태
  const [accuracy, setAccuracy] = useState(null); // 운동 정확도 상태
  const [exerciseFrame, setExerciseFrame] = useState(null); // 웹캠 분석 이미지
  const [connectionStatus, setConnectionStatus] = useState("Disconnected");
  const [webcamImage, setWebcamImage] = useState(""); // WebSocket에서 받아온 이미지 데이터
  const [wsConnectionStatus, setWsConnectionStatus] = useState("Disconnected");

  // ✅ 방 나가기 함수
  const onExitRoom = () => {
    console.log("스톰프", stompClient, "연결", isConnected);
    if (stompClient && isConnected) {
      stompClient.publish({
        destination: "/game/exit",
        body: JSON.stringify({
          roomid: roomId,
          nickname: nickname,
        }),
      });
      console.log(`🚪 플레이어 ${nickname}가 방 ${roomId}에서 퇴장`);
    }
  };

  // ✅ 페이지 언마운트 시 방 나가기 실행
  useEffect(() => {
    return () => {
      console.log("❌ SingleGamePlay 언마운트 → onExitRoom 실행");
      onExitRoom();
    };
  }, []);

// ✅ FastAPI WebSocket을 통해 운동 데이터 수신
useEffect(() => {
  const ws = new WebSocket("ws://localhost:8000/ws");

  ws.onopen = () => {
    console.log("Exercise WebSocket Connected");
    setConnectionStatus("Connected");
  };

  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      setAccuracy(data.angle_accuracy.toFixed(2)); // 정확도 수치 업데이트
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


  const [playerHP, setPlayerHP] = useState(100); // 플레이어 체력
  const [enemyHP, setEnemyHP] = useState(100); // 몬스터 체력
  // const [timeLeft, setTimeLeft] = useState(100); // 제한 시간 (초 단위)
  const [exerciseCount, setExerciseCount] = useState(0); // 수행한 운동 횟수
  const [showResult, setShowResult] = useState(false); // 결과 모달 상태
  const videoRef = useRef(null);


  // 공격 & 방어 로직 (예제)
  const attackEnemy = () => {
    if (enemyHP > 0) {
      setEnemyHP((prev) => Math.max(prev - 10, 0));
    }
  };

  const takeDamage = () => {
    if (playerHP > 0) {
      setPlayerHP((prev) => Math.max(prev - 10, 0));
    }
  };

  return (
    <div className="singlegameplay-container">
      <WhiteBackButton
        locate="stage-mode"
      />
      {/* 체력 바 & 타이머 */}
      <div className="game-status">
        <div className="hp-bar-container">
          <div
            className="hp-bar player"
            style={{ width: `${playerHP}%` }}
          ></div>
        </div>

        <div className="hp-bar-container">
          <div className="hp-bar enemy" style={{ width: `${enemyHP}%` }}></div>
        </div> 
      </div>

      {/* 캐릭터와 몬스터 */}
      <div className="battle-scene">
        <img src={man1} alt="Player" className="character" />
        <img src={easy3} alt="Enemy" className="character" />
      </div>

      {/* 웹캠 & 운동 상태 */}
      <div className="exercise-panel">
        <div className="webcam-container">
        {exerciseFrame ? (
              <img src={exerciseFrame} alt="Exercise Analysis" className="webcam-view" />
            ) : (
              <p>웹캠 데이터를 가져오는 중...</p>
            )}
            <p className="video-label">운동 분석 화면</p>
          
        </div>
        <div className="exercise-status">
          {/* <p>제한시간 <span>{String(Math.floor(timeLeft / 60)).padStart(2, '0')}:{String(timeLeft % 60).padStart(2, '0')}</span></p> */}
          <p>
            푸쉬업 <span>{exerciseCount}/10회</span>
          </p>
          <p>
            운동 정확도 <span>{accuracy}%</span>
          </p>
          <p>❗정확도가 떨어지고 있습니다. 자세를 유지하세요!</p>
        </div>
      </div>

      {/* 게임 결과 모달 */}
      {showResult && (
        <SingleGameResult
          isWin={enemyHP <= 0}
          accuracy={accuracy}
          calories={184}
          timeSpent={6}
        />
      )}
      
    </div>
  );
};

export default SingleGamePlay;
