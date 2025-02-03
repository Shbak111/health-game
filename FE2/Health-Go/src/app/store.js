import { configureStore } from "@reduxjs/toolkit";
import authReducer from "../features/auth/authSlice"; // authSlice 가져오기

// ✅ Redux store 설정
const store = configureStore({
  reducer: {
    auth: authReducer, // auth 관련 state 저장
  },
});

export default store;
