// src/middleware/websocketMiddleware.js
import { connectWebSocket, disconnectWebSocket } from "../features/websocket/websocketSlice";
import { loginUser, logoutUser } from "../features/auth/authSlice";
import { Client } from "@stomp/stompjs";

let stompClient = null;

const websocketMiddleware = (store) => (next) => (action) => {
  let nickname = "user1"

  if (action.type === loginUser.fulfilled.type) {
    console.log("🔗 WebSocket Middleware: 로그인 성공 → WebSocket 연결 시작");

    const socket = new WebSocket("ws://localhost:8080/ws");
    stompClient = new Client({
      webSocketFactory: () => socket,
      onConnect: () => {
        stompClient.subscribe(`/topic/${nickname}/hello`, (message) => {
          console.log(`Message from /topic/${nickname}/hello:`, message.body);
        });

        stompClient.publish({
          destination: "/game/solo/hello",
          body: JSON.stringify({ nickname: nickname }),
        });

        console.log("✅ WebSocket Connected (Middleware)");
        store.dispatch(connectWebSocket()); // Redux 상태 업데이트
      },
      onDisconnect: () => {
        console.log("❌ WebSocket Disconnected (Middleware)");
        store.dispatch(disconnectWebSocket()); // Redux 상태 업데이트
      },
    });

    stompClient.activate();
  }

  if (action.type === logoutUser.fulfilled.type) {
    console.log("❌ WebSocket Middleware: 로그아웃 → WebSocket 연결 해제");

    if (stompClient) {
      stompClient.deactivate();
      stompClient = null;
    }
    store.dispatch(disconnectWebSocket()); // Redux 상태 업데이트
  }

  return next(action);
};

export default websocketMiddleware;
