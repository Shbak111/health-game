import "./SinglePlayPage.css";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import BackButton from "../../../commons/button/BackButton";
import { getStompClient } from "../../../middleware/websocketMiddleware";  // getStompClient import 추가
import { api } from "../../../commons/api/api.js"
import buttonClickSound from '../../../assets/audio/buttons/button-click.wav';  // 추가
import { getInfoUser } from "../../auth/authSlice.js";

const SinglePlayMode = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [showStageInfo, setShowStageInfo] = useState(false);
  const [showChallengeInfo, setShowChallengeInfo] = useState(false);
  const isConnected = useSelector((state) => state.websocket.isConnected); // ✅ WebSocket 연결 상태 확인
  const stompClient = getStompClient();  // useSelector 대신 getStompClient() 사용
  const user = useSelector((state) => state.auth.user);  // user 정보 가져오기
  const [hoverSound] = useState(new Audio(buttonClickSound));  // 추가


  useEffect(() => {
    const loginId = localStorage.getItem("loginId");
    if (loginId) {
      console.log("🔥 Redux 상태 복원: 회원 정보 조회 실행");
      dispatch(getInfoUser(loginId)); // ✅ Redux 상태 복원
    }
  }, [dispatch]);

  const handleStageModeClick = () => {
    navigate("/stage-mode");
  };

  const handleChallengeModeClick = async () => {
    if (!isConnected || !stompClient) {
      console.error("❌ WebSocket 연결이 되어있지 않습니다.");
      return;
    }

    if (!user.nickname) {
      console.error("❌ 닉네임을 가져올 수 없습니다. 로그인 상태를 확인하세요.");
      return;
    }

    if (!stompClient) return console.log('WebSocket not connected');
    
    try {
      const {data} = await api.get("/room/generate");
      const roomId = data.roomId;
      
      if (roomId && isConnected) {
        stompClient.publish({
          destination: "/game/solo/generate",
          body: JSON.stringify({
            roomid: roomId,
            nickname: user.nickname,
            difficulty: 4,
            type: "STAGE"
          }),
        });
        console.log(`Published to /game/solo/join with roomId: ${roomId}`);

        navigate("/challenge-mode", { 
          state: { 
            roomId,
            nickname: user.nickname,
            type: "STAGE",
            difficulty: 4
          } 
        });
      } else {
        console.error("❌ WebSocket 연결이 되어있지 않습니다.");
      }
    } catch (error) {
      console.error('Error creating room:', error);
    }
  };

  // 호버 사운드 재생 함수
  const playHoverSound = () => {
    hoverSound.currentTime = 0;
    hoverSound.play();
  };

  return (
    <div className="singleplay-container">
      <BackButton
        locate="main"
      />

      <div className="mode-selection">
        {/* 스테이지 모드 카드 */}
        <div 
          className="mode-card stage-mode" 
          onClick={handleStageModeClick}
          onMouseEnter={playHoverSound}
        >
          <span className="info-icon" onClick={(e) => {
            e.stopPropagation();
            setShowStageInfo(true);
          }}>ⓘ</span>
          <h2>스테이지 모드</h2>
          <span className="play-button">Play!</span>
        </div>

        {/* 챌린지 모드 카드 */}
        <div 
          className="mode-card challenge-mode" 
          onClick={(e) => {
            e.preventDefault();
            handleChallengeModeClick();
          }}
          onMouseEnter={playHoverSound}
        >
          <span className="info-icon" onClick={(e) => {
            e.stopPropagation();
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
            <button className="stage-close-button" onClick={() => setShowStageInfo(false)}>✖</button>
            <h2>스테이지 모드</h2>
            <p>• 스테이지 모드는 <strong>EASY, NORMAL, HARD</strong> 난이도로 이루어져 있습니다.</p>
            <p>• 난이도 별로 운동의 횟수와 턴이 점차 늘어납니다.</p>
            <p>• 스스로 운동 자세를 교정하기에 적합하며, 처음 게임을 접하시는 분들께 추천합니다.</p>
          </div>
        </div>
      )}

      {/* 챌린지 모드 설명 팝업 */}
      {showChallengeInfo && (
        <div className="stage-info-modal">
          <div className="stage-info-content">
            <button className="stage-close-button" onClick={() => setShowChallengeInfo(false)}>✖</button>
            <h2>챌린지 모드</h2>
            <p>• 챌린지 모드는 스스로 하는 운동에 익숙한 분들에게 적합한 모드입니다.</p>
            <p>• 주어진 제한 시간 <strong>10분</strong> 동안 몬스터에게 최대한 많은 피해를 입혀보세요!</p>
            <p>• 정확도가 높은 상태로 콤보를 쌓으면 더 많은 데미지를 줄 수 있습니다.</p>
          </div>
        </div>
      )}

      {/* 디버깅을 위한 콘솔 로그 추가 */}
      {/* <script>
        {console.log("WebSocket 연결 상태:", isConnected)}
        {console.log("StompClient 상태:", stompClient)}
      </script> */}
    </div>
  );
};

export default SinglePlayMode;