// src/app/store.js
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "../features/auth/authSlice";
import websocketReducer from "../features/websocket/websocketSlice";
import websocketMiddleware, { restoreWebSocket } from "../middleware/websocketMiddleware";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    websocket: websocketReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(websocketMiddleware), // ✅ 미들웨어 추가
});

// ✅ Redux Store 생성 후 WebSocket 복구 실행
restoreWebSocket(store);

export default store;
