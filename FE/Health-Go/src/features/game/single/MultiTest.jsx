import "./SingleGamePlay.css";
import { useState, useEffect, useRef } from "react";
import { Client } from "@stomp/stompjs";
import axios from "axios";
import "./MultiTest.css"; // CSS 파일 추가
import { useSelector } from "react-redux";

const MultiTest = () => {
  const stompClientRef = useRef(null);
  const accuracyIntervalRef = useRef(null);

  const user = useSelector((state) => state.auth.user);

  const [nickname, setNickname] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [actionTime, setActionTime] = useState(30);
  const [spendTime, setSpendTime] = useState(0);
  const [data, setData] = useState(null);
  const [roomId, setRoomId] = useState(""); // 하나의 상태만 사용

  useEffect(() => {
    console.log(user);
    setNickname(user.nickname);
  }, []);

  useEffect(() => {
    if (!nickname) return;

    const socket = new WebSocket("ws://localhost:8080/ws");
    const stompClient = new Client({
      webSocketFactory: () => socket,
      onConnect: () => {
        console.log("Connected");
        setIsConnected(true);
        stompClientRef.current = stompClient;

        stompClient.subscribe(`/topic/${nickname}/hello`, (message) => {
          console.log(`Message from /topic/${nickname}/hello:`, message.body);
        });

        stompClient.publish({
          destination: "/game/solo/hello",
          body: JSON.stringify({
            nickname: nickname,
            userid: user.id,
            character: user.characterImg,
          }),
        });

        stompClient.subscribe(`/topic/list`, (message) => {
          const data = JSON.parse(message.body);
          console.log(`Result from /topic/list: `, data);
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
  }, [nickname]);

  const onGenerateMultiRoom = () => {
    if (!nickname) return;

    const generateRoom = async () => {
      try {
        const res = await axios.get("http://localhost:8080/room/generate");
        setRoomId(res.data.roomId);
        stompClientRef.current.publish({
          destination: "/game/solo/generate",
          body: JSON.stringify({
            roomid: res.data.roomId,
            nickname: nickname,
            difficulty: 1,
            type: "MULTI",
          }),
        });
        console.log("Generated MultiRoom ID:", res.data.roomId);

        stompClientRef.current.subscribe(`/topic/${res.data.roomId}/status`, (message) => {
          const data = JSON.parse(message.body);
          console.log(`Message from /topic/${res.data.roomId}/status:`, data);
  
          if (data.status) {
            setActionTime(data.status.actionTime);
            setSpendTime(data.status.spendTime);
            setData(data.status);
          }
        });

        // 결과값 구독
        stompClientRef.current.subscribe(`/topic/${res.data.roomId}/result`, (message) => {
          const data = JSON.parse(message.body);
          console.log(`Result from /topic/${res.data.roomId}/result:`, data);
        });

        console.log(`Subscribed to /topic/${res.data.roomId}/status`);
      } catch (error) {
        console.error("Error generating room ID:", error);
      }
    };

    generateRoom();
  };

  const onSelectList = () => {
    stompClientRef.current.publish({
      destination: "/game/list",
      body: JSON.stringify({
        type: "MULTI",
      }),
    });
  };

  const onJoinClick = () => {
    if (roomId.trim() && isConnected) {
      stompClientRef.current.publish({
        destination: "/game/join",
        body: JSON.stringify({
          roomid: roomId.trim(),
          nickname: nickname,
        }),
      });
      console.log(`Published to /game/join with roomId: ${roomId}`);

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

      // 결과값 구독
      stompClientRef.current.subscribe(`/topic/${roomId}/result`, (message) => {
        const data = JSON.parse(message.body);
        console.log(`Result from /topic/${roomId}/result:`, data);
      });
    
    }
  };

  
  const onEndClick = () => {
    if (stompClientRef.current) {
      stompClientRef.current.publish({
        destination: `/game/solo/${roomId}/end`,
        body: JSON.stringify({}),
      });

      if (accuracyIntervalRef.current) {
        clearInterval(accuracyIntervalRef.current);
      }
    }
  };

  const onExitRoom = () => {
    if (stompClientRef.current) {
      stompClientRef.current.publish({
        destination: `/game/exit`,
        body: JSON.stringify({
          roomid: roomId,
          nickname: nickname,
        }),
      });
    }
  };

  const onPauseGame = () => {
    if (stompClientRef.current) {
      stompClientRef.current.publish({
        destination: `/game/solo/${roomId}/pause`,
      });
    }
  }

  const onResumeGame = () => {
    if (stompClientRef.current) {
      stompClientRef.current.publish({
        destination: `/game/solo/${roomId}/resume`,
      });
    }
  }

  const onGameStart = () => {
    if (roomId && isConnected) {
      stompClientRef.current.publish({
        destination: "/game/solo/start_game",
        body: JSON.stringify({
          roomid: roomId,
        }),
      });

      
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
            nickname: nickname,
            accuracy: randomAccuracy,
          }),
        });

        // console.log(`Sent accuracy update: ${randomAccuracy}`);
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

  useEffect(() => {
    if (data?.status === "INGAME") {
      console.log("게임이 시작됨. Accuracy 업데이트 시작.");
      startAccuracyUpdate();
    } else if (data?.status === "RESULT") {
      console.log("게임이 종료됨. Accuracy 업데이트 중지.");
      clearInterval(accuracyIntervalRef.current);
    }
  }, [data?.status]);

  return (
    <div>
      <h1>Multi Test</h1>
      <button onClick={onGenerateMultiRoom}>멀티 방 생성</button>
      <button onClick={onSelectList}>멀티 방 조회</button>

      <div>
        <input
          type="text"
          value={roomId}
          onChange={(e) => setRoomId(e.target.value)}
          placeholder="방 ID 입력"
        />
        <button onClick={onJoinClick}>방 참가</button>

        <h1>현재 구독중인 방: {roomId}</h1>
      </div>

      <div className="container">
        <h2>제한시간: {actionTime}</h2>
        <h2>소요시간: {spendTime}</h2>
        <button onClick={onJoinClick}>방 참가</button>
        <button onClick={onExitRoom}>방 나가기</button>
        <button onClick={onGameStart}>게임 시작</button>
        <button onClick={onPauseGame}>게임 정지</button>
        <button onClick={onResumeGame}>게임 재시작</button>
        <button onClick={onEndClick}>게임 종료</button>

        <div className="info-container">
        {/* 유저 정보 */}
        <div className="info-box user-info">
          <h3>👤 Players</h3>
          {data?.players
            ? Object.values(data.players).map((player, index) => (
                <div key={index} className="player-card">
                  <img
                    src={`http://localhost:8080${player.standingImg}`}
                    alt={`${player.nickname} Character`}
                  />
                  <p>닉네임: {player.nickname}</p>
                  <p>유저 상태: {player.status}</p>
                  <p>정확도: {player.accuracy}</p>
                  <p>공격 횟수: {player.count}</p>
                  <p>체력: {player.hp}</p>
                  <p>타입: {player.type || "N/A"}</p>
                  <p>권한: {player.grant}</p>
                </div>
              ))
            : <p>플레이어 정보 없음</p>}
        </div>
      </div>
    </div>
  </div>
  );
};

export default MultiTest;
