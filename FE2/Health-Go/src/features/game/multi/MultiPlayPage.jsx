import './MultiPlayPage.css';
import { useState, useEffect, useRef } from "react";
import axios from "axios";
import { useSelector } from "react-redux";
import { getStompClient } from "../../../middleware/websocketMiddleware";

const MultiPlayPage = () => {
  const stompClientRef = getStompClient(); // ✅ WebSocket 클라이언트 가져오기
  const user = useSelector((state) => state.auth.user);

  const [nickname, setNickname] = useState(null);
  const [data, setData] = useState([]);
  const [roomId, setRoomId] = useState(""); // 하나의 상태만 사용

  useEffect(() => {
    console.log(user);
    setNickname(user.nickname);
  }, []);

  useEffect(() => {
    stompClientRef.subscribe(`/topic/list`, (message) => {
        const data = JSON.parse(message.body);
        setData(data.list);
        console.log(`방 리스트: `, data.list);
    });

    stompClientRef.publish({
      destination: "/game/list",
      body: JSON.stringify({
        type: "MULTI",
      }),
    });
  }, [])

  const onGenerateMultiRoom = () => {
    if (!nickname) return;

    const generateRoom = async () => {
      try {
        const res = await axios.get("http://localhost:8080/room/generate");
        setRoomId(res.data.roomId);
        // 방 생성 요청 보냄냄
        stompClientRef.publish({
          destination: "/game/solo/generate",
          body: JSON.stringify({
            roomid: res.data.roomId,
            nickname: nickname,
            difficulty: 1,
            type: "MULTI",
          }),
        });

        // 방 생성 되면 그 방이 생성되었음을 publish 해서 /topic/list를 구독 중인 유저에게 전파
        stompClientRef.publish({
          destination: "/game/list",
          body: JSON.stringify({
            type: "MULTI",
          }),
        });
        console.log("Generated MultiRoom ID:", res.data.roomId);

      } catch (error) {
        console.error("Error generating room ID:", error);
      }
    };

    generateRoom();
  };

  const onJoinClick = () => {
    if (roomId.trim()) {
      stompClientRef.publish({
        destination: "/game/join",
        body: JSON.stringify({
          roomid: roomId.trim(),
          nickname: nickname,
        }),
      });
      console.log(`Published to /game/join with roomId: ${roomId}`);
    }
  };

  return (
    <div>
      <h1>Multi Test</h1>
      <button onClick={onGenerateMultiRoom}>멀티 방 생성</button>

      <div>
        <input
          type="text"
          value={roomId}
          onChange={(e) => setRoomId(e.target.value)}
          placeholder="방 ID 입력"
        />
        <button onClick={onJoinClick}>방 참가</button>

        {data ? data.map((item, idx) => (
          <div key={idx}>방{idx} {item.type}</div>
        )) : null}
      </div>
    </div>
  );
};

export default MultiPlayPage;
