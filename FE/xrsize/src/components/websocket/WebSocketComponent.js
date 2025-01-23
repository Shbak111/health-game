import React, { useEffect } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

const WebSocketComponent = () => {
  useEffect(() => {
    // 1. WebSocket 엔드포인트에 연결
    const socket = new SockJS('http://localhost:8080/ws');
    const stompClient = new Client({
      webSocketFactory: () => socket, // WebSocket 연결 생성
      debug: (str) => console.log(str), // 디버그 로그 활성화
      onConnect: (frame) => {
        console.log('Connected: ' + frame);

        // 3. 서버로 메시지 전송
        stompClient.publish({
          destination: '/game/solo/hello',
          body: JSON.stringify({ content: 'Hello, Server!' }),
        });

        // 2. 특정 토픽 구독
        stompClient.subscribe('/topic/hello', (message) => {
          console.log('Message from server:', message.body);
        });

      },
      onDisconnect: () => {
        console.log('Disconnected');
      },
    });

    // WebSocket 연결 시작
    stompClient.activate();

    // 컴포넌트가 언마운트될 때 WebSocket 연결 종료
    return () => {
      if (stompClient) {
        stompClient.deactivate();
        console.log('WebSocket connection closed');
      }
    };
  }, []); // 빈 배열로 전달하여 컴포넌트가 처음 렌더링될 때만 실행

  return (
    <div>
      <h1>WebSocket STOMP Example</h1>
    </div>
  );
};

export default WebSocketComponent;