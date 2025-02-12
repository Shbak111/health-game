import './MultiPlayPage.css';
import BackButton from '../../../commons/button/BackButton';
import { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { getInfoUser } from '../../auth/authSlice';
import { Client } from '@stomp/stompjs';
import axios from 'axios';
import './WaitingRoom.css';
import { getStompClient } from '../../../middleware/websocketMiddleware';
import { v4 as uuidv4 } from 'uuid';
import WaitingRoom from './WaitingRoom';

// Character imports
import man1 from '../../../assets/images/character/man1.png';
import man2 from '../../../assets/images/character/man2.png';
import man3 from '../../../assets/images/character/man3.png';
import woman1 from '../../../assets/images/character/woman1.png';
import woman2 from '../../../assets/images/character/woman2.png';
import woman3 from '../../../assets/images/character/woman3.png';

const MultiPlayPage = () => {
  const [rooms, setRooms] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [stompClient, setStompClient] = useState(null);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [roomTitle, setRoomTitle] = useState('');
  const roomsPerPage = 5;
  const [isConnected, setIsConnected] = useState(false);
  
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user, loginId, loading } = useSelector((state) => state.auth);

  const characterImages = {
    1: man1,
    2: man2,
    3: man3,
    4: woman1,
    5: woman2,
    6: woman3,
  };

  // WebSocket 연결 설정
  useEffect(() => {
    if (!user?.nickname) return;

    const client = getStompClient();
    if (!client) return;

    console.log('Using existing WebSocket connection');
    setStompClient(client);
    setIsConnected(true);

    // 방 목록 구독
    const listSubscription = client.subscribe('/topic/list', (message) => {
      const data = JSON.parse(message.body);
      console.log('Received room list:', data);
      if (data.list) {
        setRooms(data.list.filter(room => room.status === 'WAIT'));
      }
    });

    // 초기 방 목록 요청
    client.publish({
      destination: '/game/list',
      body: JSON.stringify({ type: 'MULTI' })
    });

    return () => {
      if (listSubscription) {
        listSubscription.unsubscribe();
      }
    };
  }, [user?.nickname]);

  // 방 상태 구독 설정
  useEffect(() => {
    if (!stompClient || !selectedRoom) return;

    console.log('Subscribing to room:', selectedRoom.roomId);
    
    const subscription = stompClient.subscribe(`/topic/${selectedRoom.roomId}/status`, (message) => {
      const data = JSON.parse(message.body);
      console.log('Received room status:', data);
      
      if (data.status) {
        setSelectedRoom(prevRoom => ({
          ...prevRoom,
          ...data.status,
          players: {
            ...prevRoom.players,
            ...data.status.players
          }
        }));
      }
    });

    // 방 목록 업데이트 구독
    const listSubscription = stompClient.subscribe('/topic/list', (message) => {
      const data = JSON.parse(message.body);
      console.log('Received room list:', data);
      if (data.list) {
        setRooms(data.list.filter(room => room.status === 'WAIT'));
      }
    });

    return () => {
      subscription.unsubscribe();
      listSubscription.unsubscribe();
    };
  }, [stompClient, isConnected, selectedRoom?.roomId]);

  // 방 생성
  const createRoom = async () => {
    try {
      const response = await axios.get('http://localhost:8080/room/generate');
      const roomId = response.data.roomId;
      
      if (!stompClient || !isConnected) {
        console.log('WebSocket not connected');
        return;
      }

      stompClient.publish({
        destination: '/game/solo/generate',
        body: JSON.stringify({
          roomid: roomId,
          nickname: user.nickname,
          userid: user.id,
          difficulty: 1,
          type: 'MULTI',
          title: roomTitle || '제목 없음',
          character: user.characterImg
        })
      });

      setSelectedRoom({
        roomId: roomId,
        title: roomTitle || '제목 없음',
        status: 'WAIT',
        type: 'MULTI',
        players: {
          [user.nickname]: {
            nickname: user.nickname,
            character: user.characterImg,
            grant: 'MANAGER',
            multi_win: user.multiWin,
            multi_lose: user.multiLose,
            avg_accuracy: user.avgAccuracy,
            userid: user.id
          }
        }
      });

      setShowCreateModal(false);
      setRoomTitle('');
    } catch (error) {
      console.error('Error creating room:', error);
    }
  };

  // 방 참가
  const joinRoom = async (roomId) => {
    try {
      if (!stompClient || !isConnected) {
        console.log('WebSocket not connected');
        return;
      }

      // 방 정보 찾기
      const roomInfo = rooms.find(room => room.roomId === roomId);
      if (!roomInfo) {
        console.error('Room not found');
        return;
      }

      const hostPlayer = Object.values(roomInfo.players).find(player => player.grant === 'MANAGER');

      // 호스트 상세 정보 요청
      const hostResponse = await axios.get(`http://localhost:8080/user/detail/${hostPlayer.userid}`);
      const hostDetails = hostResponse.data;

      // 방 참가 요청
      stompClient.publish({
        destination: '/game/join',
        body: JSON.stringify({
          roomid: roomId,
          nickname: user.nickname,
          userid: user.id,
          type: 'MULTI',
          character: user.characterImg
        })
      });

      // 방 상태 구독
      stompClient.subscribe(`/topic/${roomId}/status`, (message) => {
        const data = JSON.parse(message.body);
        console.log('Received room status:', data);
        
        if (data.status) {
          setSelectedRoom(prevRoom => ({
            ...prevRoom,
            ...data.status,
            players: {
              ...prevRoom?.players,
              ...data.status.players
            }
          }));
        }
      });

      // 선택된 방 정보 설정 및 대기실로 전환
      setSelectedRoom({
        roomId: roomInfo.roomId,
        title: roomInfo.title,
        status: roomInfo.status,
        type: roomInfo.type,
        players: {
          [hostPlayer.nickname]: {
            ...hostPlayer,
            multi_win: hostDetails.multiWin,
            multi_lose: hostDetails.multiLose,
            avg_accuracy: hostDetails.avgAccuracy
          },
          [user.nickname]: {
            nickname: user.nickname,
            character: user.characterImg,
            grant: 'PARTICIPANT',
            multi_win: user.multiWin,
            multi_lose: user.multiLose,
            avg_accuracy: user.avgAccuracy,
            userid: user.id
          }
        }
      });

    } catch (error) {
      console.error('Error joining room:', error);
    }
  };

  // 유저 정보 로딩
  useEffect(() => {
    if (!user && loginId) {
      dispatch(getInfoUser(loginId));
    }
  }, [dispatch, user, loginId]);

  // 페이지 변경 처리
  const handlePageChange = (direction) => {
    if (direction === 'prev' && currentPage > 1) {
      setCurrentPage(prev => prev - 1);
    } else if (direction === 'next' && currentPage < Math.ceil(rooms.length / roomsPerPage)) {
      setCurrentPage(prev => prev + 1);
    }
  };

  // 현재 페이지의 방 목록
  const currentRooms = rooms.slice(
    (currentPage - 1) * roomsPerPage,
    currentPage * roomsPerPage
  );

  // 방이 가득 찼는지 확인하는 함수
  const isRoomFull = (room) => {
    return room.players && Object.keys(room.players).length >= 2;
  };

  // 이미 방에 참가했는지 확인하는 함수
  const hasJoined = (room) => {
    if (!room.players || !user?.nickname) return false;
    return Object.keys(room.players).some(nickname => nickname === user.nickname);
  };

  // 방 참가 버튼 렌더링 함수
  const renderJoinButton = (room) => {
    const playerCount = Object.keys(room.players || {}).length;
    
    // 이미 게임중이거나 방이 가득 찬 경우
    if (room.status !== 'WAIT' || playerCount >= 2) {
      return (
        <button className="join-button" disabled>
          입장불가
        </button>
      );
    }

    // 방 참가 가능한 경우
    return (
      <button 
        className="join-button"
        onClick={() => handleJoinRoom(room)}
      >
        참가하기
      </button>
    );
  };

  // 방 참가 처리 함수
  const handleJoinRoom = async (room) => {
    if (!stompClient) {
      console.error("WebSocket client not found");
      return;
    }

    try {
      // 방 참가 메시지 전송 (추가 정보 포함)
      await new Promise((resolve) => {
        stompClient.publish({
          destination: '/game/join',
          body: JSON.stringify({
            roomid: room.roomId,
            nickname: user.nickname,
            multi_win: user.multiWin,
            multi_lose: user.multiLose,
            avg_accuracy: user.avgAccuracy,
            character: user.characterImg
          })
        });
        setTimeout(resolve, 100);
      });

      setSelectedRoom(room);
    } catch (error) {
      console.error("Error joining room:", error);
    }
  };

  // 방 나가기 처리 함수 수정
  const handleRoomExit = () => {
    setSelectedRoom(null); // WaitingRoom 컴포넌트 숨기기

    // 방 목록 갱신 요청
    if (stompClient) {
      stompClient.publish({
        destination: '/game/list',
        body: JSON.stringify({ type: 'MULTI' })
      });
    }
  };

  if (loading) {
    return <div className="multiplay-page">로딩 중...</div>;
  }

  return (
    <div className="multiplay-page">
      {selectedRoom ? (
        <WaitingRoom 
          roomInfo={selectedRoom}
          user={user}
          characterImages={characterImages}
          onExit={handleRoomExit}
        />
      ) : (
        <>
          <BackButton onClick={() => navigate(-1)} />
          
          <div className="character-panel">
            <div className="character-image">
              <img 
                src={characterImages[user?.characterImg] || man1}
                alt="Character"
              />
            </div>
            <div className="character-info">
              <div className="grade-info">
                <span className="grade">G3</span>
                <span className="nickname">{user?.nickname}</span>
              </div>
              <div className="stats">
                <p>전적: {user?.multiWin}승 {user?.multiLose}패</p>
                <p>평균 정확도: {user?.avgAccuracy}%</p>
              </div>
            </div>
          </div>

          <button 
            className="create-room-button" 
            onClick={() => setShowCreateModal(true)}
          >
            방 만들기
          </button>

          {showCreateModal && (
            <div className="modal-overlay">
              <div className="modal-content">
                <h2>방 만들기</h2>
                <input
                  type="text"
                  value={roomTitle}
                  onChange={(e) => setRoomTitle(e.target.value)}
                  placeholder="방 제목을 입력하세요"
                  className="room-title-input"
                />
                <div className="modal-buttons">
                  <button onClick={createRoom}>생성</button>
                  <button onClick={() => {
                    setShowCreateModal(false);
                    setRoomTitle('');
                  }}>취소</button>
                </div>
              </div>
            </div>
          )}

          <div className="room-list-container">
            <div className="room-list-header">
              <div>방 번호</div>
              <div>방 제목</div>
              <div>상태</div>
              <div>참가자</div>
              <div>참가</div>
            </div>

            {currentRooms.map((room) => (
              <div key={room.roomId} className="room-list-item">
                <div>{room.roomId.slice(0, 8)}...</div>
                <div>{room.title || '제목 없음'}</div>
                <div>{room.status === 'WAIT' ? '대기중' : '게임중'}</div>
                <div className="room-players">
                  {Object.keys(room.players || {}).map(nickname => (
                    <span key={nickname} className="player-nickname">
                      {nickname}
                      {room.players[nickname].grant === 'MANAGER' && ' (방장)'}
                    </span>
                  ))}
                  <span className="player-count">
                    ({Object.keys(room.players || {}).length}/2)
                  </span>
                </div>
                <div>
                  {renderJoinButton(room)}
                </div>
              </div>
            ))}

            <div className="pagination">
              <button 
                className="page-button"
                onClick={() => handlePageChange('prev')}
                disabled={currentPage === 1}
              >
                이전
              </button>
              <span className="page-info">
                {currentPage} / {Math.ceil(rooms.length / roomsPerPage)}
              </span>
              <button 
                className="page-button"
                onClick={() => handlePageChange('next')}
                disabled={currentPage >= Math.ceil(rooms.length / roomsPerPage)}
              >
                다음
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default MultiPlayPage;
