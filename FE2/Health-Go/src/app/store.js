import { configureStore } from "@reduxjs/toolkit";
import authReducer from "../features/auth/authSlice";
import websocketReducer from "../features/websocket/websocketSlice"; // ✅ 추가

const store = configureStore({
  reducer: {
    auth: authReducer,
    websocket: websocketReducer, // ✅ 웹소켓 리듀서 추가
  },
});

export default store;
