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
import heavyPunchSound from '../../../assets/audio/attack/heavy_punch2.mp3';
import attackFailSound from '../../../assets/audio/attack/attack_fail.mp3';
import lightningSound from '../../../assets/audio/attack/straight_punch.mp3';
import knockoutSoundEffect from '../../../assets/audio/attack/knocking_out.mp3';
import ExerciseGuide from "../ExerciseGuide";
import countDownSound from '../../../assets/audio/game/countDown.mp3';
import { useWebcam } from '../../../commons/webcam/hooks/useWebcam';
import shieldImage from "../../../assets/images/shield.png";
//사진 import를 위해 환경변수를 이용한 경로 지정
const API_URL = import.meta.env.VITE_API_URL;

const SingleGamePlay = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const roomId = location.state?.roomId || null; // ✅ `stageMode.jsx`에서 전달된 roomId
  const difficulty = location.state?.difficulty || 1;
  const nickname = useSelector((state) => state.auth.user?.nickname); // ✅ Redux에서 현재 로그인한 유저 닉네임 가져오기 // ✅ 현재 플레이어 닉네임 (임시 값)

  const isConnected = useSelector((state) => state.websocket.isConnected); // ✅ WebSocket 연결 상태 가져오기
  const stompClient = getStompClient(); // ✅ Redux에서 WebSocket 클라이언트 가져오기

  // ✅ 운동 정확도 관련 상태
  //  !!!모듈화로 아래 3줄 분리
  // const [accuracy, setAccuracy] = useState(0); // 운동 정확도 상태
  // const [exerciseFrame, setExerciseFrame] = useState(null); // 웹캠 분석 이미지
  // const [repCount, setRepCount] = useState(0);  // 운동 개수 count

  // const currentExercise = "스쿼트"; // ✅ 현재 선택된 운동 (임시로 "스쿼트" 고정)
  //Cannot access '$' before initialization 에러에 의한 순서 변경
  const [exerciseGuide, setExerciseGuide] = useState(ExerciseGuide[1]);

  //모듈화 해둔 부분 추가!!!
  const { exerciseFrame, accuracy, repCount, setRepCount, videoRef, canvasRef,isResetting } = useWebcam(exerciseGuide.eng);

  const [turn, setTurn] = useState(1);
  const [maxTurn, setMaxTurn] = useState(10);
  const [face, setFace] = useState(0); // 필요없으면 지워도 됨
  const [turnType, setTurnType] = useState("ATTACK"); // ✅ 기본값: ATTACK
  const [showResult, setShowResult] = useState(false); // 결과 모달 상태
  const [showExerciseModal, setShowExerciseModal] = useState(true); // 운동 가이드 모달 상태
  const [timeLeft, setTimeLeft] = useState(30); // ✅ 운동 제한시간 30초
  const [timeSpend, setTimeSpend] = useState(0); // 운동 진행시간(tts 때문에 만듦)
  const accuracyIntervalRef = useRef(null); // ✅ 정확도 전송을 관리할 Ref
  const [playerCharacter, setPlayerCharacter] = useState(null); // ✅ 플레이어 캐릭터 상태 추가
  const [monsterCharacter, setMonsterCharacter] = useState(null); // ✅ 몬스터 캐릭터 상태 추가
  const [playerAttack, setPlayerAttack] = useState(null); // 몬스터 공격 이미지 상태 추가
  const [monsterAttack, setMonsterAttack] = useState(null); // 몬스터 공격 이미지 상태 추가
  const [shield, setShield] = useState(null)  // 방어 성공 이미지 추가

  const [avgAcc, setavgAcc] = useState(0); // ✅ 평균 정확도 상태 추가
  const [calorie, setcalorie] = useState(0); // ✅ 소모 칼로리 상태 추가
  const [winorlose, setwinorlose] = useState(null); // ✅ 승패 여부 상태 추가

  const [countdown, setCountdown] = useState(null); // ✅ 카운트다운 상태 추가
  const [showCountdown, setShowCountdown] = useState(false); // ✅ 카운트다운 표시 여부
  const [isGameStarted, setIsGameStarted] = useState(false); // ✅ 게임 시작 여부 상태 추가


  const [exerciseGif, setExerciseGif] = useState(null); // 운동 GIF 설정
  const [maxCount, setMaxCount] = useState(null); // 목표 운동 개수

  const [playerHP, setPlayerHP] = useState(null); // 플레이어 체력
  const [enemyHP, setEnemyHP] = useState(null); // 몬스터 체력
  const [maxPlayerHP, setMaxPlayerHP] = useState(1000); // 플레이어의 최대 HP
  const [maxEnemyHP, setMaxEnemyHP] = useState(null); // 몬스터의 최대 HP
  const [currentMonsterFace, setCurrentMonsterFace] = useState(0); // 현재 몬스터 식별

  const [prevTurnType, setPrevTurnType] = useState("ATTACK"); // 이전 턴 타입 저장
  const [attackAnimation, setAttackAnimation] = useState(false); // 공격 애니메이션 발동
  const [defenseAnimation, setDefenseAnimation] = useState(false); // 방어 애니메이션 발동
  const [damageText, setDamageText] = useState(""); // 데미지 텍스트
  const [attackSuccess, setAttackSuccess] = useState(null); // 공격 성공 여부
  const [defenseSuccess, setDefenseSuccess] = useState(null); // 방어 성공 여부
  const [damagePosition, setDamagePosition] = useState({
    top: "30%",
    left: "80%",
  }); // 데미지 텍스트 기본 위치
  const [userDead, setUserDead] = useState(null);
  const [monsterDead, setMonsterDead] = useState(null);

  // ✅ 상태 추가
  const [playerHPBar, setPlayerHPBar] = useState("100%");
  const [enemyHPBar, setEnemyHPBar] = useState("100%");

  const [showPauseModal, setShowPauseModal] = useState(false);

  const [success, setSuccess] = useState(false);
  const [fail, setFail] = useState(false);

  // Audio 객체 생성 - 변수명 일치시키기
  const [attackSound] = useState(new Audio(heavyPunchSound));
  const [failSound] = useState(new Audio(attackFailSound));
  const [lightningAttackSound] = useState(new Audio(lightningSound));
  const [knockoutSound] = useState(new Audio(knockoutSoundEffect));

  // ✅ 일시 정지 버튼 클릭 → 기존 요청 함수 호출 후 모달 표시
  const handlePause = () => {
    sendPauseRequest();
    setShowPauseModal(true);
  };

  // ✅ 게임 재개 버튼 클릭 → 기존 요청 함수 호출 후 모달 닫기
  const handleResume = () => {
    sendResumeRequest();
    setShowPauseModal(false);
  };

  useEffect(() => {
    console.log('현재 API_URL:', API_URL);
    // 예시 경로 생성해서 확인
    const samplePath = '/images/characters/char1_start.png';
    console.log('생성되는 전체 URL 예시:', `${API_URL}${samplePath}`);
  }, []);

  // ✅ 체력 변경 시 체력 바 업데이트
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

  // ✅ 카운트다운 시작 함수
  const startCountdown = () => {
    console.log(`🕒 카운트다운 시작 → 현재 턴: ${turn}`);

    // 카운트다운 효과음 재생
    const audio = new Audio(countDownSound);
    audio.play();

    setIsGameStarted(false);
    setMonsterDead(false);
    setShowExerciseModal(false);
    setShowCountdown(true);
    setRepCount(0);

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

  const wsRef = useRef(null);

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

      // ✅ 게임 종료 WebSocket 구독 추가
      const resultSubscription = stompClient.subscribe(
        `/topic/${roomId}/result`,
        (message) => {
          const resultData = JSON.parse(message.body);
          console.log("🎯 게임 종료 결과 수신: ", resultData);

          if (resultData.result) {
            console.log("🏁 게임 종료 결과: ", resultData);
            stopAccuracyUpdate();
            setShowResult(true); // ✅ 결과 모달 표시
            setavgAcc(resultData.result[nickname].avgAcc);
            setcalorie(resultData.result[nickname].calorie);
            setwinorlose(resultData.result[nickname].winLose);
            console.log(avgAcc)
          }
        }
      );

      const subscription = stompClient.subscribe(
        `/topic/${roomId}/status`,
        (message) => {
          const data = JSON.parse(message.body);
          // console.log("📩 받은 메시지:", data);

          if (data.status) {
            setTimeLeft(data.status.actionTime); // ✅ 백엔드에서 받은 제한 시간 반영

            if (data.status.turn === 1) {
              if (difficulty === 1) {
                setMaxEnemyHP(100);
              }
              if (difficulty === 2) {
                setMaxEnemyHP(1000);
              }
              if (difficulty === 3) {
                setMaxEnemyHP(2500);
              }
            }

            // ✅ 조건문 없이 그대로 반영
            setTimeSpend(data.status.spendTime);
            setTurn(data.status.turn);
            setMaxTurn(data.status.maxTurn);
            setFace(data.status.face);
            setExerciseGif(`${API_URL}/images${data?.status.players?.[nickname]?.action?.path}`);
            if (data.status.turn !== 1) {
              // setTimeout(() => {
              setTurnType(data.status.players?.[nickname].type); // ✅ 백엔드에서 받은 공격/방어 턴 반영
              // }, 3000);
            } else {
              setTurnType(data.status.players?.[nickname].type); // ✅ 백엔드에서 받은 공격/방어 턴 반
            }

            if (difficulty === 1) {
              setMaxCount(data?.status.players?.[nickname]?.action?.easyCount);
            }
            if (difficulty === 2) {
              setMaxCount(data?.status.players?.[nickname]?.action?.normalCount);
            }
            if (difficulty === 3) {
              setMaxCount(data?.status.players?.[nickname]?.action?.hardCount);
            }

            setPlayerCharacter(
              `${API_URL}/images${data?.status.players?.[nickname]?.standingImg}`
            ); // ✅ 백엔드에서 받은 캐릭터 반영
            if (currentMonsterFace !== data.status.face) {
              setTimeout(() => {
                setMonsterCharacter(
                  `${API_URL}/images${
                    data?.status.monster?.[data.status.face]?.standingImg
                  }`
                ); // ✅ 백엔드에서 받은 몬스터 캐릭터 반영
              }, 3000);
            } else {
              setMonsterCharacter(
                `${API_URL}/images${
                  data?.status.monster?.[data.status.face]?.standingImg
                }`
              ); // ✅ 백엔드에서 받은 몬스터 캐릭터 반영
            }


            const newExercise = data?.status.players?.[nickname]?.action?.actionId;
            const newGuide = ExerciseGuide[newExercise];
            setExerciseGuide(newGuide);
            if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && newGuide) {
              wsRef.current.send(JSON.stringify({ exerciseType: newGuide.eng }));
            }

            if (data.status) {
              const playerData = data.status.players?.[nickname];
              const monsterData = data.status.monster?.[data.status.face];

              if (playerData) {
                // ✅ 첫 번째 턴이라면 maxPlayerHP를 설정
                console.log("턴정보", data.status.turn);
                setPlayerHP(playerData.hp);
              }

              // ✅ 몬스터 체력 업데이트 (기존 몬스터와 다를 경우에만 maxEnemyHP 업데이트)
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
                    setCurrentMonsterFace(data.status.face); // 현재 몬스터 갱신
                  }, 3000);
                } else {
                  setEnemyHP(monsterData.hp);
                }
              }
            }

            console.log("🔄 백에서 받은 데이터: ", data.status);
          }

          // ✅ 턴이 바뀌면 일시정지 요청 및 모달 열기
          if (
            data.status.actionTime === 30 &&
            data.status.turn !== turn &&
            data.status.turn <= maxTurn &&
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
      if (stompClient && isConnected && roomId) {
        console.log(`🔗 웹소켓 구독 추가: /topic/${roomId}/calculateTime`);

        const calculateSubscription = stompClient.subscribe(
          `/topic/${roomId}/calculateTime`,
          (message) => {
            const data = JSON.parse(message.body);
            console.log("⚡ 데미지 계산 및 로그 메시지 수신: ", data);

            
            // 받은 데이터 활용 (예: HP 업데이트, 애니메이션 실행 등)
            if (data.calculateTime) {
              console.log("🎯 새로운 턴이 시작됩니다!", data.calculateTime);
              setPlayerAttack(`${API_URL}/images${data?.calculateTime.players?.[nickname]?.attackAni}`)
              setMonsterAttack(`${API_URL}/images/monsters/${data?.calculateTime.monster?.[data.calculateTime.face]?.type?.toLowerCase()}${data?.calculateTime.face + 1}_attack_animation.png`)
              
              // 추가적으로 데미지 관련 UI 업데이트 등 가능
              setTimeLeft(data.calculateTime.actionTime);
            }

            // 공격 턴이 끝났을 때!
            if (data?.calculateTime?.players?.[nickname]?.type === "ATTACK") {
              console.log("공격 애니메이션 들어간다잉!");
              setAttackAnimation(true);
              setPlayerCharacter(
                `${API_URL}/images${data?.calculateTime.players?.[nickname]?.attackImg}`
              ); // ✅ 백엔드에서 받은 캐릭터 반영

              // 공격 성공 시 애니메이션과 사운드 설정
              if (
                data?.calculateTime?.players?.[nickname]?.success === "TRUE"
              ) {
                attackSound.currentTime = 0;  // 사운드 위치 초기화
                attackSound.play();  // 성공 사운드 재생
                setSuccess(true);
                setAttackSuccess("user-attack-success");
                setDamageText(`-${data?.calculateTime?.players?.[nickname]?.damage}`);
                setDamagePosition({ top: "30%", left: "80%" });
              } else {
                // 공격 실패 시 애니메이션과 사운드 설정
                failSound.currentTime = 0;  // 사운드 위치 초기화
                failSound.play();  // 실패 사운드 재생
                setFail(true);
                setAttackSuccess("user-attack-fail");
                setDamageText("Miss");
                setDamagePosition({ top: "30%", left: "80%" });
                console.log("damage-text", damageText)
              }

              // 몬스터 사망 애니메이션
              console.log(
                "몬스터 hp :",
                data?.calculateTime?.monster?.[face]?.hp
              );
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
                  `${API_URL}/images${data?.calculateTime.players?.[nickname]?.standingImg}`
                ); // ✅ 백엔드에서 받은 캐릭터 반영
              }, 1000);
            }

            // 방어 턴이 끝났을 때!
            if (
              data?.calculateTime?.players?.[nickname]?.type === "DEFENSE" &&
              data?.calculateTime?.players?.[nickname]?.success !== null
            ) {
              console.log("방어 애니메이션 들어간다잉!");
              setDefenseAnimation(true);
              setMonsterCharacter(
                `${API_URL}/images${data?.calculateTime.monster?.[face]?.attackImg}`
              );
              

              // 방어 성공 시 애니메이션과 사운드 설정
              if (
                data?.calculateTime?.players?.[nickname]?.success === "TRUE"
              ) {
                lightningAttackSound.currentTime = 0;
                lightningAttackSound.play();
                setSuccess(true);
                setDefenseSuccess("user-defense-success");
                setDamageText("방어 성공!");
                setDamagePosition({ top: "30%", left: "30%" });
                setShield(shieldImage)
              } else {
                // 방어 실패 시 애니메이션과 사운드 설정
                knockoutSound.currentTime = 0;
                knockoutSound.play();
                setFail(true);
                setDefenseSuccess("user-defense-fail");
                setDamageText(`-${data?.calculateTime?.monster?.[face]?.damage}`);
                setDamagePosition({ top: "30%", left: "10%" });
              }

              // 유저 사망 애니메이션
              console.log(
                "유저 hp :",
                data?.calculateTime?.players?.[nickname]?.hp
              );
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
                  `${API_URL}/images${data?.calculateTime.monster?.[face]?.standingImg}`
                );
                setShield(null)
              }, 1000);
            }
          }
        );
        return () => {
          subscription.unsubscribe(); // ✅ 구독 중복 방지
          resultSubscription.unsubscribe(); // ✅ 결과 구독 해제
          calculateSubscription.unsubscribe(); // ✅ 구독 중복 방지
        };
      }
    }
  }, [isConnected, roomId, currentMonsterFace, turnType]);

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
      setIsGameStarted(false);
    }
  };

  // 게임 재개 요청
  const sendResumeRequest = () => {
    if (stompClient && isConnected) {
      stompClient.publish({
        destination: `/game/solo/${roomId}/resume`,
      });
      console.log("게임 재개 요청 보냄");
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

      // 모달 닫을 때 재개 요청
      stompClient.publish({
        destination: `/game/solo/${roomId}/turn`,
      });

      setIsGameStarted(true); // ✅ 게임 재개 시 정확도 전송 재활성화
    }

    console.log("✅ 모달 닫힘");
    setShowExerciseModal(false); // ✅ 모달 닫기
  };

  // 정확도가 바뀔 때마다 서버에 정확도 전송
  useEffect(() => {
    if (isGameStarted && stompClient && isConnected && !isResetting) {
      console.log(`📡 정확도 업데이트: ${accuracy}%`);
      
      console.log("전송 정확도 :", accuracy)
      console.log("전송 개수 :", repCount)
      // 정확도가 변경될 때마다 서버로 전송
      stompClient.publish({
        destination: `/game/solo/${roomId}/acc`,
        body: JSON.stringify({
          nickname: nickname,
          accuracy: parseInt(accuracy, 10),
          count: parseInt(repCount, 10),
        }),
      });
  
      // ✅ 게임이 멈추거나 컴포넌트가 언마운트될 때 실행할 cleanup 함수 유지
      return () => {
        stopAccuracyUpdate();
      };
    }
  }, [repCount, isGameStarted, stompClient, isConnected, isResetting]); // ✅ 정확도가 변경될 때마다 실행
  

  const playerAttackAnimationSrc = playerCharacter
    ? playerCharacter
      .replace("_start.png", "_attack_animation.png")
      .replace("_attack.png", "_attack_animation.png")
      .replace("_standing.png", "_attack_animation.png")
    : null;
  const monsterAttackAnimationSrc = monsterCharacter
    ? monsterCharacter
    .replace("_standing", "_attack_animation")
    : null;
  return (
    <div className="singlegameplay-container">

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

      <div className="singlegameplay-container">
        {/* ✅ 일시 정지 버튼 */}
        <button className="pause-button" onClick={handlePause}>
          ⏸
        </button>

        {/* ✅ 일시 정지 모달 */}
        {showPauseModal && (
          <div className="pause-modal">
            <h2>게임이 일시정지되었습니다</h2>
            <div className="pause-modal-buttons">
              <button className="resume-button" onClick={handleResume}>
                게임 재개
              </button>
              <button className="exit-button" onClick={() => navigate("/main", {replace: true})}>
                게임 나가기
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 중앙에 운동 제한 시간 및 남은 턴 표시 */}
      <div className="single-game-timer">
        <h2>제한 시간: {timeLeft}s</h2>
        <h2>현재 턴: {turn}/{maxTurn}</h2>
      </div>

      {/* ✅ 운동 가이드 모달 */}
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
                alt={`${exerciseGuide.title} 예시`}
                className="single-exercise-example-img"
                onError={(e) => {
                  console.error('운동 GIF 로드 실패:', e.target.src);
                }}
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

      {/* 체력 바 & 타이머 */}
      <div className="single-game-status">
        <div className="single-hp-bar-container">
          <div className="single-hp-bar player" style={{ width: playerHPBar }}></div>
        </div>

        <div className="single-hp-bar-container">
          <div className="single-hp-bar enemy" style={{ width: enemyHPBar }}></div>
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
        <div className="single-player-box">
          <img
            src={playerCharacter}
            alt="Player"
            className={`single-character-player ${
              (defenseSuccess === "user-defense-fail" ? "user-hit" : "") ||
              (userDead ? "user-dead" : "")
            }`}
          />
          <p className="single-nickname">{nickname}</p>
        </div>
        {attackAnimation && (
          <img src={playerAttackAnimationSrc} alt="attack-img" className="user-attack-img" />
        )}
        {/* {attackAnimation && speakText("공격 들어간다잉!")} */}
        {defenseAnimation && (
          <img
          src={monsterAttack} // 여기가 보스 공격 이미지 부분인 것 같다.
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
        {defenseSuccess === "user-defense-success" && <img src={shieldImage} alt="shield" className="shield-img" />}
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
        <div className="single-monster-box">
          <img
            src={monsterCharacter}
            alt="Enemy"
            className={`single-character-enemy ${
              (attackSuccess === "user-attack-success" ? "enemy-hit" : "") ||
              (monsterDead ? "monster-dead" : "")
            }`}
          />
          <p className="single-nickname">Phase {face + 1}</p>
        </div>
      </div>

      {/* 웹캠 & 운동 상태 */}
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
                {/* 개수 count 로직 완성 후 주석 해제 */}
                {exerciseGuide.title}
                {exerciseGuide.eng !== "PLANK" && <span className="single-exercise-stat-span">{repCount}/{maxCount}회</span>}
                {exerciseGuide.eng === "PLANK" && <span className="single-exercise-stat-span">{timeLeft}초</span>}
                {/* 팔굽혀 펴기 <span className="single-exercise-stat-span">{repCount}/10회</span> */}
              </p>
              <p className="single-exercise-stat-p">
                운동 정확도 <span className="single-exercise-stat-span">{accuracy}%</span>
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
          {success && <img className="success" src={SUCCESS} />}
          {fail && <img className="fail" src={FAIL} />}
        </div>
      </div>

      {/* 게임 결과 모달 */}
      {showResult && (
        <SingleGameResult
          isWin={winorlose}
          accuracy={avgAcc}
          calories={calorie}
        />
      )}
      <video ref={videoRef} style={{ display: "none" }} />
      <canvas ref={canvasRef} style={{ display: "none" }} />
    </div>
  );
};

export default SingleGamePlay;
