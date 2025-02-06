// src/features/websocket/websocketSlice.js
import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  isConnected: false, // 🔥 WebSocket 연결 상태만 저장
};

const websocketSlice = createSlice({
  name: "websocket",
  initialState,
  reducers: {
    connectWebSocket: (state) => {
      state.isConnected = true;
    },
    disconnectWebSocket: (state) => {
      state.isConnected = false;
    },
  },
});

export const { connectWebSocket, disconnectWebSocket } = websocketSlice.actions;
export default websocketSlice.reducer;
