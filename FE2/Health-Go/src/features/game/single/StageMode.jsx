import "./StageMode.css";
import BackButton from "../../../commons/button/BackButton";
import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import lockicon from "../../../assets/images/lockicon.png";
import { getStompClient } from "../../../middleware/websocketMiddleware";
import { api } from "../../../commons/api/api.js";
import { useDispatch } from "react-redux";
import { getInfoUser } from "../../auth/authSlice.js";

const StageMode = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const isConnected = useSelector((state) => state.websocket.isConnected); // ✅ WebSocket 연결 상태 확인
  const userNickname = useSelector((state) => state.auth.user?.nickname); // ✅ Redux에서 현재 로그인한 유저 닉네임 가져오기
  const maxDiff = useSelector((state) => state.auth.user?.maxDiff);
  const user = useSelector((state) => state.auth.user); // user 정보 가져오기

  // Easy 모드 클리어 여부 상태값
  const [isEasyCleared, setIsEasyCleared] = useState(false);

  // Normal 모드 클리어 여부 상태값
  const [isNormalCleared, setIsNormalCleared] = useState(false);

  // useEffect(() => {
  //   console.log("user: ", user);

  //   // if (user === null) {
  //   //   navigate("/main")
  //   // }
  // }, [user]);

  useEffect(() => {
    const loginId = localStorage.getItem("loginId");
    if (loginId) {
      console.log("🔥 Redux 상태 복원: 회원 정보 조회 실행");
      dispatch(getInfoUser(loginId)); // ✅ Redux 상태 복원
    }
  }, [dispatch]);

  useEffect(() => {
    if (maxDiff === "NORMAL") {
      setIsEasyCleared(true);
    }
    if (maxDiff === "HARD") {
      setIsNormalCleared(true);
    }
  }, [maxDiff]);

  const onJoinClick = async (difficulty) => {
    const stompClient = getStompClient(); // ✅ WebSocket 클라이언트 가져오기

    if (!isConnected) {
      console.error("❌ WebSocket 연결이 되어있지 않습니다.");
      return;
    }

    if (!userNickname) {
      navigate("/main", {
        replace: true,
      });
      console.error(
        "❌ 닉네임을 가져올 수 없습니다. 로그인 상태를 확인하세요."
      );
      return;
    }

    if (!stompClient) return console.log("WebSocket not connected");

    try {
      const { data } = await api.get("/room/generate");
      const roomId = data.roomId;

      if (roomId && isConnected) {
        stompClient.publish({
          destination: "/game/solo/generate",
          body: JSON.stringify({
            roomid: roomId,
            nickname: userNickname,
            difficulty: difficulty,
            type: "STAGE",
          }),
        });
        console.log(`Published to /game/solo/join with roomId: ${roomId}`);

        navigate("/singlegameplay", { state: { roomId, difficulty } });
      } else {
        console.error("❌ WebSocket 연결이 되어있지 않습니다.");
      }
    } catch (error) {
      console.error("Error creating room:", error);
    }
  };

  return (
    <div className="stagemode-container">
      <BackButton locate="single" />
      <div className="stage-mode-title">
        <h2>스테이지 모드</h2>
      </div>
      <div className="stage-selection">
        {/* Easy 모드 카드 */}
        <div
          className="stage-mode-card stage-mode description"
          onClick={() => {
            onJoinClick(1);
          }}
        >
          <h2>Easy</h2>
          <ul>
            <li>횟수,적 체력 배수 1.0배</li>
            <li>쉬운 몬스터 3마리 등장</li>
            <li>버피,스쿼트,점핑 잭,푸쉬 업 등 10가지 운동 등장</li>
            <li>제한 턴 수 10</li>
          </ul>
          <span className="stage-play-button">Play!</span>
        </div>

        {/* Normal 모드 카드(Easy 모드 클리어 전까지 비활성화) */}
        <div
          className={`stage-mode-card challenge-mode description ${
            !(maxDiff === "NORMAL" || maxDiff === "HARD") ? "disabled" : ""
          }`}
          onClick={() => {
            onJoinClick(2);
          }}
        >
          <h2>Normal</h2>
          <ul>
            <li>횟수,적 체력 배수 1.2배</li>
            <li>적당한 몬스터 3마리 등장</li>
            <li>버피,스쿼트,점핑 잭,푸쉬 업 등 10가지 운동 등장</li>
            <li>제한 턴 수 13</li>
          </ul>
          <span className="stage-play-button">Play!</span>
          { !(maxDiff === "NORMAL" || maxDiff === "HARD") && (
            <span className="stage-lock">
              <img src={lockicon} alt="lock" className="stage-lock-icon" />
            </span>
          )}{" "}
          {/* 자물쇠 표시 */}
        </div>

        {/* Hard 모드 카드(Normal 모드 클리어 전까지 비활성화) */}
        <div
          className={`stage-mode-card challenge-mode description ${
            maxDiff !== "HARD" ? "disabled" : ""
          }`}
          onClick={() => isNormalCleared && onJoinClick(3)}
        >
          <h2>Hard</h2>
          <ul>
            <li>횟수,적 체력 배수 1.4배</li>
            <li>강력한 몬스터 3마리 등장!</li>
            <li>버피,스쿼트,점핑잭,푸쉬업 등 10가지 운동 등장</li>
            <li>제한 턴 수 15</li>
          </ul>
          <span className="stage-play-button">Play!</span>
          {maxDiff !== "HARD" && (
            <span className="stage-lock">
              <img src={lockicon} alt="lock" className="stage-lock-icon" />
            </span>
          )}{" "}
          {/* 자물쇠 표시 */}
        </div>
      </div>
    </div>
  );
};

export default StageMode;
