import { Navigate } from "react-router-dom";
import { useSelector } from "react-redux";

const ProtectedRoute = ( element ) => {
  const auth = useSelector((state) => state.auth);

  console.log("isAuthenticated :", auth.isAuthenticated)
  if (!auth.isAuthenticated) {
    alert("로그인 후 이용해주세요!"); // ✅ 로그인 안 된 상태에서 경고창 띄우기
    return <Navigate to="/login" replace />; // ✅ 로그인 페이지로 강제 이동
  }

  return element;
};

export default ProtectedRoute;
