import "./SingleGamePlay.css";
import { useState, useEffect, useRef } from "react";
import { Client } from "@stomp/stompjs";
import axios from "axios";
import "./WebSocketComponent.css"; // CSS 파일 추가
import { useSelector } from "react-redux";

const SingleGamePlay = () => {
  const stompClientRef = useRef(null);
  const accuracyIntervalRef = useRef(null);

  const user = useSelector((state) => state.auth.user);

  const [nickname, setNickname] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [actionTime, setActionTime] = useState(30);
  const [spendTime, setSpendTime] = useState(0);
  const [data, setData] = useState(null);
  const [roomId, setRoomId] = useState(null);

  useEffect(() => {
    console.log(user);
    setNickname(user.nickname);
  }, []);

  useEffect(() => {
    if (!nickname) return;

    const socket = new WebSocket("ws://localhost:8080/ws");
    const stompClient = new Client({
      webSocketFactory: () => socket,
      debug: (messsage) => {console.log(messsage)},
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
            userid: 1,
            character: 2,
          }),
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
  }, [nickname, nickname]);

  useEffect(() => {
    if (!nickname) return;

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
  }, [nickname]);

  const onJoinClick = () => {
    if (roomId && isConnected) {
      stompClientRef.current.publish({
        destination: "/game/solo/generate",
        body: JSON.stringify({
          roomid: roomId,
          nickname: nickname,
          difficulty: 4,
          type: "STAGE",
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

      // 결과값 구독
      stompClientRef.current.subscribe(`/topic/${roomId}/result`, (message) => {
        const data = JSON.parse(message.body);
        console.log(`Result from /topic/${roomId}/result:`, data);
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
            nickname: nickname,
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

  useEffect(() => {
    if (nickname && data?.status === "RESULT") {
      clearInterval(accuracyIntervalRef.current);
    }
  }, [nickname, data?.status]);

  return (
    <div className="container">
      <h1>WebSocket STOMP Example</h1>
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
          <h3>👤 User</h3>
          <img
            src={`http://localhost:8080${data?.players?.[nickname]?.standingImg}`}
            alt="User Character"
          />
          <p>닉네임: {nickname}</p>
          <p>유저 상태: {data?.players?.[nickname]?.status}</p>
          <p>정확도: {data?.players?.[nickname]?.accuracy}</p>
          <p>공격 횟수: {data?.players?.[nickname]?.count}</p>
          <p>체력: {data?.players?.[nickname]?.hp}</p>
          <p>타입: {data?.players?.[nickname]?.type}</p>
          <p>권한: {data?.players?.[nickname]?.grant}</p>
          <p>턴: {data?.turn} / 10</p>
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
  );
};

export default SingleGamePlay;
