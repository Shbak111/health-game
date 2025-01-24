import Login from "../features/auth/login/Login"; // 로그인 페이지 컴포넌트 가져오기
import "../app/App.css"; // 전역 스타일
// import Signup from "../features/auth/signup/Signup";

function App() {
  return (
    <div className="app-container">
      {/* 로그인 페이지 렌더링 */}
      <Login />
      {/* <Signup /> */}
    </div>
  );
}

export default App;
