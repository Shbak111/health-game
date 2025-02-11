import React from 'react';
import './WaitingRoom.css';
import { useNavigate } from 'react-router-dom';
import { Client } from '@stomp/stompjs';

const WaitingRoom = ({ roomInfo, user, characterImages }) => {
  const navigate = useNavigate();

  // handleExit 함수 정의
  const handleExit = () => {
    if (!roomInfo) return;

    // 웹소켓 메시지 전송
    const stompClient = new Client();
    stompClient.publish({
      destination: '/game/exit',
      body: JSON.stringify({
        roomid: roomInfo.roomId,
        nickname: user.nickname
      })
    });

    // 멀티플레이 메인 페이지로 이동
    navigate('/multi');
  };

  // roomInfo가 없을 때의 처리 추가
  if (!roomInfo || !roomInfo.players) {
    return <div>Loading...</div>;
  }

  // players 객체에서 host와 participant 찾기
  const host = Object.values(roomInfo.players).find(player => player.grant === 'MANAGER');
  const participant = Object.values(roomInfo.players).find(player => player.grant === 'PARTICIPANT');

  return (
    <div className="waiting-room">
      <div className="player-card">
        {host && (
          <>
            <img 
              src={characterImages[host.character]} 
              alt="Host character" 
              className="character-image"
            />
            <div className="player-info">
              <div className="rank-name">
                <div className="rank">D{host.character}</div>
                <div className="nickname">{host.nickname}</div>
              </div>
              <div className="stats">
                <div className="record">전적: {host.multi_win}승 {host.multi_lose}패</div>
                <div className="accuracy">평균 정확도: {host.avg_accuracy}%</div>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="vs">VS</div>

      {participant ? (
        <div className="player-card">
          <img 
            src={characterImages[participant.character]} 
            alt="Participant character" 
            className="character-image"
          />
          <div className="player-info">
            <div className="rank-name">
              <div className="rank">D{participant.character}</div>
              <div className="nickname">{participant.nickname}</div>
            </div>
            <div className="stats">
              <div className="record">전적: {participant.multi_win}승 {participant.multi_lose}패</div>
              <div className="accuracy">평균 정확도: {participant.avg_accuracy}%</div>
            </div>
          </div>
        </div>
      ) : (
        <div className="player-card empty">
          <div className="waiting-message">상대방을 기다리는 중...</div>
        </div>
      )}

      <div className="game-controls">
        <button 
          className="exit-button" 
          onClick={handleExit}
          style={{
            padding: '10px 20px',
            backgroundColor: '#ff4444',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            marginBottom: '10px',
            cursor: 'pointer',
            width: '200px'
          }}
        >
          나가기
        </button>
        
        <button 
          className="game-ready-btn"
          style={{
            width: '200px'
          }}
        >
          게임준비
        </button>
      </div>
    </div>
  );
};

export default WaitingRoom; 