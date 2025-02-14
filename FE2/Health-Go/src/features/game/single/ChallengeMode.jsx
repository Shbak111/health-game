import './ChallengeMode.css';
import { useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { useNavigate, useLocation } from 'react-router-dom';
import { getStompClient } from "../../../middleware/websocketMiddleware";
import ExerciseStatus from "./ExerciseStatus";
import SUCCESS from "../../../assets/images/SUCCESS.png";
import FAIL from "../../../assets/images/FAIL.png";

// 캐릭터 이미지 import
import man1 from '../../../assets/images/character/man1.png';
import man2 from '../../../assets/images/character/man2.png';
import man3 from '../../../assets/images/character/man3.png';
import woman1 from '../../../assets/images/character/woman1.png';
import woman2 from '../../../assets/images/character/woman2.png';
import woman3 from '../../../assets/images/character/woman3.png';

// 몬스터 이미지 import
import challengeMonster from '../../../assets/images/monster/challengemonster.png';

const ChallengeMode = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { roomId } = location.state || {};

  const stompClient = getStompClient();
  const isConnected = useSelector((state) => state.websocket.isConnected);
  const user = useSelector((state) => state.auth.user);

  // 기본 상태
  const [timeLeft, setTimeLeft] = useState(300); // 5분 제한시간
  const [turnTimeLeft, setTurnTimeLeft] = useState(5); // 턴 시간
  const [exerciseCount, setExerciseCount] = useState(0);
  const [requiredCount, setRequiredCount] = useState(0);
  const [accuracy, setAccuracy] = useState(0);
  const [combo, setCombo] = useState(0);
  const [damage, setDamage] = useState(0);
  const [monsterHP, setMonsterHP] = useState(1000);
  const [maxMonsterHP, setMaxMonsterHP] = useState(1000);
  const [exerciseFrame, setExerciseFrame] = useState(null);
  const [currentAction, setCurrentAction] = useState(null);
  const [totalDamage, setTotalDamage] = useState(0); // 누적 데미지 추가
  
  // 게임 상태
  const [isGameStarted, setIsGameStarted] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [prepareTime, setPrepareTime] = useState(3);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showFail, setShowFail] = useState(false);

  // 캐릭터 관련 state 추가
  const [playerCharacter, setPlayerCharacter] = useState(null);
  const [monsterCharacter, setMonsterCharacter] = useState(null);

  // 웹캠 연결 상태 추가
  const [isWebcamConnected, setIsWebcamConnected] = useState(false);

  // 캐릭터 이미지 매핑
  const characterImages = {
    1: man1,
    2: man2,
    3: man3,
    4: woman1,
    5: woman2,
    6: woman3
  };

  // 캐릭터 이미지 설정
  useEffect(() => {
    if (user && user.characterImg) {
      console.log("Setting player character:", user.characterImg);
      setPlayerCharacter(characterImages[user.characterImg]);
    }
  }, [user]);

  // 몬스터 이미지 설정
  useEffect(() => {
    console.log("Setting challenge monster");
    setMonsterCharacter(challengeMonster);
  }, []);

  // roomId 체크 및 리다이렉트
  useEffect(() => {
    if (!roomId) {
      console.error("No roomId provided");
      navigate('/single');
      return;
    }
  }, [roomId, navigate]);

  useEffect(() => {
    console.log("User data:", user);
  }, [user]);

  // ✅ FastAPI 웹캠 연결
  useEffect(() => {
    if (!isGameStarted) return; // 게임 시작 시에만 웹캠 연결

    const ws = new WebSocket("ws://localhost:8000/ws");

    ws.onopen = () => {
      console.log("✅ ChallengeMode - 웹캠 WebSocket 연결 성공");
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setExerciseFrame(`data:image/jpeg;base64,${data.image}`);
        if (!isWebcamConnected) setIsWebcamConnected(true);
      } catch (error) {
        console.error("❌ ChallengeMode - 웹캠 데이터 처리 중 에러:", error);
      }
    };

    ws.onerror = (error) => {
      console.error("❌ ChallengeMode - 웹캠 WebSocket 오류:", error);
    };

    return () => {
      if (ws) {
        ws.close();
        console.log("❌ ChallengeMode - 웹캠 연결 해제");
      }
    };
  }, [isGameStarted]);

  // ✅ 게임 시작 함수 수정
  const onGameStart = () => {
    if (!roomId || !stompClient || !isConnected || !user) {
      console.error("게임 시작 불가");
      return;
    }

    setIsPreparing(true);
    setPrepareTime(3);
    
    // 3초 후 게임 시작
    setTimeout(() => {
      console.log("게임 시작 요청");
      stompClient.publish({
        destination: "/game/solo/start_game",
        body: JSON.stringify({
          roomid: roomId,
          difficulty: 4,
          nickname: user.nickname
        })
      });

      setIsGameStarted(true);
      setTimeLeft(300);
    }, 3000);
  };

  // 게임 종료 처리 함수 추가
  const handleGameEnd = () => {
    console.log("게임 종료, 누적 데미지:", totalDamage);
    stompClient.publish({
      destination: "/game/solo/end_game",
      body: JSON.stringify({
        roomid: roomId,
        nickname: user.nickname,
        totalDamage: totalDamage
      })
    });
    // 게임 종료 후 처리 (예: 결과 화면으로 이동)
    navigate('/result', { state: { totalDamage } });
  };

  // 턴 종료 처리를 위한 useEffect
  useEffect(() => {
    if (!isGameStarted || !currentAction) return;

    if (turnTimeLeft === 0) {
      // 턴이 끝나면 결과 표시 후 다음 운동 준비
      if (accuracy >= 50 && exerciseCount >= requiredCount) {
        setShowSuccess(true);
        setTimeout(() => {
          setShowSuccess(false);
          setIsPreparing(true);
          setPrepareTime(3);
        }, 1000);
      } else {
        setShowFail(true);
        setTimeout(() => {
          setShowFail(false);
          setIsPreparing(true);
          setPrepareTime(3);
        }, 1000);
      }
    }
  }, [turnTimeLeft, accuracy, exerciseCount, requiredCount, currentAction, isGameStarted]);

  // 준비 시간 카운트다운
  useEffect(() => {
    let timer;
    if (isPreparing && prepareTime > 0) {
      timer = setInterval(() => {
        setPrepareTime(prev => prev - 1);
      }, 1000);
    } else if (isPreparing && prepareTime === 0) {
      setIsPreparing(false);
      setTurnTimeLeft(5);  // 준비 시간 종료 시에만 턴 시간 설정
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPreparing, prepareTime]);

  // 메인 타이머 (준비 시간 동안 멈춤)
  useEffect(() => {
    let timer;
    if (isGameStarted && !isPreparing && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            handleGameEnd();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isGameStarted, isPreparing, timeLeft]);

  // 턴 타이머
  useEffect(() => {
    let timer;
    if (isGameStarted && !isPreparing && turnTimeLeft > 0) {
      timer = setInterval(() => {
        setTurnTimeLeft(prev => prev - 1);
      }, 1000);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isGameStarted, isPreparing, turnTimeLeft]);

  // 데미지 업데이트 시 누적 데미지 계산
  useEffect(() => {
    setTotalDamage(prev => prev + damage);
  }, [damage]);

  // ✅ 웹소켓 구독
  useEffect(() => {
    if (!isConnected || !stompClient || !roomId || !isGameStarted) return;

    const statusSubscription = stompClient.subscribe(`/topic/${roomId}/status`, (message) => {
      try {
        if (message.body === "game start") {
          console.log("Game start message received");
          return;
        }

        const data = JSON.parse(message.body);
        
        // 플레이어 정보 업데이트
        if (data.status?.players?.[user.nickname]) {
          const player = data.status.players[user.nickname];
          setExerciseCount(prev => player.count ?? prev);
          setCombo(prev => player.combo ?? prev);
          setDamage(prev => player.damage ?? prev);
          setTotalDamage(prev => prev + (player.damage ?? 0));
        }

        // 몬스터 HP 업데이트
        if (data.status?.monster?.[0]?.hp !== undefined) {
          setMonsterHP(data.status.monster[0].hp);
        }

        // 턴 시간 업데이트
        if (data.status?.actionTime !== undefined) {
          setTurnTimeLeft(data.status.actionTime);
        }
      } catch (error) {
        console.error("Status 데이터 처리 중 에러:", error);
      }
    });

    const prepareSubscription = stompClient.subscribe(`/topic/${roomId}/prepare`, (message) => {
      try {
        const data = JSON.parse(message.body);
        console.log("Received prepare:", data);

        if (data.status === "PREPARE" && data.nextAction) {
          setIsPreparing(true);
          setPrepareTime(3);
          setCurrentAction(data.nextAction);
          setRequiredCount(data.nextAction.normalCount || 0);
          setExerciseCount(0);
        }
      } catch (error) {
        console.error("Prepare 데이터 처리 중 에러:", error);
      }
    });

    return () => {
      statusSubscription.unsubscribe();
      prepareSubscription.unsubscribe();
    };
  }, [isConnected, stompClient, roomId, user?.nickname, isGameStarted]);

  return (
    <div className="challenge-container">
      {!isGameStarted ? (
        // 시작 화면
        <div className="challenge-start-screen">
          <h2>챌린지 모드</h2>
          <div className="challenge-battle-scene">
            {playerCharacter && <img src={playerCharacter} alt="Player" className="challenge-player-character" />}
            {monsterCharacter && <img src={monsterCharacter} alt="Monster" className="challenge-monster-character" />}
          </div>
          <button className="challenge-start-button" onClick={onGameStart}>
            게임 시작
          </button>
        </div>
      ) : (
        // 게임 화면
        <>
          <div className="challenge-header">
            <div className="challenge-timer">남은 시간: {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</div>
            <div className="challenge-turn-timer">턴 시간: {turnTimeLeft}초</div>
            <div className="challenge-combo">콤보: {combo}</div>
            <div className="challenge-total-damage">누적 데미지: {totalDamage}</div>
          </div>

          <div className="challenge-monster-hp-container">
            <div className="challenge-monster-hp-bar" style={{width: `${(monsterHP/maxMonsterHP) * 100}%`}}></div>
            <span>{monsterHP}/{maxMonsterHP}</span>
          </div>

          <div className="challenge-exercise-container">
            <div className="challenge-webcam-view">
              {isWebcamConnected ? (
                exerciseFrame ? <img src={exerciseFrame} alt="Exercise Analysis" /> : <div>프레임 수신 대기중...</div>
              ) : (
                <div>웹캠 연결 중...</div>
              )}
            </div>
            
            <div className="challenge-exercise-info">
              {currentAction && (
                <>
                  <h3>{currentAction.type}</h3>
                  <p>목표 횟수: {requiredCount}회</p>
                  <p>현재 횟수: {exerciseCount}회</p>
                  <p>정확도: {accuracy}%</p>
                  <p>데미지: {damage}</p>
                </>
              )}
            </div>
          </div>

          {isPreparing && (
            <div className="challenge-prepare-overlay">
              <div className="challenge-prepare-content">
                <h2>다음 운동 준비</h2>
                <h1>{prepareTime}</h1>
                {currentAction && <h3>다음 운동: {currentAction.type}</h3>}
              </div>
            </div>
          )}

          {showSuccess && <img className="challenge-result-icon" src={SUCCESS} alt="Success" />}
          {showFail && <img className="challenge-result-icon" src={FAIL} alt="Fail" />}
        </>
      )}
    </div>
  );
};

export default ChallengeMode;