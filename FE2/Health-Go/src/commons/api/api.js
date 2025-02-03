import axios from "axios";

// ✅ 백엔드 API 기본 URL (직접 설정)
const API_BASE_URL = "http://localhost:8080"; // 필요하면 여기에 직접 URL 수정

// ✅ Axios 인스턴스 생성
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true, // ✅ 쿠키 자동 포함 (RefreshToken 자동 전송)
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

// 응답 인터셉터: 토큰 만료 시 refreshToken을 이용하여 토큰 갱신
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    // 토큰 만료 확인 (401 error: Unauthorized)
    if (error.response.status === 401 && error.response.data.message === 'Token Expired') {
      console.log("🔥 AccessToken이 만료됨. RefreshToken으로 새로운 AccessToken 요청 중...");

      try {
        // 🔥 RefreshToken은 쿠키에 저장되어 있기 때문에, 따로 가져올 필요 없음.
        const refreshResponse = await api.post('/user/refresh'); // ✅ `withCredentials: true`가 자동 적용됨
        const newAccessToken = refreshResponse.data.accessToken;

        console.log("✅ 새로운 AccessToken 발급 완료:", newAccessToken);

        // 새로운 accessToken 저장
        localStorage.setItem('token', newAccessToken);

        // 기존 요청을 새로운 accessToken으로 재시도
        originalRequest.headers['Authorization'] = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        // refreshToken 만료 또는 오류 발생 시 로그아웃 처리
        console.error('Refresh token expired or request failed', refreshError);
        localStorage.removeItem('token'); // 토큰 삭제
        // 로그아웃 로직 (로그인 페이지로 이동)
        window.location.href = '/login';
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
  const response = await api.get(`/user/${loginId}`);
  return response.data;
};

// ✅ 회원 정보 수정
export const updateUserInfo = async (loginId, updateData) => {
  const response = await api.put(`/user/${loginId}`, updateData);
  return response.data;
};

// ✅ 회원 탈퇴 (soft delete)
export const deleteUser = async (loginId) => {
  await api.delete(`/user/${loginId}`);
};

export default api;
