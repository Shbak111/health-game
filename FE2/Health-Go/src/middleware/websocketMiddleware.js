// src/middleware/websocketMiddleware.js
import {
  connectWebSocket,
  disconnectWebSocket,
} from "../features/websocket/websocketSlice";
import { loginUser, logoutUser } from "../features/auth/authSlice";
import { Client } from "@stomp/stompjs";
import { getInfoUser } from "../features/auth/authSlice";

let stompClient = null; // ✅ 전역 WebSocket 클라이언트

// ✅ stompClient를 가져오는 함수 추가
export const getStompClient = () => stompClient;

// ✅ nickname을 세션 스토리지에서 가져오거나 기본값 설정
const getStoredNickname = () => {
  return sessionStorage.getItem("nickname") || "user1";
};

// ✅ Redux Store에서 store를 전달받을 수 있도록 변경
export const restoreWebSocket = (store) => {
  const isConnected = sessionStorage.getItem("websocketConnected");
  if (isConnected && !stompClient) {
    console.log("🔄 WebSocket 복구 중...");

    // ✅ 새로고침 후에도 Redux와 일관성 유지
    const userId = parseInt(sessionStorage.getItem("userId"));
    const characterImg = parseInt(sessionStorage.getItem("characterImg"));

    connectToWebSocket(store, userId, characterImg);
  }
};

// ✅ WebSocket 연결 함수 (중복 코드 제거)
const connectToWebSocket = (store, userId, characterImg) => {
  if (!store) {
    console.error("❌ WebSocket 연결 실패: store가 정의되지 않음");
    return;
  }
  const nickname = getStoredNickname(); // ✅ nickname 유지

  console.log("닉네임", nickname);
  console.log("🔗 WebSocket Middleware: 로그인 성공 → WebSocket 연결 시작");

  const socket = new WebSocket("wss://i12e202.p.ssafy.io/api/ws");
  stompClient = new Client({
    webSocketFactory: () => socket,
    // debug: (msg) => console.log("📡 WebSocket Debug:", msg), // 🔹 디버그 메시지 추가
    reconnectDelay: 5000, // ✅ 자동 재연결 (5초)
    onConnect: () => {
      console.log("✅ WebSocket Connected (Middleware)");

      if (store) {
        store.dispatch(connectWebSocket()); // ✅ Redux 상태 업데이트
      } else {
        console.error("❌ Redux store가 정의되지 않음 (onConnect)");
      }

      sessionStorage.setItem("websocketConnected", "true"); // ✅ 세션 스토리지에 연결 상태 저장

      stompClient.subscribe(`/topic/${nickname}/hello`, (message) => {
        console.log(`📩 메시지 수신 (/topic/${nickname}/hello):`, message.body);
      });

      stompClient.publish({
        destination: "/game/solo/hello",
        body: JSON.stringify({
          nickname,
          userid: userId,
          character: characterImg,
        }),
      });
      console.log(
        "새로고침 후 유저 정보",
        "닉네임:",
        nickname,
        ",유저고유id:",
        userId,
        " ,캐릭터넘버:",
        characterImg
      );
      console.log("📤 메시지 전송 (/game/solo/hello)");
    },
    onDisconnect: () => {
      console.log("❌ WebSocket Disconnected (Middleware)");
      handleWebSocketDisconnect(store);
      // if (store) {
      //   store.dispatch(disconnectWebSocket()); // ✅ Redux 상태 업데이트
      // } else {
      //   console.error("❌ Redux store가 정의되지 않음 (onDisconnect)");
      // }
      // sessionStorage.removeItem("websocketConnected"); // ✅ 연결 종료 시 세션 스토리지 삭제
    },
  });

  // ✅ WebSocket 연결 종료 감지 (onclose)
  socket.onclose = () => {
    console.log("🔴 WebSocket 연결 종료 감지됨 (onclose 호출)");
    handleWebSocketDisconnect(store);
  };

  stompClient.activate();
};

// ✅ WebSocket 끊기면 자동 로그아웃 및 로그인 페이지 이동
const handleWebSocketDisconnect = (store) => {
  if (store) {
    console.log("🚨 WebSocket 연결 끊김 → 강제 로그아웃");
    store.dispatch(logoutUser()); // ✅ Redux 로그아웃 실행
    sessionStorage.clear(); // ✅ 세션 스토리지 초기화
    window.location.href = "/login";
  }
};

const websocketMiddleware = (store) => (next) => (action) => {
  if (action.type === loginUser.fulfilled.type) {
    const { nickname, userId, characterImg } = action.payload;
    sessionStorage.setItem("nickname", nickname); // ✅ 로그인 시 nickname 저장
    sessionStorage.setItem("userId", userId);
    sessionStorage.setItem("characterImg", characterImg);
    console.log("aaaaaaaaaaaaaaaa", typeof userId);
    // ✅ 회원 정보 조회 후 WebSocket 연결 실행
    store.dispatch(getInfoUser(action.payload.loginId)).then(() => {
      const state = store.getState();
      const user = state.auth.user;

      console.log("🚀 최신 Redux 유저 정보:", user);

      if (user) {
        connectToWebSocket(store, user.userId, user.characterImg); // ✅ 최신 상태로 WebSocket 연결
      }
    });
  }

  if (action.type === logoutUser.fulfilled.type) {
    console.log("❌ WebSocket Middleware: 로그아웃 → WebSocket 연결 해제");

    if (stompClient) {
      stompClient.deactivate();
      stompClient = null;
    }
    store.dispatch(disconnectWebSocket());
    sessionStorage.removeItem("websocketConnected"); // ✅ 로그아웃 시 연결 정보 삭제
    sessionStorage.removeItem("nickname"); // ✅ 로그아웃 시 nickname 삭제
    sessionStorage.removeItem("userId");
    sessionStorage.removeItem("characterImg");
  }

  return next(action);
};

export default websocketMiddleware;
