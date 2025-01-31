import React, { useEffect, useRef, useState } from "react";
import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import axios from "axios";
import "./WebSocketComponent.css"; // CSS 파일 추가

const WebSocketComponent = () => {
  const stompClientRef = useRef(null);
  const accuracyIntervalRef = useRef(null);

  const [nickname, setNickname] = useState("user1");
  const [isConnected, setIsConnected] = useState(false);
  const [actionTime, setActionTime] = useState(30);
  const [spendTime, setSpendTime] = useState(0);
  const [data, setData] = useState(null);
  const [roomId, setRoomId] = useState(null);

  useEffect(() => {
    const socket = new SockJS("http://localhost:8080/ws");
    const stompClient = new Client({
      webSocketFactory: () => socket,
      onConnect: () => {
        console.log("Connected");
        setIsConnected(true);
        stompClientRef.current = stompClient;

        // 연결 확인
        stompClient.subscribe("/topic/hello", (message) => {
          console.log("Message from /topic/hello:", message.body);
        });

        // nickname으로 웹소켓 연결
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
        // roomId 생성 API 호출출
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
      // 위에서 생성한 방에 참가
      stompClientRef.current.publish({
        destination: "/game/solo/join",
        body: JSON.stringify({
          roomid: roomId,
          nickname: "user1",
        }),
      });
      console.log(`Published to /game/solo/join with roomId: ${roomId}`);

      // 참가하고 방의 상태를 구독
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

  // 게임 시작 버튼튼
  const onGameStart = () => {
    if (roomId && isConnected) {
      // roomId의 방을 시작시키는 메세지 보냄
      stompClientRef.current.publish({
        destination: "/game/solo/start_game",
        body: JSON.stringify({
          roomid: roomId,
        }),
      });

      startAccuracyUpdate();
    }
  };

  // 임시 정확도 전송 코드
  const startAccuracyUpdate = () => {
    if (stompClientRef.current) {
      if (accuracyIntervalRef.current) {
        clearInterval(accuracyIntervalRef.current);
      }
      // 1초 마다 60 ~ 100 사이의 생성된 정확도를 메세징징
      accuracyIntervalRef.current = setInterval(() => {
        const randomAccuracy = Math.floor(Math.random() * 41) + 60;
        // 닉네임과 정확도를 전송송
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
  // 현재 구독중인 roomId의 방의 게임을 끝내는 버튼
  const onEndClick = () => {
    stompClientRef.current.publish({
      destination: `/game/solo/${roomId}/end`,
      body: JSON.stringify({}),
    });

    if (accuracyIntervalRef.current) {
      clearInterval(accuracyIntervalRef.current);
    }
  };

  // 마지막 게임 상태의 status가 RESULT이면 정확도 전송 종료
  useEffect(() => {
    if (data?.status) {
      if (data?.status === "RESULT") {
        clearInterval(accuracyIntervalRef.current);
      }
    }
  }, [data?.status]);

  return (
    <div className="container">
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
          <p>이름: {data?.monster?.name || "N/A"}</p>
          <p>공격력: {data?.monster?.damage || "N/A"}</p>
          <p>체력: {data?.monster?.hp || "N/A"}</p>
        </div>
      </div>
    </div>
  );
};

export default WebSocketComponent;
