import React, { useEffect, useRef, useState } from "react";
import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import axios from "axios";

const WebSocketComponent = () => {
  const stompClientRef = useRef(null);
  const [nickname, setNickname] = useState("user1");
  const [isConnected, setIsConnected] = useState(false); // 연결 상태
  const [actionTime, setActionTime] = useState(30);
  const [spendTime, setSpendTime] = useState(0);
  const [data, setData] = useState(null);
  const [roomId, setRoomId] = useState(null);

  useEffect(() => {
    // WebSocket 연결 설정
    const socket = new SockJS("http://localhost:8080/ws");
    const stompClient = new Client({
      webSocketFactory: () => socket,
      onConnect: () => {
        console.log("Connected");
        setIsConnected(true); // 연결 상태 업데이트
        stompClientRef.current = stompClient;

        // 기본 구독
        stompClient.subscribe("/topic/hello", (message) => {
          console.log("Message from /topic/hello:", message.body);
        });

        // 기본 메시지 전송
        stompClient.publish({
          destination: "/game/solo/hello",
          body: JSON.stringify({ nickname: "user1" }),
        });
        console.log("Published to /game/solo/hello");
      },
      onDisconnect: () => {
        console.log("Disconnected");
        setIsConnected(false); // 연결 상태 초기화
      },
    });

    // WebSocket 활성화
    stompClient.activate();

    return () => {
      if (stompClientRef.current) {
        stompClientRef.current.deactivate();
        console.log("WebSocket connection closed");
      }
    };
  }, []);

  useEffect(() => {
    // 방 번호 생성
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
      // 동적 publish
      stompClientRef.current.publish({
        destination: "/game/solo/join",
        body: JSON.stringify({
          roomid: roomId,
          nickname: "user1",
        }),
      });
      console.log(`Published to /game/solo/join with roomId: ${roomId}`);

      // 동적 구독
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
    }
  };

  return (
    <div>
      <h1>WebSocket STOMP Example</h1>
      <h2>제한시간: {actionTime}</h2>
      <h2>소요시간: {spendTime}</h2>
      <button onClick={onJoinClick}>방 참가</button>
      <button onClick={onGameStart}>게임 시작</button>
      <p />
      {nickname}
      <p />
      acc: {data?.players?.[nickname]?.accuracy}
      <p />
      count: {data?.players?.[nickname]?.count}
      <p />
      hp: {data?.players?.[nickname]?.hp}
      <p />
      type: {data?.players?.[nickname]?.type}
      <p />
      grant: {data?.players?.[nickname]?.grant}
      <p />
    </div>
  );
};

export default WebSocketComponent;
