import "./SinglePlayPage.css";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import axios from "axios";
import BackButton from "../../../commons/button/BackButton";

const SinglePlayMode = () => {
  const navigate = useNavigate();
  const [showStageInfo, setShowStageInfo] = useState(false);
  const [showChallengeInfo, setShowChallengeInfo] = useState(false);
  const [roomId, setRoomId] = useState(null);
  const isConnected = useSelector((state) => state.websocket.isConnected); // ✅ WebSocket 연결 상태 확인

  // ✅ 페이지 마운트 시 `generateRoomId()` 실행
  useEffect(() => {
    if (isConnected) {
      generateRoomId();
    }
  }, [isConnected]); // WebSocket 연결된 후 실행되도록 의존성 배열 추가

  // ✅ 방 ID 생성 함수
  const generateRoomId = async () => {
    try {
      const res = await axios.get("http://localhost:8080/room/generate");
      setRoomId(res.data.roomId);
      console.log("Generated Room ID:", res.data.roomId);
    } catch (error) {
      console.error("Error generating room ID:", error);
    }
  };

  // ✅ roomId가 설정된 후에야 페이지 이동 가능하도록 변경
  const handleStageModeClick = () => {
    if (roomId) {
      navigate("/stage-mode", { state: { roomId } });
    } else {
      console.error("❌ roomId가 아직 생성되지 않았습니다.");
    }
  };

  const handleChallengeModeClick = () => {
    if (roomId) {
      navigate("/challenge-mode", { state: { roomId } });
    } else {
      console.error("❌ roomId가 아직 생성되지 않았습니다.");
    }
  };

  return (
    <div className="singleplay-container">
      <BackButton
        locate="main"
      />

      <div className="mode-selection">
        {/* 스테이지 모드 카드 */}
        <div className="mode-card stage-mode" onClick={handleStageModeClick}>
          <span className="info-icon" onClick={(e) => {
            e.stopPropagation(); // 클릭 이벤트 버블링 방지
            setShowStageInfo(true);
          }}>ⓘ</span>
          <h2>스테이지 모드</h2>
          <span className="play-button">Play!</span>
        </div>

        {/* 챌린지 모드 카드 */}
        <div className="mode-card challenge-mode" onClick={handleChallengeModeClick}>
          <span className="info-icon" onClick={(e) => {
            e.stopPropagation(); // 클릭 이벤트 버블링 방지
            setShowChallengeInfo(true);
          }}>ⓘ</span>
          <h2>챌린지 모드</h2>
          <span className="play-button">Play!</span>
        </div>
      </div>

      {/* 스테이지 모드 설명 팝업 */}
      {showStageInfo && (
        <div className="stage-info-modal">
          <div className="stage-info-content">
            <button className="close-button" onClick={() => setShowStageInfo(false)}>✖</button>
            <h2>스테이지 모드</h2>
            <p>• 스테이지 모드는 <strong>EASY, NORMAL, HARD</strong> 난이도로 이루어져 있습니다.</p>
            <p>• 난이도 별로 운동의 횟수가 점차 늘어납니다.</p>
            <p>• 스스로 운동 자세를 교정하기에 적합하며, 처음 게임을 접하시는 분들께 추천합니다.</p>
          </div>
        </div>
      )}

      {/* 챌린지 모드 설명 팝업 */}
      {showChallengeInfo && (
        <div className="stage-info-modal">
          <div className="stage-info-content">
            <button className="close-button" onClick={() => setShowChallengeInfo(false)}>✖</button>
            <h2>챌린지 모드</h2>
            <p>• 챌린지 모드는 스스로 하는 운동에 익숙한 분들에게 적합한 모드입니다.</p>
            <p>• 주어진 제한 시간 <strong>10분</strong> 동안 몬스터에게 최대한 많은 피해를 입혀보세요!</p>
            <p>• 정확도가 높은 상태로 콤보를 쌓으면 더 많은 데미지를 줄 수 있습니다.</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default SinglePlayMode;