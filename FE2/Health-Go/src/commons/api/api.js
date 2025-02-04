import axios from "axios";

// ✅ 백엔드 API 기본 URL (직접 설정)
const API_BASE_URL = "http://localhost:8080"; // 필요하면 여기에 직접 URL 수정

// ✅ Axios 인스턴스 생성
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true  // 쿠키 전송을 위해 필수
});

// ✅ 요청 인터셉터: 토큰 자동 추가
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ✅ 회원가입 요청
export const signUp = async (userData) => {
    console.log("🔥 회원가입 요청 데이터:", userData); // ✅ 요청이 올바르게 가는지 확인
  const response = await api.post("/user", userData);
  return response.data;
};

// ✅ 아이디 중복 체크
export const checkDuplicateId = async (loginId) => {
  const response = await api.get(`/user/signup/${loginId}`);
  return response.data;
};

// ✅ 로그인 요청
export const login = async (credentials) => {
    console.log("🔥 로그인 요청 데이터:", credentials); // ✅ 요청이 올바르게 가는지 확인

  const response = await api.post("/user/session", credentials);

  console.log("🔥 서버 응답 확인:", response); // ✅ 응답이 실제로 오는지 확인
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
