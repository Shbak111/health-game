import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { signUp, login, logout } from "../../commons/api/api";

// 🔥 회원가입 비동기 처리
export const signUpUser = createAsyncThunk("auth/signUpUser", async (userData, thunkAPI) => {
  try {
    const response = await signUp(userData);
    return response.data;
  } catch (error) {
    return thunkAPI.rejectWithValue(error.response.data);
  }
});

// 🔥 로그인 비동기 처리
export const loginUser = createAsyncThunk("auth/loginUser", async (credentials, thunkAPI) => {
  try {
    const response = await login(credentials);
    localStorage.setItem("token", response.data.accessToken);
    localStorage.setItem("refreshToken", response.data.refreshToken);
    return response.data;
  } catch (error) {
    return thunkAPI.rejectWithValue(error.response.data);
  }
});

// 🔥 로그아웃 비동기 처리
export const logoutUser = createAsyncThunk("auth/logoutUser", async () => {
  await logout();
  localStorage.removeItem("token");
  localStorage.removeItem("refreshToken");
});

const initialState = {
  signupData: {
    loginId: "",
    password: "",
    checkPassword: "",
    nickname: "",
    characterImg: 1, // 기본 캐릭터
  },
  user: null,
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
      .addCase(signUpUser.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.user = action.payload;
        state.loading = false;
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
      });
  },
});

export const { setSignupData, resetSignupData } = authSlice.actions;
export default authSlice.reducer;
