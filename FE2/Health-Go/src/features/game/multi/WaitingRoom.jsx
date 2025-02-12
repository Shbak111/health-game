import React from 'react';
import './WaitingRoom.css';
import { useNavigate } from 'react-router-dom';
import { getStompClient } from '../../../middleware/websocketMiddleware';
import { useSelector } from 'react-redux';

const WaitingRoom = ({ roomInfo, user, onExit }) => {
  const navigate = useNavigate();
  const { userInfo } = useSelector((state) => state.auth);

  // players 객체에서 호스트와 참가자를 찾습니다
  const players = Object.values(roomInfo?.players || {});
  const host = players.find(player => player.grant === 'MANAGER');
  const participant = players.find(player => player.grant === 'PARTICIPANT');

  // 디버깅을 위한 콘솔 로그
  console.log('Room Info:', roomInfo);
  console.log('Host:', host);
  console.log('Participant:', participant);
  console.log('User Info:', userInfo);

  const handleExit = async () => {
    if (!roomInfo) return;

    const stompClient = getStompClient();
    if (!stompClient) {
      console.error("WebSocket client not found");
      return;
    }

    try {
      // 방 나가기 메시지 전송
      await new Promise((resolve) => {
        stompClient.publish({
          destination: '/game/exit',
          body: JSON.stringify({
            roomid: roomInfo.roomId,
            nickname: user.nickname
          })
        });
        setTimeout(resolve, 100); // 서버 처리 대기
      });

      // 방 목록 갱신 요청
      stompClient.publish({
        destination: '/game/list',
        body: JSON.stringify({ type: 'MULTI' })
      });

      // 상위 컴포넌트에 나가기 이벤트 전달
      onExit();

      // 호스트가 나가는 경우 방 삭제 처리는 서버에서 자동으로 됨
      // 클라이언트는 단순히 목록 갱신만 요청
      if (user.nickname === host?.nickname) {
        console.log("호스트가 방을 나갔습니다. 방이 삭제됩니다.");
      }

    } catch (error) {
      console.error("Error during room exit:", error);
    }
  };

  const PlayerCard = ({ player, isHost }) => {
    if (!player) {
      return (
        <div className="player-card empty">
          <div className="waiting-message">상대방을 기다리는 중...</div>
        </div>
      );
    }

    // MultiPlayPage.jsx와 동일한 방식으로 데이터 계산
    const avgAccuracy = player.accSum && player.accCount 
      ? ((player.accSum / player.accCount) || 0).toFixed(1) 
      : '0.0';

    return (
      <div className="player-card">
        <div className="player-info">
          <div className="character-container">
            <img 
              src={player.standingImg} 
              alt={`Character ${player.character}`} 
              className="character-image"
            />
          </div>
          <div className="player-details">
            <h3 className="player-nickname">
              {player.nickname} {isHost ? '(방장)' : ''}
            </h3>
            <div className="player-stats">
              <p>평균 정확도: {avgAccuracy}%</p>
              <p>승/패: {player.multiWin || 0}/{player.multiLose || 0}</p>
            </div>
            <p className="player-status">
              상태: {player.status === 'UNREADY' ? '준비중' : '준비완료'}
            </p>
          </div>
        </div>
      </div>
    );
  };

  if (!roomInfo || !roomInfo.players) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <div className="waiting-room">
      <h2>대기실</h2>
      <div className="players-container">
        <PlayerCard player={host} isHost={true} />
        <PlayerCard player={participant} isHost={false} />
      </div>
      <div className="button-container">
        <button className="exit-button" onClick={handleExit}>
          나가기왜 안돼...
        </button>
        {host?.nickname === user.nickname && (
          <button 
            className="game-ready-btn"
            disabled={!participant}
          >
            게임시작
          </button>
        )}
      </div>
    </div>
  );
};

export default WaitingRoom; 