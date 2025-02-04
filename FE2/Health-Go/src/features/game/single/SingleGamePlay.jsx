import './SingleGamePlay.css';
import WhiteBackButton from '../../../commons/button/WhiteBackButton';
import { useState, useEffect, useRef } from 'react';
import man1 from '../../../assets/images/character/man1.png';
import easy3 from '../../../assets/images/monster/easy3.png';
import SingleGameResult from './SingleGameResult';
import axios from 'axios';
import SockJS from 'sockjs-client';
import { Client } from "@stomp/stompjs";

const SingleGamePlay = () => {

  const stompClientRef = useRef(null);
  const accuracyIntervalRef = useRef(null);

  const [nickname, setNickname] = useState("user1");
  const [isConnected, setIsConnected] = useState(false);
  const [actionTime, setActionTime] = useState(30);
  const [spendTime, setSpendTime] = useState(0);
  const [data, setData] = useState(null);
  const [roomId, setRoomId] = useState(null);

  useEffect(() => {
    const socket = new WebSocket("ws://localhost:8080/ws");
    const stompClient = new Client({
      webSocketFactory: () => socket,
      onConnect: () => {
        console.log("Connected");
        setIsConnected(true);
        stompClientRef.current = stompClient;

        stompClient.subscribe("/topic/hello", (message) => {
          console.log("Message from /topic/hello:", message.body);
        });

        stompClient.publish({
          destination: "/game/solo/hello",
          body: JSON.stringify({ nickname: "user1" }),
        });
        console.log("Published to /game/solo/hello");
      },
      onDisconnect: () => {
        console.log("Disconnected");
        setIsConnected(false);
      },
    });

    stompClient.activate();

    return () => {
      if (stompClientRef.current) {
        stompClientRef.current.deactivate();
        console.log("WebSocket connection closed");
      }
    };
  }, []);

  useEffect(() => {
    const generateRoomId = async () => {
      try {
        const res = await axios.get("http://localhost:8080/room/generate");
        setRoomId(res.data.roomId);
        console.log("Generated Room ID:", res.data.roomId);
      } catch (error) {
        console.error("Error generating room ID:", error);
      }
    };

    generateRoomId();
  }, []);

  const onJoinClick = () => {
    if (roomId && isConnected) {
      stompClientRef.current.publish({
        destination: "/game/solo/join",
        body: JSON.stringify({
          roomid: roomId,
          nickname: "user1",
        }),
      });
      console.log(`Published to /game/solo/join with roomId: ${roomId}`);

      stompClientRef.current.subscribe(`/topic/${roomId}/status`, (message) => {
        const data = JSON.parse(message.body);
        console.log(`Message from /topic/${roomId}/status:`, data);

        if (data.status) {
          setActionTime(data.status.actionTime);
          setSpendTime(data.status.spendTime);
          setData(data.status);
        }
      });
      console.log(`Subscribed to /topic/${roomId}/status`);
    }
  };

  const onGameStart = () => {
    if (roomId && isConnected) {
      stompClientRef.current.publish({
        destination: "/game/solo/start_game",
        body: JSON.stringify({
          roomid: roomId,
        }),
      });

      startAccuracyUpdate();
    }
  };

  const startAccuracyUpdate = () => {
    if (stompClientRef.current) {
      if (accuracyIntervalRef.current) {
        clearInterval(accuracyIntervalRef.current);
      }
      accuracyIntervalRef.current = setInterval(() => {
        const randomAccuracy = Math.floor(Math.random() * 41) + 60;
        stompClientRef.current.publish({
          destination: `/game/solo/${roomId}/acc`,
          body: JSON.stringify({
            nickname: "user1",
            accuracy: randomAccuracy,
          }),
        });

        console.log(`Sent accuracy update: ${randomAccuracy}`);
      }, 1000);
    }
  };

  useEffect(() => {
    return () => {
      if (accuracyIntervalRef.current) {
        clearInterval(accuracyIntervalRef.current);
      }
    };
  }, []);

  const onEndClick = () => {
    stompClientRef.current.publish({
      destination: `/game/solo/${roomId}/end`,
      body: JSON.stringify({}),
    });

    if (accuracyIntervalRef.current) {
      clearInterval(accuracyIntervalRef.current);
    }
  };

  useEffect(() => {
    if (data?.status === "RESULT") {
      clearInterval(accuracyIntervalRef.current);
    }
  }, [data?.status]);

  const [playerHP, setPlayerHP] = useState(100); // 플레이어 체력
  const [enemyHP, setEnemyHP] = useState(100); // 몬스터 체력
  // const [timeLeft, setTimeLeft] = useState(100); // 제한 시간 (초 단위)
  const [exerciseCount, setExerciseCount] = useState(0); // 수행한 운동 횟수
  const [accuracy, setAccuracy] = useState(0); // 운동 정확도 (예제값)
  const [showResult, setShowResult] = useState(false); // 결과 모달 상태
  const videoRef = useRef(null);

  // useEffect(() => {
  //   // 타이머 작동 (1초마다 감소)
  //   const timer = setInterval(() => {
  //     setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
  //   }, 1000);

  //   return () => clearInterval(timer);
  // }, []);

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


  // 게임 종료 시 모달창 띄우기
  // useEffect(() => {
  //   if (enemyHP <= 0 || playerHP <= 0 || timeLeft === 0) {
  //     setTimeout(() => setShowResult(true), 1000);
  //   }
  // }, [enemyHP, playerHP, timeLeft]);


  return (
    <div className="singlegameplay-container">
      <WhiteBackButton />
            {/* 체력 바 & 타이머 */}
      <div className="game-status">
        <div className="hp-bar-container">
          <div className="hp-bar player" style={{ width: `${playerHP}%` }}></div>
        </div>

        {/* 1분 타이머 */}
        {/* <div className="timer">{String(Math.floor(timeLeft / 60)).padStart(2, '0')}:{String(timeLeft % 60).padStart(2, '0')}</div>
        <div className="hp-bar-container">
          <div className="hp-bar enemy" style={{ width: `${enemyHP}%` }}></div>
        </div> */}
      </div>

      {/* 캐릭터와 몬스터 */}
      <div className="battle-scene">
        <img src={man1} alt="Player" className="character" />
        <img src={easy3} alt="Enemy" className="character" />
      </div>

      {/* 웹캠 & 운동 상태 */}
      <div className="exercise-panel">
        <div className="webcam-container">
          <video ref={videoRef} autoPlay playsInline className="webcam-view"></video>
        </div>
        <div className="exercise-status">
          {/* <p>제한시간 <span>{String(Math.floor(timeLeft / 60)).padStart(2, '0')}:{String(timeLeft % 60).padStart(2, '0')}</span></p> */}
          <p>푸쉬업 <span>{exerciseCount}/10회</span></p>
          <p>운동 정확도 <span>{accuracy}%</span></p>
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
<h1>WebSocket STOMP Example</h1>
      <h2>제한시간: {actionTime}</h2>
      <h2>소요시간: {spendTime}</h2>
      <button onClick={onJoinClick}>방 참가</button>
      <button onClick={onGameStart}>게임 시작</button>
      <button onClick={onEndClick}>게임 종료</button>

      <div className="info-container">
        {/* 유저 정보 */}
        <div className="info-box user-info">
          <h3>👤 User</h3>
          <img
            src={`http://localhost:8080${data?.players?.[nickname]?.standingImg}`}
            alt="User Character"
          />
          <p>닉네임: {nickname}</p>
          <p>정확도: {data?.players?.[nickname]?.accuracy}</p>
          <p>공격 횟수: {data?.players?.[nickname]?.count}</p>
          <p>체력: {data?.players?.[nickname]?.hp}</p>
          <p>타입: {data?.players?.[nickname]?.type}</p>
          <p>권한: {data?.players?.[nickname]?.grant}</p>
        </div>

        {/* 몬스터 정보 */}
        <div className="info-box monster-info">
          <h3>👾 Monster</h3>
          <img
            src={`http://localhost:8080${
              data?.monster?.[data?.face]?.standingImg
            }`}
            alt="Monster"
          />
          <p>이름: {data?.monster?.[data?.face]?.name || "N/A"}</p>
          <p>공격력: {data?.monster?.[data?.face]?.damage || "N/A"}</p>
          <p>체력: {data?.monster?.[data?.face]?.hp || "N/A"}</p>
          <p>페이즈: {data?.face}</p>
        </div>
      </div>
    </div>
  )
}

export default SingleGamePlay;