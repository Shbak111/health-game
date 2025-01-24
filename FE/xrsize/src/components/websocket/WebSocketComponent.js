import React, { useEffect, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

const WebSocketComponent = () => {
  const stompClientRef = useRef(null); // STOMP 클라이언트 객체 관리
  const [actionTime, setActionTime] = useState(30); // UI에 표시할 상태
  const [spendTime, setSpendTime] = useState(0);

  useEffect(() => {
    // 1. WebSocket 엔드포인트에 연결
    const socket = new SockJS('http://localhost:8080/ws');
    const stompClient = new Client({
      webSocketFactory: () => socket, // WebSocket 연결 생성
      onConnect: (frame) => {
        console.log('Connected: ' + frame);

        stompClient.publish({
          destination: '/game/solo/hello',
          body: JSON.stringify({content: "hello, server"})
        })

        // 2. 특정 토픽 구독
        stompClient.subscribe('/topic/hello', (message) => {
          console.log('Message from /topic/hello:', message.body);
        });

        stompClient.subscribe('/topic/100/status', (message) => {
          console.log(JSON.parse(message.body))
          const acTime = JSON.parse(message.body).status.actionTime;
          const spTime = JSON.parse(message.body).status.spendTime;
          setActionTime(acTime);
          setSpendTime(spTime)

          console.log(acTime + " " + spTime)
        });
      },
      onDisconnect: () => {
        console.log('Disconnected');
      },
    });

    // WebSocket 연결 시작
    stompClient.activate();
    stompClientRef.current = stompClient;

    // 컴포넌트가 언마운트될 때 WebSocket 연결 종료 및 Interval 정리
    return () => {
      if (stompClientRef.current) {
        stompClientRef.current.deactivate();
        console.log('WebSocket connection closed');
      }
    };
  }, []); // 빈 배열로 전달하여 컴포넌트가 처음 렌더링될 때만 실행

  return (
    <div>
      <h1>WebSocket STOMP Example</h1>
      <h2>제한시간: {actionTime}</h2>
      <h2>소요시간: {spendTime}</h2>
    </div>
  );
};

export default WebSocketComponent;