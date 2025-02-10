import "./SingleGamePlay.css";
import WhiteBackButton from "../../../commons/button/WhiteBackButton";
import { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import man1 from "../../../assets/images/character/man1.png";
import easy3 from "../../../assets/images/monster/easy3.png";
import SingleGameResult from "./SingleGameResult";
import { getStompClient } from "../../../middleware/websocketMiddleware"; // ✅ WebSocket 가져오기
import squatGif from "../../../assets/workout/squat_10.gif"; // ✅ GIF 파일 추가
import { useRef } from "react";

// ✅ 운동 가이드 데이터
const EXERCISE_GUIDES = {
  스쿼트: {
    title: "스쿼트",
    description: [
      "어깨너비보다 약간 넓게 다리를 벌립니다.",
      "무릎이 발끝을 넘지 않도록 주의합니다.",
      "허리를 곧게 펴고, 엉덩이를 뒤로 빼며 내려갑니다.",
      "허벅지가 바닥과 수평이 될 때까지 내려갔다가 일어납니다.",
    ],
  },
};

const SingleGamePlay = () => {
  const location = useLocation();
  const roomId = location.state?.roomId || null; // ✅ `stageMode.jsx`에서 전달된 roomId
  const nickname = useSelector((state) => state.auth.user?.nickname); // ✅ Redux에서 현재 로그인한 유저 닉네임 가져오기 // ✅ 현재 플레이어 닉네임 (임시 값)

  const isConnected = useSelector((state) => state.websocket.isConnected); // ✅ WebSocket 연결 상태 가져오기
  const stompClient = getStompClient(); // ✅ Redux에서 WebSocket 클라이언트 가져오기

  // ✅ 운동 정확도 관련 상태
  const [accuracy, setAccuracy] = useState(null); // 운동 정확도 상태
  const [exerciseFrame, setExerciseFrame] = useState(null); // 웹캠 분석 이미지
  const [turn, setTurn] = useState(1);
  const [turnType, setTurnType] = useState("ATTACK"); // ✅ 기본값: ATTACK
  const [playerHP, setPlayerHP] = useState(100); // 플레이어 체력
  const [enemyHP, setEnemyHP] = useState(100); // 몬스터 체력
  const [exerciseCount, setExerciseCount] = useState(0); // 수행한 운동 횟수
  const [showResult, setShowResult] = useState(false); // 결과 모달 상태
  const [showExerciseModal, setShowExerciseModal] = useState(true); // 운동 가이드 모달 상태
  const [timeLeft, setTimeLeft] = useState(30); // ✅ 운동 제한시간 30초
  const accuracyIntervalRef = useRef(null); // ✅ 정확도 전송을 관리할 Ref

  const [countdown, setCountdown] = useState(null); // ✅ 카운트다운 상태 추가
  const [showCountdown, setShowCountdown] = useState(false); // ✅ 카운트다운 표시 여부
  const [isGameStarted, setIsGameStarted] = useState(false); // ✅ 게임 시작 여부 상태 추가

  const currentExercise = "스쿼트"; // ✅ 현재 선택된 운동 (임시로 "스쿼트" 고정)
  const exerciseGuide = EXERCISE_GUIDES[currentExercise];

  // ✅ 카운트다운 시작 함수
  const startCountdown = () => {
    console.log(`🕒 카운트다운 시작 → 현재 턴: ${turn}`);

    setShowExerciseModal(false); // ✅ 모달 즉시 닫기
    setShowCountdown(true);
    setIsGameStarted(true); // ✅ 게임이 시작됨을 기록하여 중복 실행 방지

    let count = 3;

    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev === 1) {
          clearInterval(interval);
          setCountdown("Game Start");

          setTimeout(() => {
            setShowCountdown(false);
            setCountdown(null);
            onGameStart(); // ✅ 게임 시작 함수 호출
          }, 1000);

          return null; // ✅ 상태를 null로 변경하여 카운트다운 종료
        }
        return prev - 1;
      });
    }, 1000);

    setCountdown(count); // ✅ 초기 카운트다운 값 설정
  };

  // ✅ FastAPI WebSocket을 통해 운동 데이터 수신
  useEffect(() => {
    const ws = new WebSocket("ws://localhost:8000/ws");

    ws.onopen = () => {
      console.log("Exercise WebSocket Connected");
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
    };

    ws.onclose = () => {
      console.log("Exercise WebSocket disconnected");
    };

    return () => {
      if (ws) {
        ws.close();
        console.log("❌ SingleGamePlay 언마운트 → onExitRoom 실행");
        onExitRoom();
      }
    };
  }, []);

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

  // ✅ 게임 WebSocket 메시지 수신
  useEffect(() => {
    if (stompClient && isConnected && roomId) {
      console.log(`🔗 게임 WebSocket 구독 시작: /topic/${roomId}/status`);

      const subscription = stompClient.subscribe(
        `/topic/${roomId}/status`,
        (message) => {
          const data = JSON.parse(message.body);
          console.log("📩 받은 메시지:", data);

          if (data.status) {
            setTimeLeft(data.status.actionTime); // ✅ 백엔드에서 받은 제한 시간 반영

            // ✅ 조건문 없이 그대로 반영
            setTurn(data.status.turn);
            console.log(`🔄 턴 업데이트: ${data.status.turn}`);

            setPlayerHP(data.status.players?.[nickname]?.hp || 100);
            setExerciseCount(data.status.players?.[nickname]?.count || 0);
            setEnemyHP(data.status.monster?.hp || 100);
            setTurnType(data.status.players?.[nickname].type); // ✅ 백엔드에서 받은 공격/방어 턴 반영
            console.log("🔄 턴 타입 업데이트: ", data.status);
          }

          // ✅ 턴이 바뀌면 일시정지 요청 및 모달 열기
          if (
            data.status.actionTime === 30 &&
            data.status.turn !== turn &&
            data.status.turn <= 10
          ) {
            setShowExerciseModal(true);
            stopAccuracyUpdate();
            sendPauseRequest();
          }

          // ✅ 10번째 턴이 끝나면 게임 종료 요청 보내기
          if (data.status.turn === 11) {
            console.log("🚨 마지막 턴 종료! 게임 종료 요청 전송");
            sendGameEndRequest();
            setShowResult(true);
          }

          // if (data.status === "RESULT") {
          //   console.log("🏆 게임 결과 수신 → 결과 모달 표시");
          //   sendGameEndRequest();
          //   setShowResult(true);
          // }
        }
      );
      return () => {
        subscription.unsubscribe(); // ✅ 구독 중복 방지
      };
    }
  }, [isConnected, roomId]);

  // ✅ 게임 종료 요청 함수
  const sendGameEndRequest = () => {
    if (stompClient && isConnected) {
      stompClient.publish({
        destination: `/game/solo/${roomId}/end`,
      });
      console.log("🛑 게임 종료 요청 전송됨");
    }
  };

  // ✅ 정확도 전송 중지 함수
  const stopAccuracyUpdate = () => {
    if (accuracyIntervalRef.current) {
      console.log("🛑 정확도 전송 중지!");
      clearInterval(accuracyIntervalRef.current);
      accuracyIntervalRef.current = null;
    }
  };

  // ✅ 게임 일시정지 요청
  const sendPauseRequest = () => {
    if (stompClient && isConnected) {
      stompClient.publish({
        destination: `/game/solo/${roomId}/pause`,
      });
      console.log("⏸ 게임 일시정지 요청 보냄");
    }
  };

  // ✅ 게임 시작 함수 (첫 턴과 이후 턴 구분)
  const onGameStart = () => {
    if (!roomId || !isConnected) return; // ✅ 연결되지 않았으면 실행 방지

    console.log(`🟢 게임 시작 버튼 클릭됨 → 현재 턴: ${turn}`);

    if (turn === 1) {
      // ✅ 첫 번째 턴 시작 시
      console.log(`🎮 첫 번째 턴 시작 → 방 ID: ${roomId}`);

      stompClient.publish({
        destination: "/game/solo/start_game",
        body: JSON.stringify({ roomid: roomId }),
      });

      setIsGameStarted(true); // ✅ 첫 번째 턴 이후부터는 resume만 실행
    } else if (turn > 1) {
      // ✅ 이후 턴에서는 게임 재개 요청만 실행
      console.log(`▶️ 게임 재개 요청 → 방 ID: ${roomId}, 현재 턴: ${turn}`);

      stompClient.publish({
        destination: `/game/solo/${roomId}/resume`,
      });

      setIsGameStarted(true); // ✅ 게임 재개 시 정확도 전송 재활성화
    }

    console.log("✅ 모달 닫힘");
    setShowExerciseModal(false); // ✅ 모달 닫기
  };

  // ✅ 게임 시작 시 1초마다 최신 정확도를 서버로 전송
  useEffect(() => {
    if (isGameStarted && stompClient && isConnected) {
      console.log(`✅ 정확도 전송 시작!`);

      // 기존 interval이 존재하면 정리
      if (accuracyIntervalRef.current) {
        clearInterval(accuracyIntervalRef.current);
      }

      accuracyIntervalRef.current = setInterval(() => {
        setAccuracy((prevAccuracy) => {
          console.log(`📡 정확도 업데이트: ${prevAccuracy}%`);
          stompClient.publish({
            destination: `/game/solo/${roomId}/acc`,
            body: JSON.stringify({
              nickname: nickname,
              accuracy: parseInt(prevAccuracy, 10),
            }),
          });
          return prevAccuracy;
        });
      }, 1000);

      return () => {
        stopAccuracyUpdate(); // ✅ 게임이 멈추거나 언마운트될 때 정확도 전송 중지
      };
    }
  }, [isGameStarted, turn]); // ✅ 정확도 전송을 의존성에서 분리

  return (
    <div className="singlegameplay-container">
      <WhiteBackButton locate="main" />

      {/* ✅ 카운트다운 UI */}
      {showCountdown && (
        <div className="countdown-overlay">
          <h1
            className={`countdown-number ${
              countdown === "Game Start" ? "game-start-text" : ""
            }`}
          >
            {countdown}
          </h1>
        </div>
      )}

      {/* 중앙에 운동 제한 시간 및 남은 턴 표시 */}
      {isGameStarted && (
        <div className="game-timer">
          <h2>제한 시간: {timeLeft}s</h2>
          <h2>현재 턴: {turn}/10</h2>
        </div>
      )}

      {/* ✅ 운동 가이드 모달 */}
      {showExerciseModal && (
        <div className="exercise-modal">
          <h1>{exerciseGuide.title}</h1>
          <ul>
            {exerciseGuide.description.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>

          <div className="exercise-content">
            <div className="exercise-preview">
              {exerciseFrame ? (
                <img
                  src={exerciseFrame}
                  alt="운동 분석 화면"
                  className="exercise-preview-img"
                />
              ) : (
                <p>웹캠 데이터를 가져오는 중...</p>
              )}
              <p>나의 화면</p>
            </div>
            <div className="exercise-example">
              <img
                src={squatGif}
                alt="스쿼트 예시"
                className="exercise-example-img"
              />
              <p>예시 운동</p>
            </div>
          </div>

          <button className="game-start-button" onClick={startCountdown}>
            게임 시작
          </button>

          <div className="exercise-example-accuracy">
            <p>운동 정확도 : {accuracy}%</p>
          </div>
        </div>
      )}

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

        {/* 공격/방어 턴 표시 */}
        <div
          className={`turn-indicator ${
            turnType === "ATTACK" ? "attack" : "defense"
          }`}
        >
          {turnType === "ATTACK" ? "⚔️ 공격 턴" : "🛡️ 방어 턴"}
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
        />
      )}
    </div>
  );
};

export default SingleGamePlay;
