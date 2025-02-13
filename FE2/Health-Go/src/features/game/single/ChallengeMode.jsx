import './ChallengeMode.css';
import { useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { useNavigate, useLocation } from 'react-router-dom';
import { getStompClient } from "../../../middleware/websocketMiddleware";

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

  const accuracyIntervalRef = useRef(null);
  const [timeLeft, setTimeLeft] = useState(300); // 5분 제한시간
  const [totalDamage, setTotalDamage] = useState(0);
  const [squatCount, setSquatCount] = useState(0);
  const [accuracy, setAccuracy] = useState(0);
  const [isGameStarted, setIsGameStarted] = useState(false);
  const [playerCharacter, setPlayerCharacter] = useState(null);
  const [monsterCharacter, setMonsterCharacter] = useState(null);
  const [exerciseFrame, setExerciseFrame] = useState(null);
  
  // 캐릭터 이미지 매핑
  const characterImages = {
    1: man1,
    2: man2,
    3: man3,
    4: woman1,
    5: woman2,
    6: woman3
  };

  useEffect(() => {
    if (!roomId) {
      console.error("No roomId provided");
      navigate('/single');
    }
  }, [roomId, navigate]);

  useEffect(() => {
    console.log("User data:", user);
      setPlayerCharacter(user.characterImg);
  }, [user]);

  useEffect(() => {
    console.log("Setting challenge monster");
    setMonsterCharacter(challengeMonster);
  }, []);

  useEffect(() => {
    if (isConnected && stompClient && user) {
      console.log("Initializing game room...");

      const subscription = stompClient.subscribe(`/topic/${roomId}/status`, (message) => {
        console.log("Received game status:", message.body);
        const roomData = JSON.parse(message.body);
        if (roomData.status) {
          console.log("Monster data:", roomData.status.monster);
          setTimeLeft(roomData.status.actionTime || 300);
          setTotalDamage(roomData.status.totalDamage || 0);
          setSquatCount(roomData.status.players?.[user.nickname]?.count || 0);
          setAccuracy(roomData.status.players?.[user.nickname]?.accuracy || 0);
          if (roomData.status.monster?.standingImg) {
            const monsterImg = monsterImages[roomData.status.difficulty];
            console.log("Setting monster character:", monsterImg);
            setMonsterCharacter(monsterImg);
          }
        }
      });

      return () => {
        if (subscription) {
          subscription.unsubscribe();
        }
        if (accuracyIntervalRef.current) {
          clearInterval(accuracyIntervalRef.current);
        }
        if (stompClient.connected) {
          stompClient.publish({
            destination: `/game/solo/${roomId}/end`,
            body: JSON.stringify({ status: "RESULT" })
          });
          stompClient.publish({
            destination: '/game/exit',
            body: JSON.stringify({ 
              roomId: roomId,
              nickname: user.nickname 
            })
          });
        }
      };
    }
  }, [isConnected, stompClient, user, roomId]);

  useEffect(() => {
    const ws = new WebSocket("ws://localhost:8000/ws");
    ws.onopen = () => console.log("Exercise WebSocket Connected");

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setAccuracy(data.angle_accuracy.toFixed(2));
        setExerciseFrame(`data:image/jpeg;base64,${data.image}`);
      } catch (error) {
        console.error("Error parsing exercise data:", error);
      }
    };

    ws.onclose = () => console.log("Exercise WebSocket disconnected");
    return () => ws.close();
  }, []);

  const onGameStart = () => {
    if (!roomId || !stompClient) return;
    console.log("Starting Challenge Mode...");
    
    stompClient.publish({
      destination: "/game/solo/start_game",
      body: JSON.stringify({ roomid: roomId }),
    });

    setIsGameStarted(true);
    startAccuracyUpdate();
    startTimer();
  };

  const startAccuracyUpdate = () => {
    if (!stompClient || !isConnected) return;
    accuracyIntervalRef.current = setInterval(() => {
      stompClient.publish({
        destination: `/game/solo/${roomId}/acc`,
        body: JSON.stringify({
          nickname: user.nickname,
          accuracy: parseInt(accuracy, 10),
        }),
      });
    }, 1000);
  };

  const startTimer = () => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 0) {
          clearInterval(timer);
          onEndGame();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const onEndGame = () => {
    if (!stompClient) return;
    stompClient.publish({
      destination: `/game/solo/${roomId}/end`,
      body: JSON.stringify({ totalDamage }),
    });
    clearInterval(accuracyIntervalRef.current);
  };

  return (
    <div className="challenge-container">
      <div className="challenge-top-bar">
        <div className="challenge-timer">남은 시간: {timeLeft}초</div>
        <button className="challenge-back-button" onClick={() => navigate('/main')}>뒤로 가기</button>
      </div>
      <div className="challenge-damage-display">누적 데미지: {totalDamage}</div>

      <div className="challenge-game-content">
        <div className="challenge-player-section">
          {playerCharacter ? (
            <img
              src={characterImages[playerCharacter]}
              alt="Player Character"
              className="challenge-player-character"
              onError={(e) => {
                console.error("Player image load error:", e);
                console.log("Attempted image path:", playerCharacter);
              }}
            />
          ) : (
            <div>Loading player character...</div>
          )}
        </div>

        <div className="challenge-monster-section">
          <img
            src={challengeMonster}
            alt="Challenge Monster"
            className="challenge-monster-character"
            onError={(e) => {
              console.error("Monster image load error:", e);
              console.log("Attempted image path:", challengeMonster);
            }}
          />
        </div>
      </div>

      <div className="challenge-exercise-panel">
        <div className="challenge-webcam-container">
          {exerciseFrame ? (
            <img src={exerciseFrame} alt="Exercise Analysis" className="challenge-webcam-view" />
          ) : (
            <p>웹캠 데이터를 가져오는 중...</p>
          )}
        </div>
        <div className="challenge-exercise-info">
          <div>운동 횟수: {squatCount}회</div>
          <div>운동 정확도: {accuracy}%</div>
        </div>
      </div>

      {!isGameStarted && (
        <button className="challenge-start-button" onClick={onGameStart}>게임 시작</button>
      )}
    </div>
  );
};

export default ChallengeMode;