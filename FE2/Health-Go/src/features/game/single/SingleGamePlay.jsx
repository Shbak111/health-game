import "./SingleGamePlay.css";
import { useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import SingleGameResult from "./SingleGameResult";
import { getStompClient } from "../../../middleware/websocketMiddleware"; // ✅ WebSocket 가져오기
import { useNavigate } from "react-router-dom";
import SUCCESS from "../../../assets/images/SUCCESS.png";
import FAIL from "../../../assets/images/FAIL.png";
import ExerciseStatus from "./ExerciseStatus";
import ExerciseGuide from "../ExerciseGuide";

// ===== OpenVidu 관련 import =====
import { OpenVidu } from "openvidu-browser";

const SingleGamePlay = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const roomId = location.state?.roomId || null; // ✅ `stageMode.jsx`에서 전달된 roomId
  const difficulty = location.state?.difficulty || 1;
  const nickname = useSelector((state) => state.auth.user?.nickname); // ✅ Redux에서 현재 로그인한 유저 닉네임 가져오기

  const isConnected = useSelector((state) => state.websocket.isConnected); // ✅ WebSocket 연결 상태
  const stompClient = getStompClient(); // ✅ Redux에서 WebSocket 클라이언트 가져오기

  // ✅ 운동 정확도 관련 상태
  const [accuracy, setAccuracy] = useState(0); // 운동 정확도
  const [exerciseFrame, setExerciseFrame] = useState(null); // 웹캠 분석/스트리밍 화면
  const [turn, setTurn] = useState(1);
  const [face, setFace] = useState(0);
  const [turnType, setTurnType] = useState("ATTACK");
  const [showResult, setShowResult] = useState(false); // 결과 모달
  const [showExerciseModal, setShowExerciseModal] = useState(true); // 운동 가이드 모달
  const [timeLeft, setTimeLeft] = useState(30); // 제한시간
  const [timeSpend, setTimeSpend] = useState(0);
  const accuracyIntervalRef = useRef(null); // 정확도 전송 Ref
  const [playerCharacter, setPlayerCharacter] = useState(null);
  const [monsterCharacter, setMonsterCharacter] = useState(null);
  const [playerAttack, setPlayerAttack] = useState(null);
  const [monsterAttack, setMonsterAttack] = useState(null);
  const [shield, setShield] = useState(null); // 방어 성공 이미지

  const [avgAcc, setavgAcc] = useState(0);   // 평균 정확도
  const [calorie, setcalorie] = useState(0); // 소모 칼로리
  const [winorlose, setwinorlose] = useState(null); // 승패 여부

  const [countdown, setCountdown] = useState(null);       // 카운트다운
  const [showCountdown, setShowCountdown] = useState(false); 
  const [isGameStarted, setIsGameStarted] = useState(false);

  const [exerciseGuide, setExerciseGuide] = useState(ExerciseGuide[1]);
  const [repCount, setRepCount] = useState(0); 
  const [exerciseGif, setExerciseGif] = useState(null); 

  const [playerHP, setPlayerHP] = useState(null);
  const [enemyHP, setEnemyHP] = useState(null);
  const [maxPlayerHP, setMaxPlayerHP] = useState(1000);
  const [maxEnemyHP, setMaxEnemyHP] = useState(null);
  const [currentMonsterFace, setCurrentMonsterFace] = useState(0);

  const [prevTurnType, setPrevTurnType] = useState("ATTACK");
  const [attackAnimation, setAttackAnimation] = useState(false);
  const [defenseAnimation, setDefenseAnimation] = useState(false);
  const [damageText, setDamageText] = useState("");
  const [attackSuccess, setAttackSuccess] = useState(null);
  const [defenseSuccess, setDefenseSuccess] = useState(null);
  const [damagePosition, setDamagePosition] = useState({
    top: "30%",
    left: "80%",
  });
  const [userDead, setUserDead] = useState(null);
  const [monsterDead, setMonsterDead] = useState(null);

  const [playerHPBar, setPlayerHPBar] = useState("100%");
  const [enemyHPBar, setEnemyHPBar] = useState("100%");

  const [showPauseModal, setShowPauseModal] = useState(false);
  const [success, setSuccess] = useState(false);
  const [fail, setFail] = useState(false);

  // ✅ 일시 정지 버튼 클릭
  const handlePause = () => {
    sendPauseRequest();
    setShowPauseModal(true);
  };

  // ✅ 게임 재개 버튼 클릭
  const handleResume = () => {
    sendResumeRequest();
    setShowPauseModal(false);
  };

  // ✅ 체력 바 업데이트
  useEffect(() => {
    if (playerHP !== null && maxPlayerHP !== null) {
      setPlayerHPBar(`${(playerHP / maxPlayerHP) * 100}%`);
    }
  }, [playerHP, maxPlayerHP]);

  useEffect(() => {
    if (enemyHP !== null && maxEnemyHP !== null) {
      setEnemyHPBar(`${(enemyHP / maxEnemyHP) * 100}%`);
    }
  }, [enemyHP, maxEnemyHP]);

  useEffect(() => {
    console.log(`🩸 플레이어 HP 변경: ${playerHP} / ${maxPlayerHP}`);
  }, [playerHP]);

  useEffect(() => {
    console.log(`👹 몬스터 HP 변경: ${enemyHP} / ${maxEnemyHP}`);
  }, [enemyHP]);

  // ✅ 카운트다운
  const startCountdown = () => {
    console.log(`🕒 카운트다운 시작 → 현재 턴: ${turn}`);
    setIsGameStarted(false);
    setMonsterDead(false);
    setShowExerciseModal(false);
    setShowCountdown(true);

    let count = 3;
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev === 1) {
          clearInterval(interval);
          setCountdown("Game Start");
          setTimeout(() => {
            setShowCountdown(false);
            setCountdown(null);
            setIsGameStarted(true);
            onGameStart();
          }, 1000);
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    setCountdown(count);
  };

  // ===== OpenVidu 세션 연결: useEffect에서 토큰 요청 → 세션 connect
  useEffect(() => {
    const OV = new OpenVidu();
    const session = OV.initSession();

    session.on("streamCreated", (event) => {
      const subscriber = session.subscribe(event.stream, undefined);
      subscriber.on("videoElementCreated", (elementEvent) => {
        const mediaStream = elementEvent.element.srcObject;
        const objectUrl = URL.createObjectURL(mediaStream);
        // 필요 시 상대방 스트림 등 표시 가능
        // setExerciseFrame(objectUrl);
      });
    });

    // 백엔드에서 발급받은 토큰을 받아와 세션에 연결
    const getTokenAndConnect = async () => {
      try {
        // 예: 배포 환경 기준 https://i12e202.p.ssafy.io/openvidu/token
        const res = await fetch("https://i12e202.p.ssafy.io/openvidu/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        });
        const data = await res.json();
        if (!data.token) {
          console.error("OpenVidu 토큰 발급 실패:", data.error);
          return;
        }
        const token = data.token;

        await session.connect(token, { clientData: nickname });
        console.log("✅ OpenVidu 세션 연결 성공");

        // 내 로컬 스트림 발행 (웹캠 등)
        const publisher = OV.initPublisher(undefined, {
          audioSource: undefined,
          videoSource: undefined,
          publishAudio: true,
          publishVideo: true,
          resolution: "640x480",
          frameRate: 30,
        });

        publisher.on("videoElementCreated", (elementEvent) => {
          const mediaStream = elementEvent.element.srcObject;
          const objectUrl = URL.createObjectURL(mediaStream);
          // 필요하면 내 로컬 화면도 표시
          // setExerciseFrame(objectUrl);
        });

        session.publish(publisher);
      } catch (error) {
        console.error("OpenVidu 연결 오류:", error);
      }
    };

    getTokenAndConnect();

    // 컴포넌트 언마운트 시 세션 해제
    return () => {
      session.disconnect();
      console.log("❌ SingleGamePlay 언마운트 → onExitRoom 실행");
      onExitRoom();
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

  // ✅ 게임 WebSocket 메시지 수신 (기존 로직 그대로)
  useEffect(() => {
    if (stompClient && isConnected && roomId) {
      console.log(`🔗 게임 WebSocket 구독 시작: /topic/${roomId}/status`);

      const resultSubscription = stompClient.subscribe(
        `/topic/${roomId}/result`,
        (message) => {
          const resultData = JSON.parse(message.body);
          console.log("🎯 게임 종료 결과 수신: ", resultData);

          if (resultData.result) {
            console.log("🏁 게임 종료 결과: ", resultData);
            stopAccuracyUpdate();
            setShowResult(true);
            setavgAcc(resultData.result[nickname].avgAcc);
            setcalorie(resultData.result[nickname].calorie);
            setwinorlose(resultData.result[nickname].winLose);
            console.log(avgAcc);
          }
        }
      );

      const subscription = stompClient.subscribe(
        `/topic/${roomId}/status`,
        (message) => {
          const data = JSON.parse(message.body);
          if (data.status) {
            setTimeLeft(data.status.actionTime);

            if (data.status.turn === 1) {
              if (difficulty === 1) setMaxEnemyHP(100);
              if (difficulty === 2) setMaxEnemyHP(1000);
              if (difficulty === 3) setMaxEnemyHP(3000);
            }

            setTimeSpend(data.status.spendTime);
            setTurn(data.status.turn);
            setFace(data.status.face);
            setExerciseGif(
              `http://localhost:8080${data?.status.players?.[nickname]?.action?.path}`
            );
            console.log(
              "gif 주소 : http://localhost:8080" +
                data?.status.players?.[nickname]?.action?.path
            );
            setTurnType(data.status.players?.[nickname].type);
            setPlayerCharacter(
              `http://localhost:8080${data?.status.players?.[nickname]?.standingImg}`
            );

            if (currentMonsterFace !== data.status.face) {
              setTimeout(() => {
                setMonsterCharacter(
                  `http://localhost:8080${
                    data?.status.monster?.[data.status.face]?.standingImg
                  }`
                );
              }, 3000);
            } else {
              setMonsterCharacter(
                `http://localhost:8080${
                  data?.status.monster?.[data.status.face]?.standingImg
                }`
              );
            }

            const newExercise =
              data?.status.players?.[nickname]?.action?.actionId;
            setExerciseGuide(ExerciseGuide[newExercise]);

            const playerData = data.status.players?.[nickname];
            const monsterData = data.status.monster?.[data.status.face];

            if (playerData) {
              setPlayerHP(playerData.hp);
            }

            if (monsterData) {
              if (currentMonsterFace !== data.status.face) {
                console.log(
                  `✅ 새로운 몬스터 등장! 초기 최대 HP: ${monsterData.hp}`
                );
                setEnemyHP(0);
                setEnemyHPBar("0%");
                console.log("지금 피상태: ", enemyHP);

                setTimeout(() => {
                  setMaxEnemyHP(monsterData.hp);
                  setEnemyHP(monsterData.hp);
                  setEnemyHPBar("100%");
                  setCurrentMonsterFace(data.status.face);
                }, 3000);
              } else {
                setEnemyHP(monsterData.hp);
              }
            }

            console.log("🔄 백에서 받은 데이터: ", data.status);
          }

          // 턴이 바뀌면 일시정지 + 모달
          if (
            data.status.actionTime === 30 &&
            data.status.turn !== turn &&
            data.status.turn <= 10 &&
            data.status.status !== "RESULT"
          ) {
            stopAccuracyUpdate();
            sendPauseRequest();
            setTimeout(() => {
              setShowExerciseModal(true);
            }, 3000);
          }
        }
      );

      const calculateSubscription = stompClient.subscribe(
        `/topic/${roomId}/calculateTime`,
        (message) => {
          const data = JSON.parse(message.body);
          console.log("⚡ 데미지 계산 및 로그 메시지 수신: ", data);

          if (data.calculateTime) {
            console.log("🎯 새로운 턴이 시작됩니다!", data.calculateTime);
            setPlayerAttack(
              `http://localhost:8080${
                data?.calculateTime.players?.[nickname]?.attackAni
              }`
            );
            setMonsterAttack(
              `http://localhost:8080${
                data?.calculateTime.monster?.[data.calculateTime.face]?.attackAni
              }`
            );
            setTimeLeft(data.calculateTime.actionTime);
          }

          // 공격 턴
          if (data?.calculateTime?.players?.[nickname]?.type === "ATTACK") {
            console.log("공격 애니메이션 들어간다잉!");
            setAttackAnimation(true);
            setPlayerCharacter(
              `http://localhost:8080${
                data?.calculateTime.players?.[nickname]?.attackImg
              }`
            );

            if (data?.calculateTime?.players?.[nickname]?.success === "TRUE") {
              setSuccess(true);
              setAttackSuccess("user-attack-success");
              setDamageText(
                `-${data?.calculateTime?.players?.[nickname]?.damage}`
              );
              setDamagePosition({ top: "30%", left: "80%" });
            } else {
              setFail(true);
              setAttackSuccess("user-attack-fail");
              setDamageText("Miss");
              setDamagePosition({ top: "30%", left: "80%" });
            }

            if (data?.calculateTime?.monster?.[face]?.hp === 0) {
              setMonsterDead(true);
            }
            setTimeout(() => {
              setSuccess(false);
              setFail(false);
              setAttackSuccess(null);
              setDamageText("");
              setAttackAnimation(false);
              setPrevTurnType(turnType);
              setPlayerCharacter(
                `http://localhost:8080${
                  data?.calculateTime.players?.[nickname]?.standingImg
                }`
              );
            }, 1000);
          }

          // 방어 턴
          if (
            data?.calculateTime?.players?.[nickname]?.type === "DEFENSE" &&
            data?.calculateTime?.players?.[nickname]?.success !== null
          ) {
            console.log("방어 애니메이션 들어간다잉!");
            setDefenseAnimation(true);
            setMonsterCharacter(
              `http://localhost:8080${data?.calculateTime.monster?.[face]?.attackImg}`
            );

            if (data?.calculateTime?.players?.[nickname]?.success === "TRUE") {
              setSuccess(true);
              setDefenseSuccess("user-defense-success");
              setDamageText("방어 성공!");
              setDamagePosition({ top: "30%", left: "30%" });
              setShield(
                `http://localhost:8080${
                  data?.calculateTime.players?.[nickname]?.defenseAni
                }`
              );
            } else {
              setFail(true);
              setDefenseSuccess("user-defense-fail");
              setDamageText(
                `-${data?.calculateTime?.monster?.[face]?.damage}`
              );
              setDamagePosition({ top: "30%", left: "10%" });
            }

            if (data?.calculateTime?.players?.[nickname]?.hp === 0) {
              setUserDead(true);
            }
            setTimeout(() => {
              setSuccess(false);
              setFail(false);
              setDefenseSuccess(null);
              setDamageText("");
              setDefenseAnimation(false);
              setPrevTurnType(turnType);
              setMonsterCharacter(
                `http://localhost:8080${
                  data?.calculateTime.monster?.[face]?.standingImg
                }`
              );
              setShield(null);
            }, 1000);
          }
        }
      );

      return () => {
        subscription.unsubscribe();
        resultSubscription.unsubscribe();
        calculateSubscription.unsubscribe();
      };
    }
  }, [isConnected, roomId, currentMonsterFace, turnType]);

  // ✅ 정확도 전송 중지
  const stopAccuracyUpdate = () => {
    if (accuracyIntervalRef.current) {
      console.log("🛑 정확도 전송 중지!");
      clearInterval(accuracyIntervalRef.current);
      accuracyIntervalRef.current = null;
    }
  };

  // ✅ 게임 일시정지
  const sendPauseRequest = () => {
    if (stompClient && isConnected) {
      stompClient.publish({
        destination: `/game/solo/${roomId}/pause`,
      });
      console.log("⏸ 게임 일시정지 요청 보냄");
      setIsGameStarted(false);
    }
  };

  // ✅ 게임 재개
  const sendResumeRequest = () => {
    if (stompClient && isConnected) {
      stompClient.publish({
        destination: `/game/solo/${roomId}/resume`,
      });
      console.log("게임 재개 요청 보냄");
    }
  };

  // ✅ 게임 시작 함수
  const onGameStart = () => {
    if (!roomId || !isConnected) return;

    console.log(`🟢 게임 시작 버튼 클릭됨 → 현재 턴: ${turn}`);

    if (turn === 1) {
      console.log(`🎮 첫 번째 턴 시작 → 방 ID: ${roomId}`);
      stompClient.publish({
        destination: "/game/solo/start_game",
        body: JSON.stringify({ roomid: roomId }),
      });
      setIsGameStarted(true);
    } else if (turn > 1) {
      console.log(`▶️ 게임 재개 요청 → 방 ID: ${roomId}, 현재 턴: ${turn}`);
      stompClient.publish({
        destination: `/game/solo/${roomId}/turn`,
      });
      setIsGameStarted(true);
    }

    console.log("✅ 모달 닫힘");
    setShowExerciseModal(false);
  };

  // ✅ 정확도 변경 시 서버 전송
  useEffect(() => {
    if (isGameStarted && stompClient && isConnected) {
      console.log(`📡 정확도 업데이트: ${accuracy}%`);
      stompClient.publish({
        destination: `/game/solo/${roomId}/acc`,
        body: JSON.stringify({
          nickname: nickname,
          accuracy: parseInt(accuracy, 10),
          count: parseInt(repCount, 10),
        }),
      });

      return () => {
        stopAccuracyUpdate();
      };
    }
  }, [accuracy, isGameStarted, stompClient, isConnected]);

  return (
    <div className="singlegameplay-container">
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

      <div className="singlegameplay-container">
        <button className="pause-button" onClick={handlePause}>
          ⏸
        </button>

        {showPauseModal && (
          <div className="pause-modal">
            <h2>게임이 일시정지되었습니다</h2>
            <div className="pause-modal-buttons">
              <button className="resume-button" onClick={handleResume}>
                게임 재개
              </button>
              <button className="exit-button" onClick={() => navigate("/main")}>
                게임 나가기
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="single-game-timer">
        <h2>제한 시간: {timeLeft}s</h2>
        <h2>현재 턴: {turn}/10</h2>
      </div>

      {showExerciseModal && (
        <div className="single-exercise-modal">
          <h1>{exerciseGuide.title}</h1>
          <ul>
            {exerciseGuide.description.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>

          <div className="single-exercise-content">
            <div className="single-exercise-preview">
              {exerciseFrame ? (
                <img
                  src={exerciseFrame}
                  alt="운동 분석 화면"
                  className="single-exercise-preview-img"
                />
              ) : (
                <p>웹캠 데이터를 가져오는 중...</p>
              )}
              <p>나의 화면</p>
            </div>
            <div className="single-exercise-example">
              <img
                src={exerciseGif}
                alt="스쿼트 예시"
                className="single-exercise-example-img"
              />
              <p>예시 운동</p>
            </div>
          </div>

          <button className="single-game-start-button" onClick={startCountdown}>
            게임 시작
          </button>

          <div className="single-exercise-example-accuracy">
            <p>운동 정확도 : {accuracy}%</p>
          </div>
        </div>
      )}

      <div className="single-game-status">
        <div className="single-hp-bar-container">
          <div className="single-hp-bar player" style={{ width: playerHPBar }}>
          </div>
        </div>

        <div className="single-hp-bar-container">
          <div className="single-hp-bar enemy" style={{ width: enemyHPBar }}>
          </div>
        </div>

        <div
          className={`turn-indicator ${
            turnType === "ATTACK" ? "attack" : "defense"
          }`}
        >
          {turnType === "ATTACK" ? "⚔️ 공격 턴" : "🛡️ 방어 턴"}
        </div>
      </div>

      <div className="battle-scene">
        <img
          src={playerCharacter}
          alt="Player"
          className={`character-player ${
            (defenseSuccess === "user-defense-fail" ? "user-hit" : "") ||
            (userDead ? "user-dead" : "")
          }`}
        />
        {attackAnimation && (
          <img src={playerAttack} alt="attack-img" className="user-attack-img" />
        )}
        {defenseAnimation && (
          <img
            src={monsterAttack}
            alt="attack-img"
            className="monster-attack-img"
          />
        )}
        {attackSuccess !== null && (
          <span
            className={`damage-text ${
              attackSuccess === "user-attack-success"
                ? "damage-success"
                : "damage-fail"
            }`}
            style={{ top: damagePosition.top, left: damagePosition.left }}
          >
            {damageText}
          </span>
        )}
        {defenseSuccess === "user-defense-success" && (
          <img src={shield} alt="shield" className="shield-img" />
        )}
        {defenseSuccess !== null && (
          <span
            className={`damage-text ${
              defenseSuccess === "user-defense-fail"
                ? "damage-success"
                : "damage-fail"
            }`}
            style={{ top: damagePosition.top, left: damagePosition.left }}
          >
            {damageText}
          </span>
        )}
        <img
          src={monsterCharacter}
          alt="Enemy"
          className={`character-enemy ${
            (attackSuccess === "user-attack-success" ? "enemy-hit" : "") ||
            (monsterDead ? "monster-dead" : "")
          }`}
        />
      </div>

      <div className="single-exercise-panel">
        <div className="single-webcam-container">
          {exerciseFrame ? (
            <img
              src={exerciseFrame}
              alt="Exercise Analysis"
              className="single-webcam-view"
            />
          ) : (
            <p>웹캠 데이터를 가져오는 중...</p>
          )}
          <p className="single-video-label">운동 분석 화면</p>
        </div>
        <div className="single-exercise-status">
          {!success && !fail && (
            <div className="single-exercise-stat">
              <p className="single-exercise-stat-p">
                팔굽혀 펴기{" "}
                <span className="single-exercise-stat-span">
                  {repCount}/10회
                </span>
              </p>
              <p className="single-exercise-stat-p">
                운동 정확도{" "}
                <span className="single-exercise-stat-span">{accuracy}%</span>
              </p>
              <div className="exercise-status-container">
                <ExerciseStatus
                  accuracy={accuracy}
                  isGameStarted={isGameStarted}
                  timeLeft={timeLeft}
                  timeSpend={timeSpend}
                />
              </div>
            </div>
          )}
          {success && <img className="success" src={SUCCESS} alt="success" />}
          {fail && <img className="fail" src={FAIL} alt="fail" />}
        </div>
      </div>

      {showResult && (
        <SingleGameResult
          isWin={winorlose}
          accuracy={avgAcc}
          calories={calorie}
        />
      )}
    </div>
  );
};

export default SingleGamePlay;
