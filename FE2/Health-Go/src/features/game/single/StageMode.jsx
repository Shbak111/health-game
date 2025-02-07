import "./StageMode.css";
import BackButton from "../../../commons/button/BackButton";
import { useNavigate, useLocation } from "react-router-dom";
import { useState } from "react";
import { useSelector } from "react-redux";
import lockicon from "../../../assets/images/lockicon.png";
import { getStompClient } from "../../../middleware/websocketMiddleware";

const StageMode = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const roomId = location.state?.roomId; // ✅ SinglePlayPage에서 전달받은 roomId
  const isConnected = useSelector((state) => state.websocket.isConnected); // ✅ WebSocket 연결 상태 확인
  const userNickname = useSelector((state) => state.auth.user?.nickname); // ✅ Redux에서 현재 로그인한 유저 닉네임 가져오기

  // Easy 모드 클리어 여부 상태값
  const [isEasyCleared, setIsEasyCleared] = useState(false);

  // Normal 모드 클리어 여부 상태값
  const [isNormalCleared, setIsNormalCleared] = useState(false);

  // Easy 모드 완료 시 호출될 함수
  const handleEasyClear = () => {
    setIsEasyCleared(true); // Easy 모드 클리어하면 상태 업데이트
  };

  // Normal 모드 완료 시 호출될 함수
  const handleNormalClear = () => {
    setIsNormalCleared(true); // Normal 모드 클리어하면 상태 업데이트
  };
  // ✅ 방 참가 함수 (난이도 선택 시 실행)
  // const onJoinClick = (difficulty) => {
  //   console.log("커넥트여부", isConnected);
  //   console.log("룸아이디", roomId);
  //   if (isConnected && roomId) {
  //     console.log(`🟢 방 참가 요청: ${roomId}, 난이도: ${difficulty}`);

  //     // WebSocket을 통해 방 참가 메시지 전송
  //     const socket = new WebSocket("ws://localhost:8080/ws");
  //     socket.onopen = () => {
  //       socket.send(
  //         JSON.stringify({
  //           destination: "/game/solo/join",
  //           body: JSON.stringify({
  //             roomid: roomId,
  //             nickname: "user1",
  //             difficulty,
  //           }),
  //         })
  //       );
  //     };
  const onJoinClick = (difficulty) => {
    const stompClient = getStompClient(); // ✅ WebSocket 클라이언트 가져오기
    console.log(roomId)

    if (!isConnected) {
      console.error("❌ WebSocket 연결이 되어있지 않습니다.");
      return;
    }

    if (!roomId) {
      console.error("❌ roomId가 존재하지 않습니다.");
      return;
    }

    if (!userNickname) {
      console.error("❌ 닉네임을 가져올 수 없습니다. 로그인 상태를 확인하세요.");
      return;
    }
    
    if (roomId && isConnected) {
      stompClient.publish({
        destination: "/game/solo/generate",
        body: JSON.stringify({
          roomid: roomId,
          nickname: userNickname,
          difficulty: difficulty,
          type: "STAGE"
        }),
      });
      console.log(`Published to /game/solo/join with roomId: ${roomId}`);

    // 선택한 난이도에 따라 페이지 이동
    navigate("/singlegameplay", { state: { roomId, difficulty } });
  } else {
    console.error("❌ WebSocket 연결이 되어있지 않습니다.");
  }
};

  return (
    <div className="stagemode-container">
      <button className="gameexample-button" onClick={() => navigate("/gameexample")}>연습ㅎㅎ</button>
      <BackButton
        locate="single"
      />
      <div className="stage-mode-title">
        <h2>스테이지 모드</h2>
      </div>
      <div className="stage-selection">
        {/* Easy 모드 카드 */}
        <div
          className="stage-mode-card stage-mode description"
          onClick={() => {
            onJoinClick(1);
            handleEasyClear(); // Easy 모드를 클리어한 것으로 설정
          }}
        >
          <h2>Easy</h2>
          <p>아래 목록 중 랜덤으로 운동을 수행하게 됩니다.</p>
          <ul>
            <li>스쿼트 10회</li>
            <li>플랭크 30초</li>
            <li>푸쉬업 5회</li>
            <li>런지 15회</li>
            <li>버피 테스트 10회</li>
          </ul>
          <span className="stage-play-button">Play!</span>
        </div>

        {/* Normal 모드 카드(Easy 모드 클리어 전까지 비활성화) */}
        <div
          className={`stage-mode-card challenge-mode description ${
            !isEasyCleared ? "disabled" : ""
          }`}
          onClick={() => {
            if (isEasyCleared) {
              onJoinClick(2);
              handleNormalClear(); // Normal 클리어 처리
            }
          }}
        >
          <h2>Normal</h2>
          <p>아래 목록 중 랜덤으로 운동을 수행하게 됩니다.</p>
          <ul>
            <li>스쿼트 20회</li>
            <li>플랭크 1분</li>
            <li>푸쉬업 10회</li>
            <li>런지 20회</li>
            <li>버피 테스트 15회</li>
          </ul>
          <span className="stage-play-button">Play!</span>
          {!isEasyCleared && (
            <span className="stage-lock">
              <img src={lockicon} alt="lock" className="stage-lock-icon" />
            </span>
          )}{" "}
          {/* 자물쇠 표시 */}
        </div>

        {/* Hard 모드 카드(Normal 모드 클리어 전까지 비활성화) */}
        <div
          className={`stage-mode-card challenge-mode description ${
            !isNormalCleared ? "disabled" : ""
          }`}
          onClick={() => isNormalCleared && onJoinClick(3)}
        >
          <h2>Hard</h2>
          <p>아래 목록 중 랜덤으로 운동을 수행하게 됩니다.</p>
          <ul>
            <li>스쿼트 30회</li>
            <li>플랭크 1분 20초</li>
            <li>푸쉬업 20회</li>
            <li>런지 30회</li>
            <li>버피 테스트 20회</li>
          </ul>
          <span className="stage-play-button">Play!</span>
          {!isNormalCleared && (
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
