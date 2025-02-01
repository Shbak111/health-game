import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { signUp, login } from "../../commons/api/api";

// 🔥 회원가입 비동기 처리
export const signUpUser = createAsyncThunk("auth/signUpUser", async (userData, thunkAPI) => {
  try {
    console.log("🔥 회원가입 요청 데이터:", userData); // ✅ 전송 데이터 확인

    const response = await signUp(userData);

    console.log("!", response)
    return response.data;
  } catch (error) {
    return thunkAPI.rejectWithValue(error.response.data || "회원가입 실패");
  }
});

// 🔥 로그인 비동기 처리
export const loginUser = createAsyncThunk("auth/loginUser", async (credentials, thunkAPI) => {
    try {
      const response = await login(credentials);
      console.log("🔥 서버 응답 데이터:", response);
  
      // ✅ 토큰 저장
      localStorage.setItem("token", response.accessToken);
      localStorage.setItem("refreshToken", response.refreshToken || "");
  
      return response; // ✅ user 객체 대신 userData 반환
    } catch (error) {
        console.error("🔥 로그인 실패: ", error);

        // ✅ error.response가 있는 경우와 없는 경우 구분
        if (error.response) {
          console.log("🔥 서버 응답 에러:", error.response.data);
          return thunkAPI.rejectWithValue(error.response.data || "로그인 실패");
        } else {
          return thunkAPI.rejectWithValue("네트워크 오류 또는 서버 응답 없음");
        }
      }
  });

// 🔥 로그아웃 비동기 처리
export const logoutUser = createAsyncThunk("auth/logoutUser", async (_, thunkAPI) => {
    try {
      const token = localStorage.getItem("token"); // ✅ 저장된 토큰 가져오기
      if (!token) throw new Error("토큰이 없습니다."); // ✅ 토큰 없을 시 에러 반환
  
      const response = await fetch("http://localhost:8080/user/session", {
        method: "DELETE",
        headers: {
          "Authorization": `Bearer ${token}`, // ✅ 토큰 포함
          "Content-Type": "application/json"
        },
      });
  
      if (!response.ok) {
        throw new Error(`로그아웃 실패: ${response.statusText}`);
      }
  
      localStorage.removeItem("token");
      localStorage.removeItem("refreshToken");
  
      return "로그아웃 성공"; // ✅ Redux에서 성공 메시지 반환
    } catch (error) {
      console.error("🔥 로그아웃 실패:", error);
      return thunkAPI.rejectWithValue(error.message || "로그아웃 중 오류 발생");
    }
  });
  

const initialState = {
  signupData: {
    loginId: "",
    password: "",
    checkPassword: "",
    nickname: "",
    characterImg: 1, // 기본 캐릭터
  },
  user: null, // 로그인한 유저 정보
  token: localStorage.getItem("token") || null, // 저장된 토큰 유지
  refreshToken: localStorage.getItem("refreshToken") || null,
  loading: false,
  error: null,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setSignupData: (state, action) => {
      state.signupData = { ...state.signupData, ...action.payload };
    },
    resetSignupData: (state) => {
      state.signupData = initialState.signupData;
    },
  },
  extraReducers: (builder) => {
    builder
      // 🔥 회원가입 요청
      .addCase(signUpUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(signUpUser.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(signUpUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // 🔥 로그인 요청
      .addCase(loginUser.fulfilled, (state, action) => {
        console.log("🔥 Redux loginUser.fulfilled payload:", action.payload); // ✅ 로그 추가
        state.user = {
          loginId: action.payload?.loginId || "unknown", // 🔥 undefined 방지
          nickname: action.payload?.nickname || "unknown",
          accessToken: action.payload?.accessToken || "",
        };
        state.token = action.payload?.accessToken || "";
        state.refreshToken = localStorage.getItem("refreshToken") || null;
        state.loading = false;
    })
    
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // 🔥 로그아웃 요청
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
        state.token = null;
        state.refreshToken = null;
        state.loading = false;
      });
  },
});

export const { setSignupData, resetSignupData } = authSlice.actions;
export default authSlice.reducer;
