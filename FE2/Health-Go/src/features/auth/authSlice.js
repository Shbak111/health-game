import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import {
  signUp,
  login,
  deleteUser,
  checkDuplicateId,
  getUserInfo,
  updateUserInfo,
  getDamageRanking,
  getMultiWinRanking,
  getUserRanking
} from "../../commons/api/api";
import api from "../../commons/api/api";

// 🔥 새로운 토큰을 업데이트하는 액션 추가
export const updateToken = (newToken) => ({
  type: "auth/updateToken",
  payload: newToken,
});

// 🔥 회원가입 비동기 처리
export const signUpUser = createAsyncThunk(
  "auth/signUpUser",
  async (userData, thunkAPI) => {
    try {
      console.log("🔥 회원가입 요청 데이터:", userData); // ✅ 전송 데이터 확인

      const response = await signUp(userData);

      console.log("!", response);
      return response.data;
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response.data || "회원가입 실패");
    }
  }
);

// 🔥 아이디 중복 확인 비동기 처리
export const checkUserId = createAsyncThunk(
  "auth/checkUserId",
  async (loginId, thunkAPI) => {
    try {
      console.log("🔥 아이디 중복 확인 요청 ID:", loginId); // ✅ 디버깅 로그
      const response = await checkDuplicateId(loginId);
      return response; // ✅ 사용 가능 여부 반환
    } catch (error) {
      console.error("🔥 아이디 중복 확인 실패:", error);
      return thunkAPI.rejectWithValue(error.response?.data || "중복 확인 실패");
    }
  }
);

// 🔥 로그인 비동기 처리
export const loginUser = createAsyncThunk(
  "auth/loginUser",
  async (credentials, thunkAPI) => {
    try {
      const response = await login(credentials, { withCredentials: true }); // ✅ credentials 전달
      console.log("🔥 서버 응답 데이터aa:", response);

      // ✅ 토큰 저장
      localStorage.setItem("token", response.accessToken);

      localStorage.setItem("loginId", response.loginId); // ✅ 로그인 ID 저장

      // ✅ 로그인 후 바로 회원 정보 조회 실행
      thunkAPI.dispatch(getInfoUser(response.loginId));

      // ✅ 로그인 후 바로 회원 랭킹 조회 실행
      // const challengeRankResponse = await getDamageRanking();
      // const multiRankResponse = await getMultiWinRanking();
      // console.log("유저 챌린지 모드 랭킹 : ", challengeRankResponse);
      // console.log("유저 멀티 모드 랭킹 : ", multiRankResponse);

      return response; // ✅ user 객체 대신 userData 반환
    } catch (error) {
      console.error("🔥 로그인 실패: ", error);
      return thunkAPI.rejectWithValue(error.response?.data || "로그인 실패");
    }
  }
);

// 🔥 로그아웃 비동기 처리 (수정된 코드)
export const logoutUser = createAsyncThunk(
  "auth/logoutUser",
  async (_, thunkAPI) => {
    try {

      // ✅ API 요청 (삭제)
      const response = await api.delete("/user/session");

      // ✅ `response.ok` 대신 `response.status` 확인
      if (response.status !== 200) {
        throw new Error(`로그아웃 실패: 서버 응답 상태 ${response.status}`);
      }

      console.log("✅ 로그아웃 성공:", response.data);

      // ✅ 토큰 삭제 (성공 시 삭제)
      localStorage.removeItem("token");
      localStorage.removeItem("loginId");
      localStorage.removeItem("user");
      
      
      return response.data.message || "로그아웃 성공"; // ✅ Redux에서 성공 메시지 반환
    } catch (error) {
      console.error("❌ 로그아웃 실패:", error);

      // ✅ 오류 응답 메시지 반환
      return thunkAPI.rejectWithValue(error.response?.data || "로그아웃 중 오류 발생");
    }
  }
);


// 🔥 회원 탈퇴 비동기 처리
export const deleteUserAccount = createAsyncThunk(
  "auth/deleteUserAccount",
  async (loginId, thunkAPI) => {
    try {
      console.log("🔥 회원 탈퇴 요청 ID:", loginId); // ✅ 디버깅용 로그
      await deleteUser(loginId);
      localStorage.removeItem("token"); // ✅ 토큰 삭제
      return "회원 탈퇴 성공";
    } catch (error) {
      console.error("🔥 회원 탈퇴 실패:", error);
      return thunkAPI.rejectWithValue(error.response?.data || "회원 탈퇴 실패");
    }
  }
);


// 🔥 회원 정보 조회 비동기 처리
export const getInfoUser = createAsyncThunk(
  "auth/getInfoUser",
  async (loginId, thunkAPI) => {
    try {
      console.log("🔥 회원 정보 조회 요청:", loginId);
      const response = await getUserInfo(loginId);
      const rankResponse = await getUserRanking();
      console.log("✅ 회원 정보 조회 응답:", response);
      console.log("회원 랭킹 조희 응답:", rankResponse)
      return {response, rankResponse};
    } catch (error) {
      console.error("🔥 회원 정보 조회 실패:", error);
      return thunkAPI.rejectWithValue(error.response?.data || "회원 정보 조회 실패");
    }
  }
)

// 🔥 회원 정보 수정 비동기 처리
export const updateUserInfoSlice = createAsyncThunk(
  "auth/updateUserInfo",
  async ({loginId, userData}, thunkAPI) => {
    try {
      console.log("🔥 회원 정보 수정 요청:", loginId, userData);
      const response = await updateUserInfo(loginId, userData);
      console.log("✅ 회원 정보 수정 응답:", response);
      return response;
    } catch (error) {
      console.error("🔥 회원 정보 수정 실패:", error);
      return thunkAPI.rejectWithValue(error.response?.data || "회원 정보 수정 실패");
    }
  }
)


const initialState = {
  signupData: {
    loginId: "",
    password: "",
    checkPassword: "",
    nickname: "",
    characterImg: 1, // 기본 캐릭터
  },
  user: null, // 로그인한 유저 정보
  isAuthenticated: localStorage.getItem("token") ? true : false,
  token: localStorage.getItem("token") || null, // 저장된 토큰 유지
  loginId: localStorage.getItem("loginId") || null, // ✅ 저장된 loginId 유지
  loading: false,
  error: null,
  isUserIdAvailable: null, // ✅ 아이디 중복 확인 상태 추가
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
      state.isUserIdAvailable = null; // ✅ 초기화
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

      // 🔥 아이디 중복 확인 요청
      .addCase(checkUserId.pending, (state) => {
        state.isUserIdAvailable = null; // 🔥 요청 보낼 때 초기화 (UI 갱신 보장)
      })
      .addCase(checkUserId.fulfilled, (state, action) => {
        state.isUserIdAvailable = action.payload.available; // ✅ 중복 여부 저장
      })
      .addCase(checkUserId.rejected, (state, action) => {
        state.isUserIdAvailable = false; // 중복된 경우 false
        state.error = action.payload;
      })

      // 🔥 로그인 요청
      .addCase(loginUser.fulfilled, (state, action) => {
        console.log("🔥 Redux loginUser.fulfilled payload:", action.payload); // ✅ 로그 추가
        state.user = {
          loginId: action.payload?.loginId || "unknown", // 🔥 undefined 방지
          nickname: action.payload?.nickname || "unknown",
          userId: action.payload?.id || null,  // ✅ userId 저장
          characterImg: action.payload?.characterImg || null, // ✅ characterImg 저장
          accessToken: action.payload?.accessToken || "",
        };

        console.log("✅ Redux에 저장된 유저 정보:", state.user);
        state.isAuthenticated = true;
        state.token = action.payload?.accessToken || "";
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
        state.loading = false;
      })

      // 🔥 회원 탈퇴 요청
      .addCase(deleteUserAccount.fulfilled, (state) => {
        state.user = null;
        state.token = null;
        state.loading = false;
      })
      .addCase(deleteUserAccount.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })


      // 🔥 회원 정보 조회 요청
      .addCase(getInfoUser.pending, (state) => {
        console.log("⏳ 회원 정보 불러오는 중...");
        state.loading = true;
        state.error = null;
      })
      .addCase(getInfoUser.fulfilled, (state, action) => {
        console.log("✅ Redux에 저장된 회원 정보:", action.payload);
        state.user = {
          loginId: action.payload?.response?.loginId || "unknown",
          nickname: action.payload?.response?.nickname || "unknown",
          userId: action.payload?.response?.id || 0, // ✅ userId 추가
          characterImg: action.payload?.response?.characterImg || 1, // ✅ characterImg 추가
          accessToken: state.token, // ✅ 기존 토큰 유지
          avgAccuracy: action.payload?.response?.avgAccuracy || 0,
          damageSum: action.payload?.response?.damageSum || 0,
          maxDiff: action.payload?.response?.maxDiff || "EASY",
          multiPoint: action.payload?.response?.multiPoint || 0,
          multiWin: action.payload?.response?.multiWin || 0, 
          multiLose: action.payload?.response?.multiLose || 0, 
          tier: action.payload?.response?.tier || "",
          challengeRank: action.payload?.rankResponse?.damageRank || 1,
        };

        // ✅ 세션 스토리지에도 저장
        sessionStorage.setItem("userId", state.user.userId);
        sessionStorage.setItem("nickname", state.user.nickname);
        sessionStorage.setItem("characterImg", state.user.characterImg);

        console.log("✅ Redux에 저장된 회원 정보222222:", state.user);
        state.isAuthenticated = true;
        state.loading = false;
      })
      .addCase(getInfoUser.rejected, (state, action) => {
        console.error("❌ Redux 회원 정보 조회 실패:", action.payload);
        state.loading = false;
        state.error = action.payload;
      })

      // 🔥 회원 정보 수정 요청
      .addCase(updateUserInfoSlice.pending, (state) => {
        console.log("⏳ 회원 정보 수정하는 중...");
        state.loading = true;
        state.error = null;
      })
      .addCase(updateUserInfoSlice.fulfilled, (state, action) => {
        console.log("✅ Redux에 수정 후 저장된 회원 정보:", action.payload);
        state.user = action.payload; // 🔥 유저 정보 저장
        state.loading = false;
      })
      .addCase(updateUserInfoSlice.rejected, (state, action) => {
        console.error("❌ Redux 회원 정보 수정 실패:", action.payload);
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { setSignupData, resetSignupData } = authSlice.actions;
export default authSlice.reducer;
