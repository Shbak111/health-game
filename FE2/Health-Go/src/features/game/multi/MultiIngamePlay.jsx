import { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import { getStompClient } from "../../../middleware/websocketMiddleware"; // ✅ WebSocket 가져오기
import squatGif from "../../../assets/workout/squat_10.gif"; // ✅ GIF 파일 추가
import { useRef } from "react";
import { useNavigate } from "react-router-dom";
import SUCCESS from "../../../assets/images/SUCCESS.png";
import FAIL from "../../../assets/images/FAIL.png";
import ExerciseStatus from "../single/ExerciseStatus";
import SingleGameResult from "../single/SingleGameResult";
import "./MultiIngamePlay.css";
import { configureStore } from "@reduxjs/toolkit";
import ExerciseGuide from "../ExerciseGuide";
import heavyPunchSound from "../../../assets/audio/attack/heavy_punch3.mp3";
import attackFailSound from "../../../assets/audio/attack/attack_fail.mp3";
import maleDefenseFailSound from "../../../assets/audio/defense/death_male1.mp3";
import femaleDefenseFailSound from "../../../assets/audio/defense/death_female1.mp3";
import defenseSuccessSound from "../../../assets/audio/attack/straight_punch.mp3";
import maleDeathSound from "../../../assets/audio/defense/death_male2.mp3";
import femaleDeathSound from "../../../assets/audio/defense/death_female3.mp3";

// // ✅ 운동 가이드 데이터
// const EXERCISE_GUIDES = {
//   스쿼트: {
//     title: "스쿼트",
//     description: [
//       "어깨너비보다 약간 넓게 다리를 벌립니다.",
//       "무릎이 발끝을 넘지 않도록 주의합니다.",
//       "허리를 곧게 펴고, 엉덩이를 뒤로 빼며 내려갑니다.",
//       "허벅지가 바닥과 수평이 될 때까지 내려갔다가 일어납니다.",
//     ],
//   },
// };

const MultiInGamePlay = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const roomId = location.state?.roomId || null;
  const firstExercise = location.state?.firstExercise || 3;
  const firstEnemyExercise = location.state?.enemyExercise || 3;
  const user = useSelector((state) => state.auth.user);
  const [maxTurn, setMaxTurn] = useState(10);
  const mynickname = useSelector((state) => state.auth.user?.nickname); // ✅ Redux에서 현재 로그인한 유저 닉네임 가져오기 // ✅ 현재 플레이어 닉네임 (임시 값)

  const isConnected = useSelector((state) => state.websocket.isConnected); // ✅ WebSocket 연결 상태 가져오기
  const stompClient = getStompClient(); // ✅ Redux에서 WebSocket 클라이언트 가져오기

  const [player, setPlayer] = useState(false);
  const [enemy, setEnemy] = useState(false);

  const [enemyNickname, setEnemyNickname] = useState(null);

  const [playerHP, setPlayerHP] = useState(null); // 플레이어 체력
  const [enemyHP, setEnemyHP] = useState(null); // 상대 플레이어 체력
  const [maxPlayerHP, setMaxPlayerHP] = useState(1000); // 플레이어의 최대 HP
  const [maxEnemyHP, setMaxEnemyHP] = useState(1000); // 상대 플레이어의 최대 HP

  const [playerCharacter, setPlayerCharacter] = useState(null);
  const [enemyCharacter, setEnemyCharacter] = useState(null);

  // ✅ 운동 정확도 관련 상태
  const [accuracy, setAccuracy] = useState(0); // 운동 정확도 상태
  const [exerciseFrame, setExerciseFrame] = useState(null); // 웹캠 분석 이미지
  const [turn, setTurn] = useState(1);
  const [turnType, setTurnType] = useState(null);
  const [nextExercise, setNextExercise] = useState("스쿼트");
  const [exerciseCount, setExerciseCount] = useState(0); // 수행한 운동 횟수
  const [showResult, setShowResult] = useState(false); // 결과 모달 상태
  const [timeLeft, setTimeLeft] = useState(30); // ✅ 운동 제한시간 30초
  const [timeSpend, setTimeSpend] = useState(0); // 운동 진행시간(tts 때문에 만듦)
  const accuracyIntervalRef = useRef(null); // ✅ 정확도 전송을 관리할 Ref
  const [playerAttack, setPlayerAttack] = useState(null); // 몬스터 공격 이미지 상태 추가
  const [enemyAttack, setEnemyAttack] = useState(null); // 몬스터 공격 이미지 상태 추가
  const [shield, setShield] = useState(null); // 방어 성공 이미지 추가

  const [avgAcc, setavgAcc] = useState(0); // ✅ 평균 정확도 상태 추가
  const [calorie, setcalorie] = useState(0); // ✅ 소모 칼로리 상태 추가
  const [winorlose, setwinorlose] = useState(null); // ✅ 승패 여부 상태 추가

  const [countdown, setCountdown] = useState(null); // ✅ 카운트다운 상태 추가
  const [showCountdown, setShowCountdown] = useState(false); // ✅ 카운트다운 표시 여부
  const [isGameStarted, setIsGameStarted] = useState(false); // ✅ 게임 시작 여부 상태 추가

  const currentExercise = "스쿼트"; // ✅ 현재 선택된 운동 (임시로 "스쿼트" 고정)

  const [prevTurnType, setPrevTurnType] = useState("ATTACK"); // 이전 턴 타입 저장
  const [attackAnimation, setAttackAnimation] = useState(false); // 공격 애니메이션 발동
  const [defenseAnimation, setDefenseAnimation] = useState(false); // 방어 애니메이션 발동
  const [damageText, setDamageText] = useState(""); // 데미지 텍스트
  const [attackSuccess, setAttackSuccess] = useState(null); // 공격 성공 여부
  const [defenseSuccess, setDefenseSuccess] = useState(null); // 방어 성공 여부
  const [damagePosition, setDamagePosition] = useState({
    top: "30%",
    left: "80%",
  });
  // 데미지 텍스트 기본 위치
  const [userDead, setUserDead] = useState(null);
  const [enemyDead, setEnemyDead] = useState(null);

  // ✅ 상태 추가
  const [playerHPBar, setPlayerHPBar] = useState("100%");
  const [enemyHPBar, setEnemyHPBar] = useState("100%");

  const [success, setSuccess] = useState(false);
  const [fail, setFail] = useState(false);

  const [tier, setTier] = useState(null);

  // 운동 종류에 따른 state 세팅
  const [exerciseGuide, setExerciseGuide] = useState(
    ExerciseGuide[firstExercise]
  );
  const [repCount, setRepCount] = useState(0); // 운동 개수 count
  const [maxCount, setMaxCount] = useState(null); // 목표 운동 개수

  // Audio 객체 생성
  const [attackSound] = useState(new Audio(heavyPunchSound));
  const [failSound] = useState(new Audio(attackFailSound));

  // 상대 정보
  const [enemyExercise, setEnemyExercise] = useState(
    ExerciseGuide[firstEnemyExercise]
  );
  const [enemyCount, setEnemyCount] = useState(null);
  const [enemyMaxCount, setEnemyMaxCount] = useState(null);
  const [enemyAccuracy, setEnemyAccuracy] = useState(null);

  useEffect(() => {
    if (!isConnected) {
      navigate("/multi", {
        replace: true,
      });
      return;
    }
  }, [isConnected]);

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
    console.log(`🩸 나의 HP 변경: ${playerHP} / ${maxPlayerHP}`);
  }, [playerHP]);

  useEffect(() => {
    console.log(`👹 상대방 HP 변경: ${enemyHP} / ${maxEnemyHP}`);
  }, [enemyHP]);

  // ✅ 카운트다운 시작 함수
  // ✅ 카운트다운 시작 함수
  const startCountdown = () => {
    console.log(`🕒 카운트다운 시작 → 현재 턴: ${turn}`);

    setIsGameStarted(false); // ✅ 카운트다운 시작 전에 false로 초기화
    setShowCountdown(true);
    setRepCount(0);

    // 1. 다음 운동 안내 표시 (1초 동안)
    setCountdown(`다음 운동: ${exerciseGuide.title}`);

    setTimeout(() => {
      let count = 3;
      setCountdown(count);

      const interval = setInterval(() => {
        setCountdown((prev) => {
          if (prev === 1) {
            clearInterval(interval);
            setCountdown("Game Start");

            setTimeout(() => {
              setShowCountdown(false);
              setCountdown(null);
              setIsGameStarted(true); // ✅ 게임이 시작됨을 기록하여 중복 실행 방지
              onGameStart(); // ✅ 게임 시작 함수 호출
            }, 1000);

            return null; // ✅ 상태를 null로 변경하여 카운트다운 종료
          }
          return prev - 1;
        });
      }, 1000);
    }, 2000); // ✅ "다음 운동" 텍스트가 1초 동안 표시된 후 카운트다운 시작
  };

  // ✅ 플레이어 둘이 입장하면 `startCountdown()` 실행
  useEffect(() => {
    if (player && enemy) {
      console.log("👥 두 플레이어 입장 완료! 카운트다운 시작!");
      setTimeout(() => {
        startCountdown();
      }, 1000);
    }
  }, [player, enemy]);

  // ✅ 턴이 바뀔 때마다 `startCountdown()` 실행
  useEffect(() => {
    if (turn > 1) {
      console.log(`🔄 턴 변경됨 → 새로운 턴 ${turn}, 카운트다운 시작!`);
      setTimeout(() => {
        startCountdown();
      }, 3000);
    }
  }, [turn]);

  const wsRef = useRef(null);

  // ✅ FastAPI WebSocket을 통해 운동 데이터 수신
  useEffect(() => {
    const ws = new WebSocket("ws://localhost:8000/ws");

    ws.onopen = () => {
      console.log("Exercise WebSocket Connected");
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setRepCount(data.rep_count || 0); // 운동 개수 업데이트
        setAccuracy(data.overall_accuracy || 0); // 정확도 수치 업데이트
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
          nickname: mynickname,
        }),
      });
      console.log(`🚪 플레이어 ${mynickname}가 방 ${roomId}에서 퇴장`);
      navigate("/main", { replace: true });
    }
  };

  // ✅ 게임 WebSocket 메시지 수신
  useEffect(() => {
    console.log("a", stompClient);
    console.log("b", isConnected);
    console.log("c", roomId);
    if (stompClient && isConnected && roomId) {
      console.log(`🔗 게임 WebSocket 구독 시작: /topic/${roomId}/status`);
      setPlayer(true);
      setEnemy(true);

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
            setavgAcc(resultData.result[mynickname].avgAcc);
            setcalorie(resultData.result[mynickname].calorie);
            setwinorlose(resultData.result[mynickname].winLose);
          }
        }
      );

      const subscription = stompClient.subscribe(
        `/topic/${roomId}/status`,
        (message) => {
          const data = JSON.parse(message.body);
          console.log("📩 받은 메시지:", data);

          const players = data.status.players;
          console.log(players);

          setEnemyNickname(
            Object.keys(players).find((nickname) => nickname !== mynickname)
          );
          const myData = data.status.players?.[mynickname];
          const enemyData = data.status.players?.[enemyNickname];

          // ✅ 첫 턴이면 MANAGER가 공격, PARTICIPANT가 방어
          if (data.status.turn === 1) {
            setTurnType(myData.grant === "MANAGER" ? "ATTACK" : "DEFENSE");
          } else {
            setTurnType(myData.type);
          }

          setTimeLeft(data.status.actionTime); // ✅ 백엔드에서 받은 제한 시간 반영

          // ✅ 조건문 없이 그대로 반영
          setTimeSpend(data.status.spendTime);
          setTurn(data.status.turn);
          setMaxTurn(data.status.maxTurn);
          setTier(data.status.players[enemyNickname].tier);

          setExerciseCount(data.status.players?.[mynickname]?.count || 0);
          setMaxCount(
            data.status.players?.[mynickname]?.action?.normalCount || 10
          );
          setEnemyCount(data.status.players?.[enemyNickname]?.count || 0);
          setEnemyMaxCount(
            data.status.players?.[enemyNickname]?.action?.normalCount || 0
          );
          setEnemyAccuracy(data.status.players?.[enemyNickname]?.accuracy);

          setExerciseGuide(
            ExerciseGuide[data?.status.players?.[mynickname]?.action?.actionId]
          );
          setEnemyExercise(
            ExerciseGuide[
              data?.status.players?.[enemyNickname]?.action?.actionId
            ]
          );

          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({ exerciseType: exerciseGuide.eng })
            );
          }

          setTurnType(data.status.players?.[mynickname].type); // ✅ 백엔드에서 받은 공격/방어 턴 반영

          setPlayerCharacter(
            `http://localhost:8080${data?.status.players?.[mynickname]?.standingImg}`
          ); // ✅ 백엔드에서 받은 내 캐릭터 반영

          setEnemyCharacter(
            `http://localhost:8080${data?.status.players?.[enemyNickname]?.standingImg}`
          ); // ✅ 백엔드에서 받은 상대방 캐릭터 반영

          if (myData) {
            // ✅ 첫 번째 턴이라면 maxPlayerHP를 설정
            console.log("턴정보", data.status.turn);
            setPlayerHP(myData.hp);
          }

          // ✅ 몬스터 체력 업데이트
          if (enemyData) {
            setEnemyHP(enemyData.hp);
          }

          console.log("🔄 백에서 받은 데이터: ", data.status);

          // ✅ 턴이 바뀌면 일시정지 요청
          if (
            data.status.actionTime === 30 &&
            data.status.turn !== turn &&
            data.status.turn <= maxTurn &&
            data.status.status !== "RESULT"
          ) {
            stopAccuracyUpdate();
            console.log("1", data.status.turn);
            console.log("2", turn);
            sendPauseRequest();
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
              setPlayerAttack(
                `http://localhost:8080${data?.calculateTime.players?.[mynickname]?.attackAni}`
              );
              setEnemyAttack(
                `http://localhost:8080${data?.calculateTime.players?.[enemyNickname]?.attackAni}`
              );

              // 추가적으로 데미지 관련 UI 업데이트 등 가능
              setTimeLeft(data.calculateTime.actionTime);
            }

            // 공격 턴이 끝났을 때!
            if (data?.calculateTime?.players?.[mynickname]?.type === "ATTACK") {
              console.log("공격 애니메이션 들어간다잉!");
              setAttackAnimation(true);
              setPlayerCharacter(
                `http://localhost:8080${data?.calculateTime.players?.[mynickname]?.attackImg}`
              ); // ✅ 백엔드에서 받은 캐릭터 반영

              // 공격 성공 시 애니메이션 설정
              if (
                data?.calculateTime?.players?.[mynickname]?.success === "TRUE"
              ) {
                attackSound.currentTime = 0; // 사운드 위치 초기화
                attackSound.play(); // 공격 성공 사운드 재생
                setSuccess(true);
                setAttackSuccess("user-attack-success");
                setDamageText(
                  `-${data?.calculateTime?.players?.[mynickname]?.damage}`
                );
                setDamagePosition({ top: "30%", left: "80%" });
              } else {
                // 공격 실패 시 애니메이션 설정
                failSound.currentTime = 0; // 사운드 위치 초기화
                failSound.play(); // 공격 실패 사운드 재생
                setFail(true);
                setAttackSuccess("user-attack-fail");
                setDamageText("Miss");
                setDamagePosition({ top: "30%", left: "80%" });
              }

              // 상대방 사망 애니메이션
              console.log(
                "상대방 hp :",
                data?.calculateTime?.players?.[enemyNickname]?.hp
              );
              if (data?.calculateTime?.players?.[enemyNickname]?.hp === 0) {
                setEnemyDead(true);
                // 상대방 사망 사운드 재생
                const enemyCharacterType =
                  data?.calculateTime?.players?.[enemyNickname]?.characterType;
                playDeathSound(enemyCharacterType);
              }
              setTimeout(() => {
                setSuccess(false);
                setFail(false);
                setAttackSuccess(null);
                setDamageText("");
                setAttackAnimation(false);
                setPrevTurnType(turnType);
                setPlayerCharacter(
                  `http://localhost:8080${data?.calculateTime.players?.[mynickname]?.standingImg}`
                ); // ✅ 백엔드에서 받은 캐릭터 반영
              }, 1000);
            }

            // 방어 턴이 끝났을 때!
            if (
              data?.calculateTime?.players?.[mynickname]?.type === "DEFENSE" &&
              data?.calculateTime?.players?.[mynickname]?.success !== null
            ) {
              console.log("방어 애니메이션 들어간다잉!");
              setDefenseAnimation(true);
              setEnemyCharacter(
                `http://localhost:8080${data?.calculateTime.players?.[enemyNickname]?.attackImg}`
              );

              // 방어 성공 시 애니메이션 설정
              if (
                data?.calculateTime?.players?.[mynickname]?.success === "TRUE"
              ) {
                setSuccess(true);
                setDefenseSuccess("user-defense-success");
                setDamageText("방어 성공!");
                setDamagePosition({ top: "30%", left: "30%" });
                setShield(
                  `http://localhost:8080${data?.calculateTime.players?.[mynickname]?.defenseAni}`
                );

                // 방어 성공 사운드 재생
                const audio = new Audio(defenseSuccessSound);
                audio.play();
              } else {
                // 방어 실패 시 애니메이션 설정
                setFail(true);
                setDefenseSuccess("user-defense-fail");
                setDamageText(
                  `-${data?.calculateTime?.players?.[enemyNickname]?.damage}`
                );
                setDamagePosition({ top: "30%", left: "10%" });

                // 캐릭터 타입에 따른 방어 실패 사운드 재생
                const audio = new Audio(
                  user.character_img <= 3
                    ? maleDefenseFailSound
                    : femaleDefenseFailSound
                );
                audio.play();
              }

              // 유저 사망 애니메이션
              console.log(
                "유저 hp :",
                data?.calculateTime?.players?.[mynickname]?.hp
              );
              if (data?.calculateTime?.players?.[mynickname]?.hp === 0) {
                setUserDead(true);
                // 유저 사망 사운드 재생
                playDeathSound(user.character_img);
              }
              setTimeout(() => {
                setSuccess(false);
                setFail(false);
                setDefenseSuccess(null);
                setDamageText("");
                setDefenseAnimation(false);
                setPrevTurnType(turnType);
                setEnemyCharacter(
                  `http://localhost:8080${data?.calculateTime.players?.[enemyNickname]?.standingImg}`
                );
                setShield(null);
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
  }, [isConnected, roomId, turnType]);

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
  };

  // ✅ 게임 시작 시 1초마다 최신 정확도를 서버로 전송
  useEffect(() => {
    if (isGameStarted && stompClient && isConnected) {
      console.log(`✅ 정확도 전송 시작!`);

      console.log(`📡 정확도 업데이트: ${accuracy}%`);

      console.log("전송 정확도 :", accuracy);
      console.log("전송 개수 :", repCount);

      // 정확도가 변경될 때마다 서버로 전송
      stompClient.publish({
        destination: `/game/solo/${roomId}/acc`,
        body: JSON.stringify({
          nickname: mynickname,
          accuracy: parseInt(accuracy, 10),
          count: parseInt(repCount, 10),
        }),
      });

      return () => {
        stopAccuracyUpdate(); // ✅ 게임이 멈추거나 언마운트될 때 정확도 전송 중지
      };
    }
  }, [isGameStarted, turn, repCount]); // ✅ 정확도 전송을 의존성에서 분리

  // 사망 사운드 재생 함수
  const playDeathSound = (characterType) => {
    const audio = new Audio(
      characterType <= 3 ? maleDeathSound : femaleDeathSound
    );
    audio.play();
  };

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

      {/* 중앙에 운동 제한 시간 및 남은 턴 표시 */}
      <div className="single-game-timer">
        <h2>제한 시간: {timeLeft}s</h2>
        <h2>
          현재 턴: {turn}/{maxTurn}
        </h2>
      </div>

      <button className="multi-exit-button" onClick={onExitRoom}>
        게임 나가기
      </button>

      {/* 체력 바 & 타이머 */}
      <div className="single-game-status">
        <div className="single-hp-bar-container">
          <div
            className="single-hp-bar player"
            style={{ width: playerHPBar }}
          ></div>
        </div>

        <div className="single-hp-bar-container">
          <div
            className="single-hp-bar enemy"
            style={{ width: enemyHPBar }}
          ></div>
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

      {/* 나와 상대 플레이어어 */}
      <div className="battle-scene">
        <img
          src={playerCharacter}
          alt="Player"
          className={`character-player ${
            (defenseSuccess === "user-defense-fail" ? "user-hit" : "") ||
            (userDead ? "user-dead" : "")
          }`}
        />
        <div className="mynickname-box">
          <img
            src={`http://localhost:8080${user?.tier}`}
            alt="tier"
            className="my-multigame-tier-img"
          />
          <p className="mynickname-bottom">{mynickname}</p>
        </div>
        {attackAnimation && (
          <img
            src={playerAttack}
            alt="attack-img"
            className="user-attack-img"
          />
        )}
        {/* {attackAnimation && speakText("공격 들어간다잉!")} */}
        {defenseAnimation && (
          <img
            src={enemyAttack}
            alt="attack-img"
            className="enemy-attack-img"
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
          src={enemyCharacter}
          alt="Enemy"
          className={`multi-character-enemy ${
            (attackSuccess === "user-attack-success" ? "enemy-hit" : "") ||
            (enemyDead ? "monster-dead" : "")
          }`}
        />
        <div className="enemynickname-box">
          <img
            src={`http://localhost:8080${tier}`}
            alt="tier"
            className="enemy-multigame-tier-img"
          />
          <p className="enemynickname-bottom">{enemyNickname}</p>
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
        <div className="multi-exercise-status">
          {!success && !fail && (
            <div className="multi-exercise-stat">
              <div className="multi-exercise-stat-container">
              <div className="my-exercise-stat">
                <p className="multi-exercise-stat-title">내 운동 상태</p>
                <p className="single-exercise-stat-p">
                  {exerciseGuide.title}{" "}
                  {exerciseGuide.eng !== "PLANK" && (
                    <span className="single-exercise-stat-span">
                      {repCount}/{maxCount}회
                    </span>
                  )}
                  {exerciseGuide.eng === "PLANK" && (
                    <span className="single-exercise-stat-span">
                      {timeLeft}초
                    </span>
                  )}
                </p>
                <p className="single-exercise-stat-p">
                  운동 정확도{" "}
                  <span className="single-exercise-stat-span">{accuracy}%</span>
                </p>
              </div>
              <hr className="exercise-hr" />
              <div className="enemy-exercise-stat">
                <p className="multi-exercise-stat-title">상대 운동 상태</p>
                <p className="single-exercise-stat-p">
                  {enemyExercise.title}{" "}
                  {enemyExercise.eng !== "PLANK" && (
                    <span className="single-exercise-stat-span">
                      {enemyCount}/{enemyMaxCount}회
                    </span>
                  )}
                  {enemyExercise.eng === "PLANK" && (
                    <span className="single-exercise-stat-span">
                      {timeLeft}초
                    </span>
                  )}
                </p>
                <p className="single-exercise-stat-p">
                  운동 정확도{" "}
                  <span className="single-exercise-stat-span">
                    {enemyAccuracy}%
                  </span>
                </p>
              </div>
              </div>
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
    </div>
  );
};

export default MultiInGamePlay;
