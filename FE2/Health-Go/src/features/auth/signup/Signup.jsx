import "./Signup.css";

const Signup = () => {
  return (
    <div className="signup-container">
      <div className="signup-box">
        <div className="signup-header">
          <img
            src="../../src/assets/images/dumbell.png"
            alt="dumbell"
            className="dumbell-img"
          />
          <h1 className="signup-title">
            헬스장을 <br />
            빼앗겼어요 <br />
            갑니다 헬스장
          </h1>
        </div>
        <form className="signup-form">
          <input
            type="text"
            placeholder="아이디"
            className="signup-input"
          />
          <input
            type="password"
            placeholder="비밀번호"
            className="signup-input"
          />
          <input
            type="password"
            placeholder="비밀번호 확인"
            className="signup-input"
          />
          <input
            type="text"
            placeholder="닉네임"
            className="signup-input"
          />
          <button type="submit" className="next-button">
            다음
          </button>
        </form>
      </div>
    </div>
  );
};

export default Signup;
