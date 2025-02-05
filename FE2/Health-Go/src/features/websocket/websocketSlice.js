// src/features/websocket/websocketSlice.js
import { createSlice } from "@reduxjs/toolkit";
import { Client } from "@stomp/stompjs";

const initialState = {
  stompClient: null,
  isConnected: false,
};

const websocketSlice = createSlice({
  name: "websocket",
  initialState,
  reducers: {
    connectWebSocket: (state) => {
      console.log("🟢 WebSocket Connecting");
      if (!state.isConnected) {
        const socket = new WebSocket("ws://localhost:8080/ws");
        const stompClient = new Client({
          webSocketFactory: () => socket,
          onConnect: () => {
            console.log("✅ WebSocket Connected");
            state.isConnected = true;
          },
          onDisconnect: () => {
            console.log("❌ WebSocket Disconnected");
            state.isConnected = false;
          },
        });

        stompClient.activate();
        state.stompClient = stompClient;
      }
    },

    disconnectWebSocket: (state) => {
      if (state.stompClient) {
        state.stompClient.deactivate();
        console.log("🔴 WebSocket Disconnected");
        state.isConnected = false;
        state.stompClient = null;
      }
    },
  },
});

export const { connectWebSocket, disconnectWebSocket } = websocketSlice.actions;
export default websocketSlice.reducer;
