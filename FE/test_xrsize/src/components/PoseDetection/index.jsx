import React, { useEffect, useRef, useState } from 'react';
import { Camera } from '@mediapipe/camera_utils';
import { Pose, POSE_CONNECTIONS } from '@mediapipe/pose';
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils';

const PoseTest = () => {
 const videoRef = useRef(null);
 const canvasRef = useRef(null);
 const [socket, setSocket] = useState(null);
 const [exerciseType, setExerciseType] = useState('SQUAT');
 const [accuracy, setAccuracy] = useState(0);
 const [angles, setAngles] = useState({});
 const [currentPhase, setCurrentPhase] = useState(1);

 useEffect(() => {
   // 로컬 SpringBoot 서버에 연결
   const ws = new WebSocket('ws://localhost:8080/game/pose');
   setSocket(ws);

   ws.onopen = () => {
     console.log('Connected to SpringBoot WebSocket');
   };

   ws.onmessage = (event) => {
     const data = JSON.parse(event.data);
     setAccuracy(data.accuracy || 0);
     setAngles(data.angles || {});
     setCurrentPhase(data.phase || 1);
   };

   ws.onerror = (error) => {
     console.error('WebSocket Error:', error);
   };

   ws.onclose = () => {
     console.log('WebSocket Connection Closed');
   };

   const pose = new Pose({
     locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`
   });

   pose.setOptions({
     modelComplexity: 1,
     smoothLandmarks: true,
     minDetectionConfidence: 0.5,
     minTrackingConfidence: 0.5
   });

   pose.onResults((results) => {
     if (!results.poseLandmarks) return;
     
     // 캔버스에 키포인트와 스켈레톤 시각화
     const canvasCtx = canvasRef.current.getContext('2d');
     canvasCtx.save();
     canvasCtx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
     canvasCtx.drawImage(results.image, 0, 0, canvasRef.current.width, canvasRef.current.height);
     
     // 스켈레톤 그리기
     drawConnectors(canvasCtx, results.poseLandmarks, POSE_CONNECTIONS, {
       color: '#00FF00',
       lineWidth: 2
     });
     
     // 키포인트 그리기
     drawLandmarks(canvasCtx, results.poseLandmarks, {
       color: '#FF0000',
       lineWidth: 1,
       radius: 3
     });
     
     canvasCtx.restore();
   });

   if (videoRef.current) {
     const camera = new Camera(videoRef.current, {
       onFrame: async () => {
         await pose.send({ image: videoRef.current });
       },
       width: 640,
       height: 480
     });
     camera.start();
   }

   // 컴포넌트 언마운트시 WebSocket 연결 종료
   return () => {
     if (socket && socket.readyState === WebSocket.OPEN) {
       socket.close();
     }
   };
 }, []);

 // 운동 종류 변경 핸들러
 const handleExerciseChange = (e) => {
   const newExerciseType = e.target.value;
   setExerciseType(newExerciseType);
   if (socket && socket.readyState === WebSocket.OPEN) {
     socket.send(JSON.stringify({ 
       type: 'EXERCISE_CHANGE',
       exerciseType: newExerciseType 
     }));
   }
 };

 return (
   <div className="p-4 flex flex-col items-center">
     <div className="mb-4 space-y-2">
       <select 
         value={exerciseType} 
         onChange={handleExerciseChange}
         className="border p-2 rounded"
       >
         <option value="SQUAT">스쿼트</option>
         <option value="PUSH_UP">푸시업</option>
         <option value="BURPEE">버피</option>
         <option value="JUMPING_JACK">점핑잭</option>
         <option value="LUNGE">런지</option>
         <option value="PLANK">플랭크</option>
         <option value="MOUNTAIN_CLIMBER">마운틴클라이머</option>
         <option value="DEADLIFT">데드리프트</option>
         <option value="KNEE_UP">니업</option>
       </select>
     </div>
     
     <div className="relative w-[640px] h-[480px]">
       <video 
         ref={videoRef}
         className="absolute top-0 left-0 w-full h-full"
         style={{ display: 'none' }}
       />
       <canvas 
         ref={canvasRef}
         className="w-full h-full border rounded"
         width={640}
         height={480}
       />
       <div className="absolute top-4 right-4 bg-black/50 text-white p-4 rounded space-y-2">
         <div className="text-lg font-bold">
           {exerciseType}
         </div>
         <div className="text-xl">
           정확도: {accuracy.toFixed(1)}%
         </div>
         <div className="text-lg">
           현재 단계: {currentPhase}
         </div>
         <div className="text-sm">
           {Object.entries(angles).map(([name, value]) => (
             <div key={name}>
               {name}: {value.toFixed(1)}°
             </div>
           ))}
         </div>
       </div>
     </div>
   </div>
 );
};

export default PoseTest;