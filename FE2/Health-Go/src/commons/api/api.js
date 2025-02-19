import axios from "axios";
import store from "../../app/store";
import { updateToken } from "../../features/auth/authSlice";

// ✅ Axios 인스턴스 생성
const API_BASE_URL = import.meta.env.PROD
  ? 'https://i12e202.p.ssafy.io/api'
  : 'http://localhost:8080/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

// 요청 인터셉터: 요청 전에 토큰을 헤더에 추가
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token'); // accessToken
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// 응답 인터셉터: 토큰 만료 시 refreshToken을 이용하여 토큰 갱신(절대 수정 금지)
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    console.error("❌ 응답 인터셉터 - 오류 발생:", error);
    console.log("🔥 서버 응답 데이터:", error.response?.data);
    const originalRequest = error.config;
    
    // 토큰 만료 확인 (401 error: Unauthorized)
    // 🔥 401 Unauthorized 발생 시 처리
    if (error.response.status === 401) {
      console.log("🔥 401 에러 발생, 토큰 갱신 시작...");
      originalRequest._retry = true; // 무한 루프 방지

      try {
        // 🔥 RefreshToken은 쿠키에 저장되어 있기 때문에, 따로 가져올 필요 없음.
        const refreshResponse = await api.post('/user/refresh', {}, { withCredentials: true }); // ✅ `withCredentials: true`가 자동 적용됨
        console.log("🔥 새로운 토큰 발급 API 응답:", refreshResponse);

        const newAccessToken = refreshResponse.data;
        if (!newAccessToken) throw new Error("새로운 AccessToken을 받지 못했습니다.");

        console.log("✅ 새로운 AccessToken 발급 완료:", newAccessToken);

        // 새로운 accessToken 저장
        localStorage.setItem('token', newAccessToken);
        store.dispatch(updateToken(newAccessToken)); // Redux에 저장

        // 기존 요청을 새로운 accessToken으로 재시도
        originalRequest.headers['Authorization'] = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        // refreshToken 만료 또는 오류 발생 시 로그아웃 처리
        console.error('Refresh token expired or request failed', refreshError);
        localStorage.removeItem('token'); // 토큰 삭제
      }
    }
    return Promise.reject(error);
  }
);

// ✅ 회원가입 요청
export const signUp = async (userData) => {
    console.log("🔥 회원가입 요청 데이터:", userData); // ✅ 요청이 올바르게 가는지 확인
  const response = await api.post("/user", userData);
  return response.data;
};

// ✅ 아이디 중복 체크
export const checkDuplicateId = async (loginId) => {
  const response = await api.get(`/user/signup/${loginId}`);
  console.log("🔥 중복 확인 결과:", response.data); // ✅ 중복 확인 결과 확인
  return response.data;
};

// ✅ 닉네임 중복 체크
export const checkDuplicateNickname = async (nickname) => {
  const response = await api.get(`/user/nickname/${nickname}`);
  console.log("🔥 중복 확인 결과:", response.data); // ✅ 중복 확인 결과 확인
  return response.data;
};

// ✅ 로그인 요청
export const login = async (credentials) => {
    console.log("🔥 로그인 요청 데이터:", credentials); // ✅ 요청이 올바르게 가는지 확인

  const response = await api.post("/user/session", credentials);

  return response.data;
};

// ✅ 로그아웃 요청
export const logout = async () => {
  await api.delete("/user/session");
  localStorage.removeItem("token"); // 토큰 삭제
};

// ✅ 회원 정보 조회
export const getUserInfo = async (loginId) => {
  console.log(`🔥 회원 정보 조회 요청: loginId=${loginId}`);
  
  try {
    const response = await api.get(`/user/${loginId}`);
    console.log("✅ 서버에서 받은 회원 정보 응답:", response);
    return response.data;
  } catch (error) {
    console.error("❌ 회원 정보 조회 API 요청 실패:", error);
    throw error;
  }
};

// ✅ 회원 정보 수정
export const updateUserInfo = async (loginId, updateData) => {
  console.log(`🔥 회원 정보 수정 요청: ${loginId}, ${updateData.nickname}`);

  try {
    const response = await api.put(`/user/${loginId}`, updateData);
    console.log("✅ 서버에서 받은 회원 정보 수정 응답:", response);
    return response.data;
  } catch (error) {
    console.error("❌ 회원 정보 수정 API 요청 실패:", error);
    throw error;
  }
};

// ✅ 회원 탈퇴 (soft delete)
export const deleteUser = async (loginId) => {
  await api.delete(`/user/${loginId}`);
};

// ✅ 멀티 게임 승리 랭킹 조회
export const getMultiWinRanking = async () => {
  console.log("🔥 멀티 게임 승리 랭킹 조회 요청");
  
  try {
    const response = await api.get('/ranking/multi-win');
    console.log("✅ 서버에서 받은 멀티 게임 승리 랭킹:", response.data);
    return response.data;
  } catch (error) {
    console.error("❌ 멀티 게임 승리 랭킹 조회 실패:", error);
    throw error;
  }
};

// ✅ 누적 데미지 랭킹 조회 (잘못된 `/api` 제거)
export const getDamageRanking = async () => {
  console.log("🔥 누적 데미지 랭킹 조회 요청");

  try {
    const response = await api.get('/ranking/damage');  // ❌ '/api/ranking/damage' → ✅ '/ranking/damage'
    console.log("✅ 서버에서 받은 누적 데미지 랭킹:", response.data);
    return response.data;
  } catch (error) {
    console.error("❌ 누적 데미지 랭킹 조회 실패:", error);
    throw error;
  }
};

// 로그인 한 유저의 랭킹 조회
export const getUserRanking = async () => {
  console.log("프로필 페이지용 랭킹 조회");

  try {
    const response = await api.get('/ranking/my-rank');
    console.log("서버에서 받은 유저 개인의 랭킹 :", response.data);
    return response.data;
  } catch (error) {
    console.error("유저 랭킹 조회 실패 :", error);
    throw error;
  }
}


export default api;

// --------------------------------------------------
// FastAPI 관련 추가 코드 (새로 추가하는 부분)
// --------------------------------------------------

// FastAPI WebSocket URL export - Production uses wss, development uses ws
export const FASTAPI_WS_URL = import.meta.env.PROD
  ? 'wss://i12e202.p.ssafy.io/ws' // Production FastAPI WebSocket URL
  : 'ws://localhost:8000/ws';       // Development FastAPI WebSocket URL

// FastAPI WebSocket connection factory export - returns a new WebSocket instance for FastAPI
export const createFastApiWebSocket = () => {
  console.log('Creating FastAPI WebSocket connection to:', FASTAPI_WS_URL);

  const ws = new WebSocket(FASTAPI_WS_URL);

  // 디버깅을 위한 기본 이벤트 리스너 추가
  ws.addEventListener('open', () => {
    console.log('FastAPI WebSocket connection opened');
  });

  ws.addEventListener('error', (error) => {
    console.error('FastAPI WebSocket error:', error);
  });

  ws.addEventListener('close', (event) => {
    console.log('FastAPI WebSocket closed:', {
      code: event.code,
      reason: event.reason,
      wasClean: event.wasClean
    });
  });

  return ws;
};
