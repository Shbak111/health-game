import './MultiPlayPage.css';
import BackButton from '../../../commons/button/BackButton';
import { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { getInfoUser } from '../../auth/authSlice';
import axios from 'axios';
import './WaitingRoom.css';
import { getStompClient } from '../../../middleware/websocketMiddleware';

import change from '../../../assets/images/change.png';
import man1 from '../../../assets/images/character/man1.png';
import man2 from '../../../assets/images/character/man2.png';
import man3 from '../../../assets/images/character/man3.png';
import woman1 from '../../../assets/images/character/woman1.png';
import woman2 from '../../../assets/images/character/woman2.png';
import woman3 from '../../../assets/images/character/woman3.png';
import roomButton1 from '../../../assets/images/multi-room/room-button1.png';
import roomButton2 from '../../../assets/images/multi-room/room-button2.png';
import roomButton3 from '../../../assets/images/multi-room/room-button3.png';
import leftCursor from '../../../assets/images/multi-room/left-cursor.png';
import rightCursor from '../../../assets/images/multi-room/right-cursor.png';

const MultiPlayPage = () => {
  const [rooms, setRooms] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [roomTitle, setRoomTitle] = useState('');
  const roomsPerPage = 5;

  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user, loginId, loading } = useSelector((state) => state.auth);

  // 🔥 캐릭터 이미지 매핑 (character_img 값에 따라 다른 이미지 선택)
  const characterImages = {
    1: man1,
    2: man2, 
    3: man3,
    4: woman1,
    5: woman2,
    6: woman3,
  };
  const characterImage = characterImages[user.characterImg] || man1; // 기본값 설정

  // WebSocket 설정
  const stompClient = getStompClient();

  // 방 목록 요청 및 WebSocket 구독
  useEffect(() => {
    if (!user?.nickname || !stompClient) return;

    console.log('WebSocket 연결 설정:', user.nickname);

    const listSubscription = stompClient.subscribe('/topic/list', (message) => {
      const data = JSON.parse(message.body);
      console.log('Received room list:', data);
      if (Array.isArray(data.list)) {
        setRooms(data.list.filter(room => room.status === 'WAIT'));
      }
    });

    stompClient.publish({
      destination: '/game/list',
      body: JSON.stringify({ type: 'MULTI' }),
    });

    return () => listSubscription.unsubscribe();
  }, [user?.nickname, stompClient]);

  // 유저 정보 로딩
  useEffect(() => {
    if (!user && loginId) {
      dispatch(getInfoUser(loginId));
    }
  }, [dispatch, user, loginId]);

  // 방 생성
  const createRoom = async () => {
    if (!stompClient) return console.log('WebSocket not connected');

    try {
      const { data } = await axios.get('http://localhost:8080/room/generate');
      const roomId = data.roomId;
      
      stompClient.publish({
        destination: '/game/solo/generate',
        body: JSON.stringify({
          roomid: roomId,
          nickname: user.nickname,
          userid: user.id,
          difficulty: 1,
          type: 'MULTI',
          title: roomTitle || '제목 없음',
        })
      });

      setShowCreateModal(false);

      navigate('/multi-wait', {state: {
        roomId: roomId,
        flag: true,
      }})
    } catch (error) {
      console.error('Error creating room:', error);
    }
  };

  // 방 참가
  const joinRoom = async (roomId) => {
    if (!stompClient) return console.log('WebSocket not connected');

    try {
      stompClient.publish({
        destination: '/game/join',
        body: JSON.stringify({
          roomid: roomId,
          nickname: user.nickname,
          userid: user.id,
          type: 'MULTI',
        })
      });

      navigate('/multi-wait', {
        state: {
          roomId: roomId,
          flag: false,
        }
      })
    } catch (error) {
      console.error('Error joining room:', error);
    }
  };

  // 페이지 변경 처리
  const handlePageChange = (direction) => {
    setCurrentPage((prev) =>
      direction === 'prev' ? Math.max(1, prev - 1) : Math.min(prev + 1, Math.ceil(rooms.length / roomsPerPage))
    );
  };

  // 현재 페이지의 방 목록
  const currentRooms = rooms.slice(
    (currentPage - 1) * roomsPerPage,
    currentPage * roomsPerPage
  );

  // 빠른 입장 함수
  const handleQuickJoin = async () => {
    if (!stompClient) return console.log('WebSocket not connected');

    try {
      // 대기 중인 방 중 첫 번째 방에 입장
      const availableRoom = rooms.find(room => 
        room.status === 'WAIT' && 
        Object.keys(room.players || {}).length < 2
      );

      if (availableRoom) {
        await joinRoom(availableRoom.roomId);
      } else {
        alert('입장 가능한 방이 없습니다. 새로운 방을 만들어주세요.');
      }
    } catch (error) {
      console.error('Error quick joining room:', error);
    }
  };

  // 방 입장 함수
  const handleRoomEnter = () => {
    // 선택한 방이 있을 경우에만 입장 처리
    if (selectedRoom) {
      joinRoom(selectedRoom.roomId);
    } else {
      alert('입장할 방을 선택해주세요.');
    }
  };

  if (loading) return <div className="multiplay-page">로딩 중...</div>;

  return (
    <div className="multiplay-page">
      <BackButton onClick={() => navigate(-1)} />
      
      <div className="content-wrapper">
        <div className="character-panel">
          <div className="character-image">
            <img src={characterImage} alt="Character" />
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
        <div className="right-content">
          <div className="room-buttons">
            <div className="room-button" onClick={handleQuickJoin}>
              <img src={roomButton1} alt="quick join" />
              <span>빠른입장</span>
            </div>
            <div className="room-button" onClick={() => setShowCreateModal(true)}>
              <img src={roomButton2} alt="create room" />
              <span>방만들기</span>
            </div>
            <div className="room-button" onClick={handleRoomEnter}>
              <img src={roomButton3} alt="enter room" />
              <span>방 입장</span>
            </div>
          </div>

          <div className="room-list-container">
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
                  {room.status !== 'WAIT' || Object.keys(room.players || {}).length >= 2 ? (
                    <button className="join-button" disabled>입장불가</button>
                  ) : (
                    <button className="join-button" onClick={() => joinRoom(room.roomId)}>
                      참가하기
                    </button>
                  )}
                </div>
              </div>
            ))}

            <div className="pagination">
              <img 
                src={leftCursor} 
                alt="previous"
                className="cursor-button"
                onClick={() => handlePageChange('prev')} 
                style={{ opacity: currentPage === 1 ? 0.5 : 1, cursor: 'pointer' }}
              />
              <span className="page-info">
                {currentPage} / {Math.ceil(rooms.length / roomsPerPage)}
              </span>
              <img 
                src={rightCursor} 
                alt="next"
                className="cursor-button"
                onClick={() => handlePageChange('next')} 
                style={{ 
                  opacity: currentPage >= Math.ceil(rooms.length / roomsPerPage) ? 0.5 : 1,
                  cursor: 'pointer'
                }}
              />
            </div>
          </div>
        </div>
      </div>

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
    </div>
  )
}

export default MultiPlayPage;
